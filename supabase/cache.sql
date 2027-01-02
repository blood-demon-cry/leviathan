-- Jalankan sekali di Supabase -> SQL Editor
-- Tempat cover (privat, hanya server yang akses)
insert into storage.buckets (id, name, public)
values ('covers', 'covers', false)
on conflict (id) do nothing;
