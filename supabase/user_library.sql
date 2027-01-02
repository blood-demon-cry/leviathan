-- Backup pustaka per akun. Jalankan sekali di Supabase SQL Editor (aman diulang).
create table if not exists public.user_library (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null check (pg_column_size(data) < 2097152),
  updated_at timestamptz not null default now()
);
alter table public.user_library enable row level security;
drop policy if exists "user_library_own" on public.user_library;
create policy "user_library_own" on public.user_library
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
revoke all on public.user_library from anon;
grant select, insert, update on public.user_library to authenticated;
