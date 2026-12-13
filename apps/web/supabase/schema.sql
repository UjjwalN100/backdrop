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

create table if not exists public.drops (
  name text primary key,
  created_at timestamptz not null default now()
);

create table if not exists public.wallpapers (
  id text primary key,
  title text not null,
  category text not null,
  drop_name text,
  orientation text not null check (orientation in ('portrait', 'landscape')),
  width integer not null,
  height integer not null,
  image_url text not null,
  thumbnail_url text,
  cloudinary_public_id text,
  featured boolean not null default false,
  downloads integer not null default 0,
  likes integer not null default 0,
  weekly_likes integer not null default 0,
  weekly_likes_week text,
  file_size_label text,
  dominant_color text,
  is_starter boolean not null default false,
  status text not null default 'approved' check (status in ('approved', 'pending')),
  submitted_by text,
  created_at timestamptz not null default now()
);

alter table public.wallpapers
  add column if not exists status text not null default 'approved';

alter table public.wallpapers
  add column if not exists submitted_by text;

alter table public.wallpapers
  add column if not exists drop_name text;

alter table public.wallpapers
  add column if not exists likes integer not null default 0;

alter table public.wallpapers
  add column if not exists weekly_likes integer not null default 0;

alter table public.wallpapers
  add column if not exists weekly_likes_week text;

create index if not exists wallpapers_created_at_idx on public.wallpapers (created_at desc);
create index if not exists wallpapers_category_idx on public.wallpapers (category);
create index if not exists wallpapers_status_idx on public.wallpapers (status);
create index if not exists wallpapers_drop_idx on public.wallpapers (drop_name);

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

-- Atomic like/unlike counter with automatic weekly Trending reset
create or replace function public.toggle_wallpaper_like(
  wp_id text,
  delta integer,
  week_key text
)
returns setof public.wallpapers
language sql
as $$
  update public.wallpapers
  set
    likes = greatest(0, likes + delta),
    weekly_likes = case
      when weekly_likes_week = week_key then greatest(0, weekly_likes + delta)
      when delta > 0 then delta
      else 0
    end,
    weekly_likes_week = week_key
  where id = wp_id
  returning *;
$$;

-- Lock down direct public table writes; Next.js server routes use SUPABASE_SERVICE_ROLE_KEY
alter table public.categories enable row level security;
alter table public.drops enable row level security;
alter table public.wallpapers enable row level security;
