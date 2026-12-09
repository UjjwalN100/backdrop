-- Run this once in your Supabase Dashboard -> SQL Editor -> New Query

create table if not exists public.categories (
  name text primary key,
  created_at timestamptz not null default now()
);

insert into public.categories (name) values
  ('Nature'),
  ('Abstract'),
  ('Minimal'),
  ('AMOLED'),
  ('Architecture'),
  ('Space')
on conflict (name) do nothing;

create table if not exists public.wallpapers (
  id text primary key,
  title text not null,
  category text not null,
  orientation text not null check (orientation in ('portrait', 'landscape')),
  width integer not null,
  height integer not null,
  image_url text not null,
  thumbnail_url text,
  cloudinary_public_id text,
  featured boolean not null default false,
  downloads integer not null default 0,
  file_size_label text,
  dominant_color text,
  is_starter boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists wallpapers_created_at_idx on public.wallpapers (created_at desc);
create index if not exists wallpapers_category_idx on public.wallpapers (category);

-- Atomic download counter increment
create or replace function public.increment_wallpaper_download(wp_id text)
returns setof public.wallpapers
language sql
as $$
  update public.wallpapers
  set downloads = downloads + 1
  where id = wp_id
  returning *;
$$;

-- Lock down direct public table writes; Next.js server routes use SUPABASE_SERVICE_ROLE_KEY
alter table public.categories enable row level security;
alter table public.wallpapers enable row level security;
