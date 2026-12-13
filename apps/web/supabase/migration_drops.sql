-- Run these lines in Supabase Dashboard -> SQL Editor -> New Query
-- to enable Curated Drops / Collections on an existing Backdrop database.

create table if not exists public.drops (
  name text primary key,
  created_at timestamptz not null default now()
);

alter table public.wallpapers
  add column if not exists drop_name text;

create index if not exists wallpapers_drop_idx on public.wallpapers (drop_name);

alter table public.drops enable row level security;
