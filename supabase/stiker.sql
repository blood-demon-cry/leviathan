-- Jalankan di Supabase SQL Editor SETELAH komunitas.sql (aman diulang).
-- Kalau komunitas.sql dijalankan ulang, jalankan file ini lagi.
create table if not exists public.stickers (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  path text not null unique,
  crop text check (crop ~ '^[0-9.,-]{7,60}$'),
  created_at timestamptz not null default now(),
  check (starts_with(path, creator_id::text || '/'))
);
create table if not exists public.sticker_saves (
  user_id uuid not null references public.profiles(id) on delete cascade,
  sticker_id uuid not null references public.stickers(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, sticker_id)
);
alter table public.stickers enable row level security;
alter table public.sticker_saves enable row level security;
drop policy if exists stiker_baca on public.stickers;
create policy stiker_baca on public.stickers for select using (true);
drop policy if exists stiker_buat on public.stickers;
create policy stiker_buat on public.stickers for insert with check (auth.uid() = creator_id);
drop policy if exists stiker_hapus on public.stickers;
create policy stiker_hapus on public.stickers for delete using (public.is_admin());
drop policy if exists simpan_milik on public.sticker_saves;
create policy simpan_milik on public.sticker_saves for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select on public.stickers to anon, authenticated;
grant insert, delete on public.stickers to authenticated;
grant select, insert, delete on public.sticker_saves to authenticated;

-- Maksimal 50 di koleksi; maksimal 20 stiker baru per hari; yang dibisukan tidak bisa membuat
create or replace function public.stiker_batas() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'sticker_saves' then
    if exists (select 1 from sticker_saves where user_id = new.user_id and sticker_id = new.sticker_id) then return new; end if;
    if (select count(*) from sticker_saves where user_id = new.user_id) >= 50 then raise exception 'Koleksi stiker penuh (maksimal 50).'; end if;
  else
    new.created_at := now();
    if exists (select 1 from chat_bisu where user_id = new.creator_id and sampai > now()) then raise exception 'Kamu sedang dibisukan admin.'; end if;
    if (select count(*) from stickers where creator_id = new.creator_id and created_at > now() - interval '1 day') >= 20 then raise exception 'Maksimal 20 stiker baru per hari.'; end if;
  end if;
  return new;
end $$;
drop trigger if exists stiker_batas on public.stickers;
create trigger stiker_batas before insert on public.stickers for each row execute function public.stiker_batas();
drop trigger if exists stiker_batas on public.sticker_saves;
create trigger stiker_batas before insert on public.sticker_saves for each row execute function public.stiker_batas();

alter table public.chat_messages add column if not exists sticker_id uuid references public.stickers(id) on delete cascade;
alter table public.chat_messages drop constraint if exists chat_messages_body_check;
alter table public.chat_messages add constraint chat_messages_body_check check (
  (sticker_id is null and char_length(btrim(body)) between 1 and 500) or (sticker_id is not null and body = ''));

create or replace function public.chat_moderasi() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.hidden := false;
  if is_admin() then return new; end if;
  if exists (select 1 from chat_bisu where user_id = new.user_id and sampai > now()) then raise exception 'Kamu sedang dibisukan admin.'; end if;
  if new.body ~* '(https?://|www\.|t\.me/|wa\.me/|bit\.ly/|discord\.gg/)' then raise exception 'Tautan tidak boleh dikirim di chat.'; end if;
  if exists (select 1 from chat_messages where user_id = new.user_id and lower(btrim(body)) = lower(btrim(new.body))
             and sticker_id is not distinct from new.sticker_id and created_at > now() - interval '1 minute') then
    raise exception 'Pesan yang sama baru saja dikirim.';
  end if;
  return new;
end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('stickers', 'stickers', true, 1048576, array['image/png','image/webp','image/gif','video/mp4','video/webm'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists stiker_upload on storage.objects;
create policy stiker_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'stickers' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists stiker_lihat on storage.objects;
create policy stiker_lihat on storage.objects for select to authenticated
  using (bucket_id = 'stickers' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
drop policy if exists stiker_file_hapus on storage.objects;
create policy stiker_file_hapus on storage.objects for delete to authenticated
  using (bucket_id = 'stickers' and (public.is_admin() or ((storage.foldername(name))[1] = auth.uid()::text
    and not exists (select 1 from public.stickers s where s.path = name))));
