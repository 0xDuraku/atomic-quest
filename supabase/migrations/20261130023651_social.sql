-- Atomic Quest: friends' milestones and an opt-in leaderboard
-- Additive: the previous version of the app keeps working against this schema.

-- ---------- joining the leaderboard ----------
alter table public.profiles add column board boolean not null default false;
grant update (board) on public.profiles to authenticated;

-- One row per player and day, counts only (never habit names). Points are worked out here,
-- at most 1 per day: the share of quests done (a mini version counts half) minus the share of
-- monsters slipped. Lists shorter than three are measured against three.
create table public.board_days (
  user_id   uuid     not null references public.profiles (user_id) on delete cascade,
  day       date     not null,
  quests    smallint not null check (quests between 0 and 200),
  full_done smallint not null check (full_done >= 0),
  mini_done smallint not null check (mini_done >= 0),
  monsters  smallint not null check (monsters between 0 and 200),
  slips     smallint not null check (slips >= 0),
  points    numeric(5, 3) not null generated always as (
    greatest(0, least(1,
      (full_done + mini_done * 0.5) / greatest(quests, 3) - slips * 1.0 / greatest(monsters, 3)))
  ) stored,
  primary key (user_id, day),
  check (full_done + mini_done <= quests),
  check (slips <= monsters)
);

revoke all on table public.board_days from anon, authenticated;
grant all on table public.board_days to service_role;
grant select on public.board_days to authenticated;
alter table public.board_days enable row level security;
-- Players read only their own days. Everyone else only ever gets the total, through leaderboard().
create policy "see own leaderboard days" on public.board_days
  for select to authenticated using (user_id = (select auth.uid()));

-- Check-ins can only be made for today or yesterday, so only those days are accepted.
-- The window is wide enough for every time zone.
create function public.report_day(p_day date, p_quests int, p_full int, p_mini int, p_monsters int, p_slips int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  utc timestamp := now() at time zone 'utc';
begin
  if auth.uid() is null or not exists (select 1 from public.profiles me where me.user_id = auth.uid() and me.board) then
    raise exception 'join the leaderboard first';
  end if;
  if p_day is null or p_day < (utc - interval '12 hours')::date - 1 or p_day > (utc + interval '14 hours')::date then
    raise exception 'only today or yesterday can be reported';
  end if;
  insert into public.board_days as b (user_id, day, quests, full_done, mini_done, monsters, slips)
  values (auth.uid(), p_day, p_quests, p_full, p_mini, p_monsters, p_slips)
  on conflict (user_id, day) do update
    set quests = excluded.quests, full_done = excluded.full_done, mini_done = excluded.mini_done,
        monsters = excluded.monsters, slips = excluded.slips;
end;
$$;
revoke all on function public.report_day(date, int, int, int, int, int) from public, anon;
grant execute on function public.report_day(date, int, int, int, int, int) to authenticated;

-- The first twenty players by points of the last 30 days, plus the caller. Only for players who joined.
create function public.leaderboard()
returns table (place int, user_id uuid, name text, level int, look jsonb, points numeric, days int, players int)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (select 1 from public.profiles me where me.user_id = auth.uid() and me.board) then
    raise exception 'join the leaderboard first';
  end if;
  return query
    with scores as (
      select p.user_id as id, p.name as who, p.level as lv, p.look as face,
             round(coalesce(s.total, 0), 2) as total, coalesce(s.active, 0) as active
      from public.profiles p
      left join lateral (
        -- never more than thirty days, so nobody can score above a perfect month
        select sum(r.points) as total, (count(*) filter (where r.points > 0))::int as active
        from (select b.points from public.board_days b
              where b.user_id = p.user_id and b.day >= current_date - 30
              order by b.day desc limit 30) r
      ) s on true
      where p.board
    ), ranked as (
      select (rank() over (order by s.total desc))::int as spot,
             row_number() over (order by s.total desc, s.lv desc, lower(s.who)) as line,
             (count(*) over ())::int as everyone,
             s.*
      from scores s
    )
    select r.spot, r.id, r.who, r.lv, r.face, r.total, r.active, r.everyone
    from ranked r
    where r.line <= 20 or r.id = auth.uid()
    order by r.line;
end;
$$;
revoke all on function public.leaderboard() from public, anon;
grant execute on function public.leaderboard() to authenticated;

-- Leaving removes the points, so joining again starts from zero
create function public.forget_board_days()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.board and not new.board then
    delete from public.board_days where user_id = old.user_id;
  end if;
  return new;
end;
$$;
create trigger profiles_board_leave after update of board on public.profiles
for each row execute function public.forget_board_days();
revoke all on function public.forget_board_days() from public, anon, authenticated;

-- ---------- milestones friends can cheer for ----------
-- Level ups, trophies, new items and attribute ranks. Only identifiers: the app words them.
create table public.milestones (
  id         bigint      generated always as identity primary key,
  user_id    uuid        not null default auth.uid() references public.profiles (user_id) on delete cascade,
  kind       text        not null check (kind in ('level', 'trophy', 'item', 'rank')),
  ref        text        not null check (ref ~ '^[a-z0-9:]{1,24}$'),
  day        date        not null,
  created_at timestamptz not null default now(),
  unique (user_id, kind, ref)
);
create index milestones_recent on public.milestones (created_at desc);

revoke all on table public.milestones from anon, authenticated;
grant all on table public.milestones to service_role;
grant select, delete on public.milestones to authenticated;
grant insert (user_id, kind, ref, day) on public.milestones to authenticated;
alter table public.milestones enable row level security;

create policy "see own and friends milestones" on public.milestones
  for select to authenticated using (
    user_id = (select auth.uid())
    or exists (select 1 from public.friendships f
         where f.status = 'accepted'
           and ((f.requester = (select auth.uid()) and f.addressee = milestones.user_id)
             or (f.addressee = (select auth.uid()) and f.requester = milestones.user_id))));
create policy "record own milestone" on public.milestones
  for insert to authenticated with check (
    user_id = (select auth.uid()) and day between current_date - 7 and current_date + 1);
create policy "hide own milestones" on public.milestones
  for delete to authenticated using (user_id = (select auth.uid()));

-- reactions now have a third kind of target
alter table public.reactions add column milestone_id bigint references public.milestones (id) on delete cascade;
alter table public.reactions drop constraint reactions_check;
alter table public.reactions add constraint reactions_one_target check (num_nonnulls(activity_id, review_id, milestone_id) = 1);
alter table public.reactions add constraint reactions_user_milestone_key unique (user_id, milestone_id);
create index reactions_milestone on public.reactions (milestone_id);
grant insert (milestone_id) on public.reactions to authenticated;

drop policy "see reactions on visible items" on public.reactions;
create policy "see reactions on visible items" on public.reactions
  for select to authenticated using (
    exists (select 1 from public.activities a where a.id = reactions.activity_id)
    or exists (select 1 from public.shared_reviews v where v.id = reactions.review_id)
    or exists (select 1 from public.milestones m where m.id = reactions.milestone_id));
drop policy "react to a partner" on public.reactions;
create policy "react to a partner" on public.reactions
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and (exists (select 1 from public.activities a where a.id = reactions.activity_id and a.user_id <> (select auth.uid()))
      or exists (select 1 from public.shared_reviews v where v.id = reactions.review_id and v.user_id <> (select auth.uid()))
      or exists (select 1 from public.milestones m where m.id = reactions.milestone_id and m.user_id <> (select auth.uid()))));

create or replace function public.forget_partner_reactions()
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
  delete from public.reactions r using public.milestones m
   where r.milestone_id = m.id
     and ((r.user_id = old.requester and m.user_id = old.addressee) or (r.user_id = old.addressee and m.user_id = old.requester));
  return old;
end;
$$;

-- "Erase all data" in the app also erases the milestones and leaves the leaderboard
create or replace function public.clear_my_shared_data()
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
  delete from public.milestones where user_id = auth.uid();
  update public.profiles set board = false where user_id = auth.uid();
end;
$$;
