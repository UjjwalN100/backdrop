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
  premium boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.user_wallets (
  user_id text primary key,
  email text not null default '',
  display_name text,
  wpoints integer not null default 0 check (wpoints >= 0),
  unlocked_wallpaper_ids text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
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
  premium boolean not null default false,
  downloads integer not null default 0,
  likes integer not null default 0,
  weekly_likes integer not null default 0,
  weekly_likes_week text,
  file_size_label text,
  dominant_color text,
  is_starter boolean not null default false,
  status text not null default 'approved' check (status in ('approved', 'pending')),
  submitted_by text,
  submitted_by_user_id text,
  wpoint_awarded boolean not null default false,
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

alter table public.drops
  add column if not exists premium boolean not null default false;

alter table public.wallpapers
  add column if not exists premium boolean not null default false;

alter table public.wallpapers
  add column if not exists submitted_by_user_id text;

alter table public.wallpapers
  add column if not exists wpoint_awarded boolean not null default false;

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

-- Atomic Wpoint reward when Admin features a community wallpaper
create or replace function public.award_wpoints_for_feature(
  wp_id text,
  reward integer
)
returns integer
language plpgsql
as $$
declare
  target_user text;
  already_awarded boolean;
  new_balance integer;
begin
  select submitted_by_user_id, wpoint_awarded
  into target_user, already_awarded
  from public.wallpapers
  where id = wp_id
  for update;

  if target_user is null or target_user = '' or coalesce(already_awarded, false) then
    return null;
  end if;

  update public.wallpapers
  set wpoint_awarded = true
  where id = wp_id;

  insert into public.user_wallets (user_id, email, wpoints)
  values (target_user, '', reward)
  on conflict (user_id) do update
  set wpoints = public.user_wallets.wpoints + reward,
      updated_at = now()
  returning wpoints into new_balance;

  return new_balance;
end;
$$;

-- Atomic Wpoint spend to unlock 1 Premium wallpaper permanently
create or replace function public.spend_wpoints_unlock_wallpaper(
  uid text,
  wp_id text,
  cost integer
)
returns setof public.user_wallets
language plpgsql
as $$
declare
  wallet public.user_wallets;
begin
  select * into wallet from public.user_wallets where user_id = uid for update;
  if not found then
    return;
  end if;

  if wp_id = any(wallet.unlocked_wallpaper_ids) then
    return next wallet;
    return;
  end if;

  if wallet.wpoints < cost then
    return;
  end if;

  update public.user_wallets
  set wpoints = wpoints - cost,
      unlocked_wallpaper_ids = array_append(unlocked_wallpaper_ids, wp_id),
      updated_at = now()
  where user_id = uid
  returning * into wallet;

  return next wallet;
end;
$$;

-- Lock down direct public table writes; Next.js server routes use SUPABASE_SERVICE_ROLE_KEY
alter table public.categories enable row level security;
alter table public.drops enable row level security;
alter table public.wallpapers enable row level security;
alter table public.user_wallets enable row level security;
