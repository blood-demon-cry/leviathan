-- Papan peringkat per periode. Jalankan setelah schema.sql (aman diulang).
-- p_hari: 7 = mingguan, 30 = bulanan, null = selamanya.
create or replace function public.leaderboard_periode(p_hari int default null)
returns table (id uuid, username text, display_name text, avatar_url text, frame text,
               qi int, qi_total int, bab int, peringkat int)
language sql stable security definer set search_path = public as $$
  select p.id, p.username, p.display_name, p.avatar_url, p.frame,
    t.qi, t.qi_total, t.bab,
    rank() over (order by t.qi desc)::int
  from (
    select r.user_id,
      coalesce(sum(r.gain) filter (where p_hari is null or r.read_at > now() - make_interval(days => p_hari)), 0)::int as qi,
      sum(r.gain)::int as qi_total,
      (count(*) filter (where p_hari is null or r.read_at > now() - make_interval(days => p_hari)))::int as bab
    from chapter_reads r
    group by r.user_id
  ) t
  join profiles p on p.id = t.user_id
  where t.bab > 0;
$$;
grant execute on function public.leaderboard_periode(int) to anon, authenticated;
