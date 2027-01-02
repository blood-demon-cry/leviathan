-- Profil lengkap: ID, status online, reaksi, koleksi publik, statistik komunitas, lapor pengguna.
-- Jalankan setelah sosial.sql (aman diulang).

-- Nomor ID pendek, urut dari akun paling lama
create sequence if not exists public.profil_nomor;
alter table public.profiles add column if not exists nomor bigint;
with urut as (
  select id, nextval('public.profil_nomor') as n
  from (select id from public.profiles where nomor is null order by created_at, id) x
)
update public.profiles p set nomor = urut.n from urut where p.id = urut.id;
alter table public.profiles alter column nomor set default nextval('public.profil_nomor');

-- Koleksi hanya terlihat orang lain kalau pemiliknya menyalakan
alter table public.profiles add column if not exists koleksi_publik boolean not null default false;
grant update (koleksi_publik) on public.profiles to authenticated;

-- Kehadiran (tabel terpisah supaya trigger profil tidak ikut jalan)
create table if not exists public.kehadiran (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  terakhir timestamptz not null default now()
);
alter table public.kehadiran enable row level security; -- hanya lewat fungsi

create or replace function public.hadir() returns void language sql security definer set search_path = public as $$
  insert into kehadiran (user_id) select id from profiles where id = auth.uid()
  on conflict (user_id) do update set terakhir = now();
$$;
revoke execute on function public.hadir() from public;
grant execute on function public.hadir() to authenticated;

create or replace function public.profil_lengkap(p_id uuid) returns json
language sql stable security definer set search_path = public as $$
  select (public.profil_publik(p.id)::jsonb || jsonb_build_object(
    'nomor', p.nomor,
    'koleksi_publik', p.koleksi_publik,
    'online', exists (select 1 from kehadiran k where k.user_id = p.id and k.terakhir > now() - interval '5 minutes'),
    'reaksi', (select count(*) from comment_votes v join chapter_comments c on c.id = v.comment_id
               where c.user_id = p.id and v.value = 1 and v.user_id <> p.id),
    'postingan', (select count(*) from posts s where s.user_id = p.id)
  ))::json
  from profiles p where p.id = p_id;
$$;
grant execute on function public.profil_lengkap(uuid) to anon, authenticated;

-- Hanya bookmark. Riwayat baca tidak pernah dibuka ke orang lain. null = dikunci.
create or replace function public.koleksi_profil(p_id uuid) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where id = p_id and (koleksi_publik or id = auth.uid())) then
    return null;
  end if;
  return coalesce((
    select json_agg(json_build_object('source', b->>'source', 'slug', b->>'slug', 'judul', b->>'judul', 'cover', b->>'cover'))
    from (
      select b from user_library u,
        jsonb_array_elements(case when jsonb_typeof(u.data->'bookmarks') = 'array' then u.data->'bookmarks' else '[]'::jsonb end) b
      where u.user_id = p_id limit 60
    ) t
  ), '[]'::json);
end $$;
grant execute on function public.koleksi_profil(uuid) to anon, authenticated;

create or replace function public.statistik_komunitas() returns json
language sql stable security definer set search_path = public as $$
  with awal as (select date_trunc('day', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta' as t)
  select json_build_object(
    'online', (select count(*) from kehadiran where terakhir > now() - interval '5 minutes'),
    'aktif', (select count(*) from kehadiran, awal where terakhir >= awal.t),
    'komentar_hari_ini', (select count(*) from chapter_comments, awal where created_at >= awal.t),
    'anggota', (select count(*) from profiles),
    'komentar', (select count(*) from chapter_comments)
  );
$$;
grant execute on function public.statistik_komunitas() to anon, authenticated;

-- Laporan pengguna. Dibaca admin lewat Table Editor Supabase.
create table if not exists public.lapor_user (
  pelapor uuid not null references public.profiles(id) on delete cascade,
  target uuid not null references public.profiles(id) on delete cascade,
  alasan text not null check (char_length(alasan) between 1 and 300),
  created_at timestamptz not null default now(),
  primary key (pelapor, target),
  check (pelapor <> target)
);
alter table public.lapor_user enable row level security;
drop policy if exists lapor_user_insert on public.lapor_user;
create policy lapor_user_insert on public.lapor_user for insert with check (auth.uid() = pelapor);
grant insert on public.lapor_user to authenticated;

-- ===== Bisukan, blokir, waktu baca =====
-- Kalau schema.sql dijalankan ulang, jalankan file ini lagi (notify_comment di bawah menggantikan versi di sana).
create table if not exists public.sekat (
  pemilik uuid not null references public.profiles(id) on delete cascade,
  target uuid not null references public.profiles(id) on delete cascade,
  jenis text not null check (jenis in ('bisu','blokir')),
  created_at timestamptz not null default now(),
  primary key (pemilik, target, jenis),
  check (pemilik <> target)
);
alter table public.sekat enable row level security;
drop policy if exists sekat_milik on public.sekat;
create policy sekat_milik on public.sekat for all using (auth.uid() = pemilik) with check (auth.uid() = pemilik);
grant select, insert, delete on public.sekat to authenticated;

create or replace function public.disekat(p_user uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from sekat where pemilik = auth.uid() and target = p_user);
$$;

-- Isi dari orang yang dibisukan/diblokir tidak dikirim ke akun ini (pengumuman tetap tampil)
drop policy if exists sekat_chat on public.chat_messages;
create policy sekat_chat on public.chat_messages as restrictive for select using (channel = 'pengumuman' or not public.disekat(user_id));
drop policy if exists sekat_komentar on public.chapter_comments;
create policy sekat_komentar on public.chapter_comments as restrictive for select using (not public.disekat(user_id));
drop policy if exists sekat_post on public.posts;
create policy sekat_post on public.posts as restrictive for select using (not public.disekat(user_id));

-- Blokir memutus follow dua arah, dan follow baru ditolak
create or replace function public.blokir_putus() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.jenis = 'blokir' then
    delete from follows where (follower_id = new.pemilik and followed_id = new.target)
                           or (follower_id = new.target and followed_id = new.pemilik);
  end if;
  return new;
end $$;
drop trigger if exists blokir_putus on public.sekat;
create trigger blokir_putus after insert on public.sekat for each row execute function public.blokir_putus();

create or replace function public.follow_cek() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from sekat where jenis = 'blokir' and ((pemilik = new.follower_id and target = new.followed_id)
                                                        or (pemilik = new.followed_id and target = new.follower_id))) then
    raise exception 'Tidak bisa mengikuti pengguna ini.';
  end if;
  return new;
end $$;
drop trigger if exists follow_cek on public.follows;
create trigger follow_cek before insert on public.follows for each row execute function public.follow_cek();

-- Notifikasi balasan/mention tidak dikirim dari orang yang disekat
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
  ) t where t.uid <> new.user_id
    and not exists (select 1 from sekat s where s.pemilik = t.uid and s.target = new.user_id);
  return new;
end $$;

-- Waktu baca: dikirim berkala oleh reader, dihitung dari jam server (paling banyak 60 detik per kiriman)
create table if not exists public.waktu_baca (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  detik bigint not null default 0,
  terakhir timestamptz not null default now()
);
alter table public.waktu_baca enable row level security; -- hanya lewat fungsi

create or replace function public.catat_waktu() returns void language sql security definer set search_path = public as $$
  insert into waktu_baca as w (user_id) select id from profiles where id = auth.uid()
  on conflict (user_id) do update set
    detik = w.detik + case when now() - w.terakhir <= interval '90 seconds'
                           then least(extract(epoch from now() - w.terakhir), 60)::int else 0 end,
    terakhir = now();
$$;
revoke execute on function public.catat_waktu() from public;
grant execute on function public.catat_waktu() to authenticated;

create or replace function public.profil_lengkap(p_id uuid) returns json
language sql stable security definer set search_path = public as $$
  select (public.profil_publik(p.id)::jsonb || jsonb_build_object(
    'nomor', p.nomor,
    'koleksi_publik', p.koleksi_publik,
    'online', exists (select 1 from kehadiran k where k.user_id = p.id and k.terakhir > now() - interval '5 minutes'),
    'reaksi', (select count(*) from comment_votes v join chapter_comments c on c.id = v.comment_id
               where c.user_id = p.id and v.value = 1 and v.user_id <> p.id),
    'postingan', (select count(*) from posts s where s.user_id = p.id),
    'detik_baca', coalesce((select detik from waktu_baca w where w.user_id = p.id), 0)
  ))::json
  from profiles p where p.id = p_id;
$$;
