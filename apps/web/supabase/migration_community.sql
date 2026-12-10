-- Run these lines in Supabase Dashboard -> SQL Editor -> New Query
-- to enable Community Submissions (pending/approved queue) on an existing project.

alter table public.wallpapers
  add column if not exists status text not null default 'approved';

alter table public.wallpapers
  add column if not exists submitted_by text;

create index if not exists wallpapers_status_idx on public.wallpapers (status);
