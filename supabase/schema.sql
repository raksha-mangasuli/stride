-- Stride schema for Supabase (Postgres). Run once in the SQL editor of a fresh project.
-- Privacy model: you see your own activities plus those of people you follow. Nothing else.
-- You follow someone by entering their private friend code. Codes are never listed or searchable.

create extension if not exists pgcrypto;

-- Profiles ------------------------------------------------------------------
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  friend_code  text not null unique default encode(gen_random_bytes(5), 'hex'),
  created_at   timestamptz not null default now()
);

-- Activities ----------------------------------------------------------------
create table public.activities (
  id               uuid primary key,
  user_id          uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  sport            text not null check (sport in ('run', 'walk')),
  name             text not null check (char_length(name) between 1 and 120),
  note             text check (char_length(note) <= 1000),
  started_at       timestamptz not null,
  duration_sec     integer not null check (duration_sec >= 0),
  distance_m       real not null check (distance_m >= 0),
  elevation_gain_m real not null default 0,
  -- Full route: [[lat, lon, seconds_since_start, elevation?], ...], at most about 1500 points
  route            jsonb not null,
  -- Tiny route for the feed: [[lat, lon], ...], about 120 points
  preview          jsonb not null,
  created_at       timestamptz not null default now()
);
create index activities_user_started_idx on public.activities (user_id, started_at desc);

-- Follows -------------------------------------------------------------------
create table public.follows (
  follower_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  followee_id uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index follows_followee_idx on public.follows (followee_id);

-- Kudos ---------------------------------------------------------------------
create table public.kudos (
  activity_id uuid not null references public.activities (id) on delete cascade,
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (activity_id, user_id)
);

-- Helper: do I follow this user? Security definer so policies cannot recurse.
create function public.follows_user(target uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.follows
    where follower_id = auth.uid() and followee_id = target
  );
$$;

-- Row level security --------------------------------------------------------
alter table public.profiles   enable row level security;
alter table public.activities enable row level security;
alter table public.follows    enable row level security;
alter table public.kudos      enable row level security;

-- Profiles: see yourself, people you follow, and people who follow you (names only).
create policy profiles_select on public.profiles for select to authenticated
  using (
    id = auth.uid()
    or public.follows_user(id)
    or exists (select 1 from public.follows f where f.follower_id = profiles.id and f.followee_id = auth.uid())
  );
create policy profiles_insert on public.profiles for insert to authenticated
  with check (id = auth.uid());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- The friend code never leaves the database except through my_friend_code().
revoke select, insert, update on public.profiles from anon, authenticated;
grant select (id, display_name, created_at) on public.profiles to authenticated;
grant insert (id, display_name)             on public.profiles to authenticated;
grant update (id, display_name)          on public.profiles to authenticated;

-- Activities: mine, or from someone I follow.
create policy activities_select on public.activities for select to authenticated
  using (user_id = auth.uid() or public.follows_user(user_id));
create policy activities_insert on public.activities for insert to authenticated
  with check (user_id = auth.uid());
create policy activities_update on public.activities for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy activities_delete on public.activities for delete to authenticated
  using (user_id = auth.uid());

-- Follows: I can see rows where I am either side, create my own follows, remove my own.
create policy follows_select on public.follows for select to authenticated
  using (follower_id = auth.uid() or followee_id = auth.uid());
create policy follows_delete on public.follows for delete to authenticated
  using (follower_id = auth.uid());
-- No insert policy on purpose: following goes through follow_by_code() below.

-- Kudos: visible whenever the activity is visible; I can only add or remove my own.
create policy kudos_select on public.kudos for select to authenticated
  using (exists (select 1 from public.activities a where a.id = activity_id));
create policy kudos_insert on public.kudos for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.activities a where a.id = activity_id)
  );
create policy kudos_delete on public.kudos for delete to authenticated
  using (user_id = auth.uid());

-- Functions the app calls -----------------------------------------------------
create function public.my_friend_code()
returns text
language sql
security definer
stable
set search_path = public
as $$
  select friend_code from public.profiles where id = auth.uid();
$$;

create function public.regenerate_friend_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  new_code text := encode(gen_random_bytes(5), 'hex');
begin
  update public.profiles set friend_code = new_code where id = auth.uid();
  if not found then
    raise exception 'Create your profile first.';
  end if;
  return new_code;
end;
$$;

create function public.follow_by_code(code text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  target public.profiles;
begin
  if auth.uid() is null then
    raise exception 'Sign in first.';
  end if;
  select * into target from public.profiles where friend_code = lower(trim(code));
  if not found then
    raise exception 'No one has that code.';
  end if;
  if target.id = auth.uid() then
    raise exception 'That is your own code.';
  end if;
  insert into public.follows (follower_id, followee_id)
  values (auth.uid(), target.id)
  on conflict do nothing;
  return target.display_name;
end;
$$;

revoke all on function public.my_friend_code()          from public, anon;
revoke all on function public.regenerate_friend_code()  from public, anon;
revoke all on function public.follow_by_code(text)      from public, anon;
revoke all on function public.follows_user(uuid)        from public, anon;
grant execute on function public.my_friend_code()         to authenticated;
grant execute on function public.regenerate_friend_code() to authenticated;
grant execute on function public.follow_by_code(text)     to authenticated;
grant execute on function public.follows_user(uuid)       to authenticated;
