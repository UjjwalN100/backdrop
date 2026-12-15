-- Run these lines in Supabase Dashboard -> SQL Editor -> New Query
-- to enable User Wpoint Wallets, Featured Rewards (+4 W), and Premium Wallpapers/Drops (40 W unlock).

alter table public.drops
  add column if not exists premium boolean not null default false;

alter table public.wallpapers
  add column if not exists premium boolean not null default false;

alter table public.wallpapers
  add column if not exists submitted_by_user_id text;

alter table public.wallpapers
  add column if not exists wpoint_awarded boolean not null default false;

create table if not exists public.user_wallets (
  user_id text primary key,
  email text not null default '',
  display_name text,
  wpoints integer not null default 0 check (wpoints >= 0),
  unlocked_wallpaper_ids text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_wallets enable row level security;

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
