-- Follow, bio, dan kartu profil publik. Jalankan setelah schema.sql dan komunitas.sql (aman diulang).
alter table public.profiles add column if not exists bio text check (char_length(bio) <= 160);
grant update (bio) on public.profiles to authenticated;

create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  followed_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  check (follower_id <> followed_id)
);
alter table public.follows enable row level security;
drop policy if exists follows_select on public.follows;
create policy follows_select on public.follows for select using (true);
drop policy if exists follows_insert on public.follows;
create policy follows_insert on public.follows for insert with check (auth.uid() = follower_id);
drop policy if exists follows_delete on public.follows;
create policy follows_delete on public.follows for delete using (auth.uid() = follower_id);
grant select on public.follows to anon, authenticated;
grant insert, delete on public.follows to authenticated;

create or replace function public.profil_publik(p_id uuid) returns json
language sql stable security definer set search_path = public as $$
  with r as (
    select user_id, sum(gain)::int as qi, count(*)::int as bab from chapter_reads group by user_id
  ), s as (
    select r.*, rank() over (order by qi desc)::int as peringkat from r
  )
  select json_build_object(
    'id', p.id, 'username', p.username, 'display_name', p.display_name, 'avatar_url', p.avatar_url,
    'banner_url', p.banner_url, 'frame', p.frame, 'role', p.role, 'bio', p.bio, 'created_at', p.created_at,
    'qi', coalesce(s.qi, 0), 'bab', coalesce(s.bab, 0), 'peringkat', s.peringkat,
    'komentar', (select count(*) from chapter_comments c where c.user_id = p.id),
    'pesan', (select count(*) from chat_messages m where m.user_id = p.id and not m.hidden),
    'pengikut', (select count(*) from follows f where f.followed_id = p.id),
    'mengikuti', (select count(*) from follows f where f.follower_id = p.id)
  )
  from profiles p left join s on s.user_id = p.id
  where p.id = p_id;
$$;
grant execute on function public.profil_publik(uuid) to anon, authenticated;
