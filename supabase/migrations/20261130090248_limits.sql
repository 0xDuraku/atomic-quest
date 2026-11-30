-- Atomic Quest: per-account limits, so one account cannot fill the database or flood players.
-- Real play stays far below every limit. Rewriting a row that already exists is always allowed.

-- ---------- saves: at most 240 documents and 8 MB per account ----------
create function public.limit_saves()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  others int;
  bytes  bigint;
begin
  select count(*), coalesce(sum(octet_length(s.data::text)), 0) into others, bytes
    from public.saves s
   where s.user_id = new.user_id and s.doc_id <> new.doc_id;
  if others >= 240 or bytes + octet_length(new.data::text) > 8388608 then
    raise exception 'save limit reached';
  end if;
  return new;
end;
$$;
create trigger saves_limit before insert or update on public.saves
for each row execute function public.limit_saves();

-- ---------- shared check-ins: at most 200 per day ----------
create function public.limit_activities()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from public.activities a
                  where a.user_id = new.user_id and a.day = new.day and a.habit_key = new.habit_key)
     and (select count(*) from public.activities a where a.user_id = new.user_id and a.day = new.day) >= 200 then
    raise exception 'check-in limit reached';
  end if;
  return new;
end;
$$;
create trigger activities_limit before insert on public.activities
for each row execute function public.limit_activities();

-- ---------- shared reviews: at most 600 ----------
create function public.limit_reviews()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from public.shared_reviews v where v.user_id = new.user_id and v.rid = new.rid)
     and (select count(*) from public.shared_reviews v where v.user_id = new.user_id) >= 600 then
    raise exception 'review limit reached';
  end if;
  return new;
end;
$$;
create trigger shared_reviews_limit before insert on public.shared_reviews
for each row execute function public.limit_reviews();

-- ---------- milestones: at most 1500 ----------
create function public.limit_milestones()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from public.milestones m where m.user_id = new.user_id and m.kind = new.kind and m.ref = new.ref)
     and (select count(*) from public.milestones m where m.user_id = new.user_id) >= 1500 then
    raise exception 'milestone limit reached';
  end if;
  return new;
end;
$$;
create trigger milestones_limit before insert on public.milestones
for each row execute function public.limit_milestones();

-- ---------- friend requests: at most 50 waiting for an answer ----------
create function public.limit_requests()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.friendships f where f.requester = new.requester and f.status = 'pending') >= 50 then
    raise exception 'too many requests waiting';
  end if;
  return new;
end;
$$;
create trigger friendships_limit before insert on public.friendships
for each row execute function public.limit_requests();

revoke all on function public.limit_saves() from public, anon, authenticated;
revoke all on function public.limit_activities() from public, anon, authenticated;
revoke all on function public.limit_reviews() from public, anon, authenticated;
revoke all on function public.limit_milestones() from public, anon, authenticated;
revoke all on function public.limit_requests() from public, anon, authenticated;
