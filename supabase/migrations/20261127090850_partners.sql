-- Atomic Quest: accountability partners
-- Saves stay private. Partners only ever see the separate rows below, which the app writes
-- for habits the owner chose to share, plus weekly reviews written after opting in.

-- Short public ID shown on the profile. Not a secret: adding someone still needs their approval.
create function public.new_player_id()
returns text
language sql
volatile
set search_path = ''
as $$
  select 'AQ-' || string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '')
  from generate_series(1, 6);
$$;

-- A profile exists only after the user turns the partner feature on.
create table public.profiles (
  user_id    uuid        primary key default auth.uid() references auth.users (id) on delete cascade,
  name       text        not null check (name ~ '^[A-Za-z0-9][A-Za-z0-9 _.-]{0,22}[A-Za-z0-9]$' and name !~ '  '),
  player_id  text        not null unique default public.new_player_id(),
  level      integer     not null default 1 check (level between 1 and 999),
  look       jsonb       not null default '{}' check (jsonb_typeof(look) = 'object' and octet_length(look::text) <= 200),
  created_at timestamptz not null default now()
);
create unique index profiles_name_unique on public.profiles (lower(name));

-- One row per pair of players. Pending until the addressee accepts.
create table public.friendships (
  id         bigint      generated always as identity primary key,
  requester  uuid        not null default auth.uid() references public.profiles (user_id) on delete cascade,
  addressee  uuid        not null references public.profiles (user_id) on delete cascade,
  status     text        not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  check (requester <> addressee)
);
create unique index friendships_pair_unique on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index friendships_requester on public.friendships (requester);
create index friendships_addressee on public.friendships (addressee);

-- Shared check-ins. Final, like in the game: only "resist" can become "slip". Never deleted one by one.
create table public.activities (
  id         bigint      generated always as identity primary key,
  user_id    uuid        not null default auth.uid() references public.profiles (user_id) on delete cascade,
  day        date        not null,
  habit_key  text        not null check (habit_key ~ '^[A-Za-z0-9_-]{1,40}$'),
  habit_name text        not null check (char_length(habit_name) between 1 and 90),
  kind       text        not null check (kind in ('full', 'mini', 'resist', 'slip')),
  hidden     boolean     not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, day, habit_key)
);
create index activities_recent on public.activities (created_at desc);

-- Weekly reviews, written once
create table public.shared_reviews (
  id         bigint      generated always as identity primary key,
  user_id    uuid        not null default auth.uid() references public.profiles (user_id) on delete cascade,
  rid        text        not null check (rid ~ '^[a-z0-9]{6,32}$'),
  day        date        not null,
  answers    jsonb       not null check (jsonb_typeof(answers) = 'object' and octet_length(answers::text) <= 8000),
  created_at timestamptz not null default now(),
  unique (user_id, rid)
);
create index shared_reviews_recent on public.shared_reviews (created_at desc);

-- One love or heartbreak per player per item
create table public.reactions (
  user_id     uuid        not null default auth.uid() references public.profiles (user_id) on delete cascade,
  activity_id bigint      references public.activities (id) on delete cascade,
  review_id   bigint      references public.shared_reviews (id) on delete cascade,
  emoji       text        not null check (emoji in ('love', 'break')),
  created_at  timestamptz not null default now(),
  check (num_nonnulls(activity_id, review_id) = 1),
  unique (user_id, activity_id),
  unique (user_id, review_id)
);
create index reactions_activity on public.reactions (activity_id);
create index reactions_review on public.reactions (review_id);

-- ---------- rules enforced by triggers ----------
create function public.guard_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (new.user_id, new.day, new.habit_key, new.habit_name) is distinct from (old.user_id, old.day, old.habit_key, old.habit_name) then
    raise exception 'a check-in cannot be rewritten';
  end if;
  if new.kind <> old.kind then
    if not (old.kind = 'resist' and new.kind = 'slip') then
      raise exception 'a check-in is final';
    end if;
    -- reactions to "resisted" no longer apply
    delete from public.reactions where activity_id = old.id;
  end if;
  return new;
end;
$$;
create trigger activities_guard before update on public.activities
for each row execute function public.guard_activity();

-- Ending a partnership also removes the reactions the two left on each other
create function public.forget_partner_reactions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.reactions r using public.activities a
   where r.activity_id = a.id
     and ((r.user_id = old.requester and a.user_id = old.addressee) or (r.user_id = old.addressee and a.user_id = old.requester));
  delete from public.reactions r using public.shared_reviews v
   where r.review_id = v.id
     and ((r.user_id = old.requester and v.user_id = old.addressee) or (r.user_id = old.addressee and v.user_id = old.requester));
  return old;
end;
$$;
create trigger friendships_cleanup after delete on public.friendships
for each row execute function public.forget_partner_reactions();

revoke all on function public.guard_activity() from public, anon, authenticated;
revoke all on function public.forget_partner_reactions() from public, anon, authenticated;
revoke all on function public.new_player_id() from public, anon;
grant execute on function public.new_player_id() to authenticated;

-- ---------- grants: nothing for visitors, only the needed columns for players ----------
revoke all on table public.profiles, public.friendships, public.activities, public.shared_reviews, public.reactions from anon, authenticated;
grant all on table public.profiles, public.friendships, public.activities, public.shared_reviews, public.reactions to service_role;

grant select on public.profiles to authenticated;
grant insert (user_id, name, level, look), update (name, level, look) on public.profiles to authenticated;

grant select, delete on public.friendships to authenticated;
grant insert (requester, addressee), update (status) on public.friendships to authenticated;

grant select on public.activities to authenticated;
grant insert (user_id, day, habit_key, habit_name, kind), update (kind, hidden) on public.activities to authenticated;

grant select on public.shared_reviews to authenticated;
grant insert (user_id, rid, day, answers) on public.shared_reviews to authenticated;

grant select, delete on public.reactions to authenticated;
grant insert (user_id, activity_id, review_id, emoji), update (emoji) on public.reactions to authenticated;

-- ---------- Row Level Security ----------
alter table public.profiles       enable row level security;
alter table public.friendships    enable row level security;
alter table public.activities     enable row level security;
alter table public.shared_reviews enable row level security;
alter table public.reactions      enable row level security;

-- A profile is visible to its owner and to anyone with a request or partnership with them
create policy "see own and connected profiles" on public.profiles
  for select to authenticated using (
    user_id = (select auth.uid())
    or exists (select 1 from public.friendships f
               where (f.requester = (select auth.uid()) and f.addressee = profiles.user_id)
                  or (f.addressee = (select auth.uid()) and f.requester = profiles.user_id)));
create policy "create own profile" on public.profiles
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "change own profile" on public.profiles
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "see own requests" on public.friendships
  for select to authenticated using ((select auth.uid()) in (requester, addressee));
create policy "send a request" on public.friendships
  for insert to authenticated with check (requester = (select auth.uid()) and status = 'pending');
create policy "only the invited player accepts" on public.friendships
  for update to authenticated
  using (addressee = (select auth.uid()) and status = 'pending')
  with check (addressee = (select auth.uid()) and status = 'accepted');
create policy "either side can end it" on public.friendships
  for delete to authenticated using ((select auth.uid()) in (requester, addressee));

create policy "see own and partners activity" on public.activities
  for select to authenticated using (
    user_id = (select auth.uid())
    or (not hidden and exists (select 1 from public.friendships f
         where f.status = 'accepted'
           and ((f.requester = (select auth.uid()) and f.addressee = activities.user_id)
             or (f.addressee = (select auth.uid()) and f.requester = activities.user_id)))));
create policy "record own activity" on public.activities
  for insert to authenticated with check (
    user_id = (select auth.uid()) and day between current_date - 7 and current_date + 1);
create policy "update own activity" on public.activities
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "see own and partners reviews" on public.shared_reviews
  for select to authenticated using (
    user_id = (select auth.uid())
    or exists (select 1 from public.friendships f
         where f.status = 'accepted'
           and ((f.requester = (select auth.uid()) and f.addressee = shared_reviews.user_id)
             or (f.addressee = (select auth.uid()) and f.requester = shared_reviews.user_id))));
create policy "publish own review" on public.shared_reviews
  for insert to authenticated with check (
    user_id = (select auth.uid()) and day between current_date - 7 and current_date + 1);

-- The sub-queries below are themselves limited by the policies above
create policy "see reactions on visible items" on public.reactions
  for select to authenticated using (
    exists (select 1 from public.activities a where a.id = reactions.activity_id)
    or exists (select 1 from public.shared_reviews v where v.id = reactions.review_id));
create policy "react to a partner" on public.reactions
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and (exists (select 1 from public.activities a where a.id = reactions.activity_id and a.user_id <> (select auth.uid()))
      or exists (select 1 from public.shared_reviews v where v.id = reactions.review_id and v.user_id <> (select auth.uid()))));
create policy "change own reaction" on public.reactions
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "remove own reaction" on public.reactions
  for delete to authenticated using (user_id = (select auth.uid()));

-- ---------- functions the app calls ----------
-- Find players who turned the partner feature on. By name (starts with), exact player ID, or exact email.
-- Emails are only compared, never returned.
create function public.find_players(q text)
returns table (user_id uuid, name text, player_id text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  term text := btrim(coalesce(q, ''));
begin
  if auth.uid() is null or not exists (select 1 from public.profiles me where me.user_id = auth.uid()) then
    raise exception 'turn the partner feature on first';
  end if;
  if char_length(term) < 2 then
    return;
  end if;
  return query
    select p.user_id, p.name, p.player_id
    from public.profiles p
    join auth.users u on u.id = p.user_id
    where p.user_id <> auth.uid()
      and case
            when position('@' in term) > 0 then lower(u.email) = lower(term)
            when upper(term) ~ '^AQ-[A-Z0-9]{6}$' then p.player_id = upper(term)
            when char_length(term) < 3 then lower(p.name) = lower(term)
            else starts_with(lower(p.name), lower(term))
          end
    order by (lower(p.name) = lower(term)) desc, p.name
    limit 10;
end;
$$;
revoke all on function public.find_players(text) from public, anon;
grant execute on function public.find_players(text) to authenticated;

-- "Erase all data" in the app also erases what was shared
create function public.clear_my_shared_data()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'sign-in required';
  end if;
  delete from public.activities where user_id = auth.uid();
  delete from public.shared_reviews where user_id = auth.uid();
end;
$$;
revoke all on function public.clear_my_shared_data() from public, anon;
grant execute on function public.clear_my_shared_data() to authenticated;
