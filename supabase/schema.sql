create extension if not exists "pgcrypto";

-- Profil publik user
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text,
  avatar_url text,
  created_at timestamptz default now()
);

-- Komentar per chapter (bisa dipakai juga untuk tab Komunitas)
create table if not exists public.chapter_comments (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  comic_slug text not null,
  chapter_slug text not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid references public.chapter_comments(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1500),
  is_spoiler boolean not null default false,
  created_at timestamptz default now()
);

create index if not exists idx_comments_target
  on public.chapter_comments(source, comic_slug, chapter_slug, created_at desc);

-- Upvote / downvote komentar
create table if not exists public.comment_votes (
  comment_id uuid not null references public.chapter_comments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  value smallint not null check (value in (-1, 1)),
  created_at timestamptz default now(),
  primary key (comment_id, user_id)
);

-- Reaksi akhir chapter (6 slot)
create table if not exists public.chapter_reactions (
  source text not null,
  comic_slug text not null,
  chapter_slug text not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reaction text not null,
  created_at timestamptz default now(),
  primary key (source, comic_slug, chapter_slug, user_id)
);

-- Laporan chapter bermasalah
create table if not exists public.chapter_reports (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  comic_slug text not null,
  chapter_slug text not null,
  user_id uuid references public.profiles(id) on delete set null,
  reason text not null,
  detail text check (char_length(detail) <= 1000),
  created_at timestamptz default now()
);

alter table public.chapter_reports add column if not exists screenshots text[] not null default '{}';
alter table public.chapter_reports add column if not exists page_url text;
alter table public.chapter_reports add column if not exists user_agent text;

-- Row Level Security
alter table public.profiles enable row level security;
alter table public.chapter_comments enable row level security;
alter table public.comment_votes enable row level security;
alter table public.chapter_reactions enable row level security;
alter table public.chapter_reports enable row level security;

drop policy if exists "profiles_select_all" on public.profiles;
create policy "profiles_select_all" on public.profiles
  for select using (true);
drop policy if exists "profiles_upsert_own" on public.profiles;
create policy "profiles_upsert_own" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "comments_select_all" on public.chapter_comments;
create policy "comments_select_all" on public.chapter_comments
  for select using (true);
drop policy if exists "comments_insert_auth" on public.chapter_comments;
create policy "comments_insert_auth" on public.chapter_comments
  for insert with check (auth.uid() = user_id);
drop policy if exists "comments_delete_own" on public.chapter_comments;
create policy "comments_delete_own" on public.chapter_comments
  for delete using (auth.uid() = user_id);

drop policy if exists "votes_select_all" on public.comment_votes;
create policy "votes_select_all" on public.comment_votes
  for select using (true);
drop policy if exists "votes_write_own" on public.comment_votes;
create policy "votes_write_own" on public.comment_votes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "reactions_select_all" on public.chapter_reactions;
create policy "reactions_select_all" on public.chapter_reactions
  for select using (true);
drop policy if exists "reactions_write_own" on public.chapter_reactions;
create policy "reactions_write_own" on public.chapter_reactions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "reports_insert_any" on public.chapter_reports;
create policy "reports_insert_any" on public.chapter_reports
  for insert with check (user_id is null or auth.uid() = user_id);

-- ============================================================
-- Migrasi tambahan (aman dijalankan ulang)
-- ============================================================

-- Profil dibuat otomatis untuk SEMUA metode daftar (email maupun Google)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  label text := coalesce(
    nullif(meta->>'display_name', ''),
    nullif(meta->>'full_name', ''),
    nullif(meta->>'name', ''),
    split_part(coalesce(new.email, ''), '@', 1)
  );
  uname text := left(regexp_replace(lower(coalesce(nullif(meta->>'username', ''), label)), '[^a-z0-9_]', '', 'g'), 20);
begin
  if char_length(uname) < 3 then
    uname := 'pembaca';
  end if;
  if exists (select 1 from public.profiles where username = uname) then
    uname := uname || '_' || left(replace(new.id::text, '-', ''), 8);
  end if;

  insert into public.profiles (id, username, display_name, avatar_url)
  values (new.id, uname, nullif(label, ''), coalesce(meta->>'avatar_url', meta->>'picture'))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Isi profil untuk akun lama yang belum punya
insert into public.profiles (id, username, display_name, avatar_url)
select
  u.id,
  'pembaca_' || left(replace(u.id::text, '-', ''), 12),
  coalesce(u.raw_user_meta_data->>'display_name', u.raw_user_meta_data->>'full_name', split_part(u.email, '@', 1)),
  u.raw_user_meta_data->>'avatar_url'
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id)
on conflict do nothing;

-- Gambar / GIF di komentar
alter table public.chapter_comments add column if not exists image_url text;
alter table public.chapter_comments drop constraint if exists chapter_comments_body_check;
alter table public.chapter_comments add constraint chapter_comments_body_check
  check (char_length(body) <= 1500 and (char_length(body) >= 1 or image_url is not null));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('comment-images', 'comment-images', true, 2097152,
        array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do nothing;

drop policy if exists "comment_images_insert_own" on storage.objects;
create policy "comment_images_insert_own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'comment-images' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "comment_images_select_own" on storage.objects;
create policy "comment_images_select_own" on storage.objects
  for select to authenticated
  using (bucket_id = 'comment-images' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "comment_images_delete_own" on storage.objects;
create policy "comment_images_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'comment-images' and (storage.foldername(name))[1] = auth.uid()::text);

-- Laporan komentar
create table if not exists public.comment_reports (
  comment_id uuid not null references public.chapter_comments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz default now(),
  primary key (comment_id, user_id)
);
alter table public.comment_reports enable row level security;
drop policy if exists "comment_reports_insert_own" on public.comment_reports;
create policy "comment_reports_insert_own" on public.comment_reports
  for insert with check (auth.uid() = user_id);

-- Kunci reaksi lama -> set reaksi baru
update public.chapter_reactions set reaction = 'upvote' where reaction = 'mantap';
update public.chapter_reactions set reaction = 'bini' where reaction = 'suka';
update public.chapter_reactions set reaction = 'peak' where reaction = 'seru';
delete from public.chapter_reactions where reaction = 'kaget';

-- Screenshot laporan chapter (privat, hanya dilihat dari dashboard)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('report-images', 'report-images', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "report_images_insert_own" on storage.objects;
create policy "report_images_insert_own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'report-images' and (storage.foldername(name))[1] = auth.uid()::text);

-- ===== Profil lanjutan, Postingan, Aura =====
alter table public.profiles add column if not exists banner_url text;
alter table public.profiles add column if not exists frame text not null default 'none';

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  source text not null,
  comic_slug text not null,
  comic_title text not null,
  body text not null check (char_length(body) between 10 and 2000),
  created_at timestamptz default now()
);
alter table public.posts enable row level security;
drop policy if exists "posts_select" on public.posts;
create policy "posts_select" on public.posts for select using (true);
drop policy if exists "posts_insert" on public.posts;
create policy "posts_insert" on public.posts for insert with check (auth.uid() = user_id);
drop policy if exists "posts_delete" on public.posts;
create policy "posts_delete" on public.posts for delete using (auth.uid() = user_id);

-- Qi hanya dari membaca. Satu chapter dihitung sekali.
create table if not exists public.chapter_reads (
  user_id uuid not null references public.profiles(id) on delete cascade,
  source text not null check (char_length(source) <= 40),
  chapter_slug text not null check (char_length(chapter_slug) <= 300),
  read_at timestamptz not null default now(),
  primary key (user_id, source, chapter_slug)
);
alter table public.chapter_reads enable row level security; -- tanpa policy: hanya lewat fungsi

alter table public.chapter_reads add column if not exists gain int not null default 10;

-- Satu sesi baca aktif per akun: tidak bisa mengumpulkan Qi dari banyak chapter sekaligus
create table if not exists public.baca_sesi (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  source text not null check (char_length(source) <= 40),
  chapter_slug text not null check (char_length(chapter_slug) <= 300),
  mulai timestamptz not null default now()
);
alter table public.baca_sesi enable row level security; -- tanpa policy: hanya lewat fungsi

create or replace function public.mulai_baca(p_source text, p_chapter text) returns void
language sql security definer set search_path = public as $$
  insert into baca_sesi (user_id, source, chapter_slug)
  select auth.uid(), p_source, p_chapter where auth.uid() is not null
  on conflict (user_id) do update set source = excluded.source, chapter_slug = excluded.chapter_slug, mulai = now();
$$;

create or replace function public.read_chapter(p_source text, p_chapter text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); total bigint;
begin
  if uid is null then return; end if;
  perform pg_advisory_xact_lock(hashtext(uid::text));
  -- waktu mulai dicatat server, jadi klaim langsung tanpa membuka chapter ditolak
  if not exists (select 1 from baca_sesi where user_id = uid and source = p_source and chapter_slug = p_chapter
                 and mulai <= now() - interval '25 seconds') then return; end if;
  -- anti-curang: jeda 25 detik, maksimal 100 chapter per 24 jam
  if exists (select 1 from chapter_reads where user_id = uid and read_at > now() - interval '25 seconds') then return; end if;
  if (select count(*) from chapter_reads where user_id = uid and read_at > now() - interval '1 day') >= 100 then return; end if;
  select coalesce(sum(gain),0) into total from chapter_reads where user_id = uid;
  -- Qi per chapter mengikuti peringkat saat ini (samakan dengan src/lib/qi.ts)
  insert into chapter_reads (user_id, source, chapter_slug, gain)
  values (uid, p_source, p_chapter, case when total >= 354500 then 220 when total >= 201500 then 170 when total >= 110500 then 130 when total >= 60500 then 100 when total >= 30500 then 75 when total >= 14000 then 55 when total >= 6000 then 40 when total >= 2400 then 30 when total >= 900 then 20 when total >= 300 then 15 when total >= 100 then 12 else 10 end) on conflict do nothing;
end $$;

drop view if exists public.leaderboard;
-- Fungsi ini yang boleh membaca chapter_reads; hanya kolom publik yang dikeluarkan
create or replace function public.leaderboard_data()
returns table (id uuid, username text, display_name text, avatar_url text, frame text, qi int, peringkat int)
language sql stable security definer set search_path = public as $$
  select p.id, p.username, p.display_name, p.avatar_url, p.frame,
    coalesce(sum(r.gain),0)::int,
    rank() over (order by coalesce(sum(r.gain),0) desc)::int
  from profiles p left join chapter_reads r on r.user_id = p.id
  group by p.id;
$$;
grant execute on function public.leaderboard_data() to anon, authenticated;
create view public.leaderboard with (security_invoker = on) as select * from public.leaderboard_data();
grant select on public.leaderboard to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-images','profile-images',true,4194304,array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
drop policy if exists "profile_images_insert" on storage.objects;
create policy "profile_images_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'profile-images' and (storage.foldername(name))[1] = auth.uid()::text);

-- Batas upload gambar 5 MB
update storage.buckets set file_size_limit = 5242880 where id in ('comment-images','profile-images');

-- Banner bergerak: izinkan GIF dan video
update storage.buckets set allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm']
where id = 'profile-images';

-- ===== Chat global =====
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);
alter table public.chat_messages enable row level security;
drop policy if exists "chat_select" on public.chat_messages;
create policy "chat_select" on public.chat_messages for select using (true);
drop policy if exists "chat_insert" on public.chat_messages;
create policy "chat_insert" on public.chat_messages for insert with check (auth.uid() = user_id);
drop policy if exists "chat_delete" on public.chat_messages;
create policy "chat_delete" on public.chat_messages for delete using (auth.uid() = user_id);
-- anti-spam: 1 pesan per 2 detik, waktu dari server
create or replace function public.chat_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.created_at := now();
  if exists (select 1 from chat_messages where user_id = new.user_id and created_at > now() - interval '2 seconds') then
    raise exception 'Pelan-pelan, tunggu 2 detik.';
  end if;
  return new;
end $$;
drop trigger if exists chat_guard on public.chat_messages;
create trigger chat_guard before insert on public.chat_messages for each row execute function public.chat_guard();
do $$ begin alter publication supabase_realtime add table public.chat_messages; exception when duplicate_object then null; end $$;

-- ===== Notifikasi =====
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('komunitas','akun')),
  title text not null,
  body text not null default '',
  source text, chapter_slug text,
  href text,
  is_read boolean not null default false,
  created_at timestamptz default now()
);
alter table public.notifications enable row level security;
drop policy if exists "notif_select" on public.notifications;
create policy "notif_select" on public.notifications for select using (auth.uid() = user_id);
drop policy if exists "notif_update" on public.notifications;
create policy "notif_update" on public.notifications for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- balasan & mention
create or replace function public.notify_comment() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into notifications (user_id, kind, title, body, source, chapter_slug)
  select t.uid, 'komunitas', 'Ada balasan atau mention buat kamu',
    case when new.is_spoiler then 'Komentar spoiler' else left(new.body, 120) end, new.source, new.chapter_slug
  from (
    select user_id as uid from chapter_comments where id = new.parent_id
    union
    select p.id from profiles p where p.username in
      (select m[1] from regexp_matches(lower(new.body), '@([a-z0-9_]{3,20})', 'g') m limit 5)
  ) t where t.uid <> new.user_id;
  return new;
end $$;
drop trigger if exists notify_comment on public.chapter_comments;
create trigger notify_comment after insert on public.chapter_comments for each row execute function public.notify_comment();

create or replace function public.notify_account() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into notifications (user_id, kind, title, href) values (new.id, 'akun', 'Selamat datang di Leviathan', '/panduan');
  elsif new.username <> old.username then
    insert into notifications (user_id, kind, title, href) values (new.id, 'akun', 'Username diganti jadi @' || new.username, '/akun');
  end if;
  return new;
end $$;
drop trigger if exists notify_account on public.profiles;
create trigger notify_account after insert or update on public.profiles for each row execute function public.notify_account();

-- ===== Push =====
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  sub jsonb not null
);
alter table public.push_subscriptions enable row level security;
create or replace function public.save_push(s jsonb) returns void language sql security definer set search_path = public as $$
  insert into push_subscriptions (endpoint, user_id, sub)
  select s->>'endpoint', auth.uid(), s where auth.uid() is not null and s->>'endpoint' like 'https://%'
  on conflict (endpoint) do update set user_id = excluded.user_id, sub = excluded.sub;
$$;

-- ===== Notifikasi chapter baru =====
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in ('komik','komunitas','akun'));

create table if not exists public.ikuti_komik (
  user_id uuid not null references public.profiles(id) on delete cascade,
  kunci text not null check (char_length(kunci) between 1 and 300), -- titleKey dari src/lib/dedupe.ts
  angka numeric, -- chapter terakhir yang sudah diketahui
  primary key (user_id, kunci)
);
create index if not exists idx_ikuti_kunci on public.ikuti_komik(kunci);
alter table public.ikuti_komik enable row level security; -- tanpa policy: hanya lewat fungsi

create or replace function public.sinkron_ikuti(p_tambah jsonb, p_hapus text[]) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return; end if;
  delete from ikuti_komik where user_id = uid and kunci = any(p_hapus);
  insert into ikuti_komik (user_id, kunci, angka)
  select uid, x.kunci, x.angka from jsonb_to_recordset(p_tambah) as x(kunci text, angka numeric)
  where char_length(x.kunci) between 1 and 300
  limit greatest(0, 500 - (select count(*) from ikuti_komik where user_id = uid))
  on conflict do nothing;
end $$;
revoke execute on function public.sinkron_ikuti(jsonb, text[]) from public, anon;
grant execute on function public.sinkron_ikuti(jsonb, text[]) to authenticated;

-- Dipanggil server (/api/cek-chapter). Baris notifications baru otomatis memicu webhook push.
create or replace function public.umumkan_chapter(p jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare jumlah int;
begin
  with baru as (
    select distinct on (kunci) * from jsonb_to_recordset(p)
      as x(kunci text, angka numeric, judul text, label text, href text)
    order by kunci, angka desc
  ), lama as (
    select i.user_id, i.kunci, i.angka from ikuti_komik i join baru b using (kunci)
    where i.angka is null or b.angka > i.angka
    for update of i
  ), ubah as (
    update ikuti_komik i set angka = b.angka from lama l join baru b using (kunci)
    where i.user_id = l.user_id and i.kunci = l.kunci
  )
  insert into notifications (user_id, kind, title, body, href)
  select l.user_id, 'komik', b.judul, b.label, b.href from lama l join baru b using (kunci)
  where l.angka is not null; -- pertama kali cuma dicatat
  get diagnostics jumlah = row_count;
  return jumlah;
end $$;
revoke execute on function public.umumkan_chapter(jsonb) from public, anon, authenticated;
grant execute on function public.umumkan_chapter(jsonb) to service_role;
