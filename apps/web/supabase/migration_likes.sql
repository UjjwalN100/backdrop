-- Run these lines in Supabase Dashboard -> SQL Editor -> New Query
-- to enable Weekly Trending likes tracking on an existing Backdrop database.

alter table public.wallpapers
  add column if not exists likes integer not null default 0;

alter table public.wallpapers
  add column if not exists weekly_likes integer not null default 0;

alter table public.wallpapers
  add column if not exists weekly_likes_week text;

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
