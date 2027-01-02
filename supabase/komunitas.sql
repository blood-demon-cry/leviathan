-- Jalankan sekali di Supabase SQL Editor (aman diulang)
alter table public.profiles add column if not exists role text not null default 'user';

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);
alter table public.chat_messages add column if not exists channel text not null default 'general' check (channel in ('general','pengumuman'));
alter table public.chat_messages add column if not exists reply_to uuid references public.chat_messages(id) on delete set null;
alter table public.chat_messages enable row level security;

create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('admin','super_admin'));
$$;

drop policy if exists "chat_select" on public.chat_messages;
create policy "chat_select" on public.chat_messages for select using (true);
drop policy if exists "chat_insert" on public.chat_messages;
create policy "chat_insert" on public.chat_messages for insert
  with check (auth.uid() = user_id and (channel = 'general' or public.is_admin()));
drop policy if exists "chat_delete" on public.chat_messages;
create policy "chat_delete" on public.chat_messages for delete using (auth.uid() = user_id or public.is_admin());
do $$ begin alter publication supabase_realtime add table public.chat_messages; exception when duplicate_object then null; end $$;

-- Izin tabel (role tidak bisa diubah pengguna)
revoke insert, update, delete on public.profiles from anon, authenticated;
grant select on public.profiles, public.chat_messages, public.chapter_comments, public.comment_votes, public.chapter_reactions, public.posts to anon, authenticated;
grant update (display_name, username, avatar_url, banner_url, frame) on public.profiles to authenticated;
grant insert, delete on public.chat_messages, public.chapter_comments, public.posts to authenticated;
grant insert, update, delete on public.comment_votes, public.chapter_reactions to authenticated;
grant insert on public.comment_reports to authenticated;
grant insert on public.chapter_reports to anon, authenticated;
grant select, update on public.notifications to authenticated;

update public.profiles set role = 'super_admin'
where id in (select id from auth.users where email = 'rizkygames07@gmail.com');

-- Satu bingkai pilihan per user, sisanya terkunci
alter table public.profiles add column if not exists chosen_frame text;
drop trigger if exists frame_guard on public.profiles;
alter table public.profiles drop constraint if exists profiles_chosen_frame_check;
-- bingkai lama dihapus: pemiliknya memilih ulang (pilihan bingkai baru tidak ikut ter-reset)
update public.profiles set chosen_frame = null where chosen_frame not in ('demonic','alliance','huashan','wudang','shaolin','tang','namgung','blood');
update public.profiles set frame = 'none' where frame not in ('demonic','alliance','huashan','wudang','shaolin','tang','namgung','blood','heavenly') or (role = 'user' and chosen_frame is null);
alter table public.profiles add constraint profiles_chosen_frame_check check (chosen_frame in ('demonic','alliance','huashan','wudang','shaolin','tang','namgung','blood'));
grant update (chosen_frame) on public.profiles to authenticated;
create or replace function public.frame_guard() returns trigger language plpgsql as $$
begin
  if new.role <> 'user' then return new; end if;
  if new.frame = 'heavenly' then new.frame := 'none'; end if; -- khusus admin
  if old.chosen_frame is not null and new.chosen_frame is distinct from old.chosen_frame then
    raise exception 'Bingkai sudah dipilih dan tidak bisa diganti.';
  end if;
  if new.frame is distinct from old.frame and new.frame <> 'none' and new.frame is distinct from new.chosen_frame then
    raise exception 'Bingkai ini terkunci.';
  end if;
  return new;
end $$;
create trigger frame_guard before update on public.profiles for each row execute function public.frame_guard();

-- ===== Moderasi chat =====
alter table public.chat_messages add column if not exists hidden boolean not null default false;

create table if not exists public.chat_bisu (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  sampai timestamptz not null
);
alter table public.chat_bisu enable row level security; -- hanya lewat fungsi

create or replace function public.chat_moderasi() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.hidden := false;
  if is_admin() then return new; end if;
  if exists (select 1 from chat_bisu where user_id = new.user_id and sampai > now()) then
    raise exception 'Kamu sedang dibisukan admin.';
  end if;
  if new.body ~* '(https?://|www\.|t\.me/|wa\.me/|bit\.ly/|discord\.gg/)' then
    raise exception 'Tautan tidak boleh dikirim di chat.';
  end if;
  if exists (select 1 from chat_messages where user_id = new.user_id and lower(btrim(body)) = lower(btrim(new.body))
             and created_at > now() - interval '1 minute') then
    raise exception 'Pesan yang sama baru saja dikirim.';
  end if;
  return new;
end $$;
drop trigger if exists chat_moderasi on public.chat_messages;
create trigger chat_moderasi before insert on public.chat_messages for each row execute function public.chat_moderasi();

create table if not exists public.chat_reports (
  message_id uuid not null references public.chat_messages(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (message_id, user_id)
);
alter table public.chat_reports enable row level security;
drop policy if exists "chat_report_insert" on public.chat_reports;
create policy "chat_report_insert" on public.chat_reports for insert with check (auth.uid() = user_id);
grant insert on public.chat_reports to authenticated;

-- 3 laporan dari akun berumur lebih dari 1 hari menyembunyikan pesan (pesan admin tidak)
create or replace function public.chat_lapor() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update chat_messages m set hidden = true
  where m.id = new.message_id
    and not exists (select 1 from profiles where id = m.user_id and role in ('admin','super_admin'))
    and (select count(*) from chat_reports r join profiles p on p.id = r.user_id
         where r.message_id = m.id and p.created_at < now() - interval '1 day') >= 3;
  return new;
end $$;
drop trigger if exists chat_lapor on public.chat_reports;
create trigger chat_lapor after insert on public.chat_reports for each row execute function public.chat_lapor();

drop policy if exists "chat_select" on public.chat_messages;
create policy "chat_select" on public.chat_messages for select using (not hidden or auth.uid() = user_id or public.is_admin());

create or replace function public.chat_bisukan(p_user uuid, p_jam int) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() or exists (select 1 from profiles where id = p_user and role in ('admin','super_admin')) then
    raise exception 'Tidak diizinkan.';
  end if;
  insert into chat_bisu values (p_user, now() + make_interval(hours => p_jam))
  on conflict (user_id) do update set sampai = excluded.sampai;
end $$;

create or replace function public.chat_pulihkan(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Tidak diizinkan.'; end if;
  delete from chat_reports where message_id = p_id;
  update chat_messages set hidden = false where id = p_id;
end $$;
