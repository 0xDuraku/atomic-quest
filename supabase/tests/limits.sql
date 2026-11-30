\set ON_ERROR_STOP on
-- helpers come from rls.sql and partners.sql, which run first
reset role;
delete from auth.users;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000aa', 'ana@example.com'),
  ('00000000-0000-0000-0000-0000000000bb', 'budi@example.com');
insert into auth.users (id, email)
  select ('20000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid, 'q' || n || '@example.com' from generate_series(1, 52) n;
insert into public.profiles (user_id, name)
  select id, 'Quest' || right(id::text, 3) from auth.users where email like 'q%@example.com';
set role authenticated;
select public.as_user('aa'); insert into public.profiles (name) values ('Ana');
select public.as_user('bb'); insert into public.profiles (name) values ('Budi');

-- ---------- saves ----------
select public.as_user('aa');
insert into public.saves (doc_id, data) values ('core', '{}');
insert into public.saves (doc_id, data)
  select 'log-' || (2000 + n / 12) || '-' || lpad((n % 12 + 1)::text, 2, '0'), '{}' from generate_series(0, 238) n;
select public.expect((select count(*) from public.saves) = 240, 'twenty years of documents fit');
select public.expect_error($q$insert into public.saves (doc_id, data) values ('log-2090-01', '{}')$q$, 'one document too many');
insert into public.saves (doc_id, data) values ('core', '{"u":1}') on conflict (user_id, doc_id) do update set data = excluded.data;
update public.saves set data = '{"u":2}' where doc_id = 'core';
select public.expect((select data->>'u' from public.saves where doc_id = 'core') = '2', 'saving still works at the limit');
delete from public.saves;
insert into public.saves (doc_id, data)
  select 'log-2026-' || lpad(n::text, 2, '0'), jsonb_build_object('x', repeat('a', 260000)) from generate_series(1, 12) n;
insert into public.saves (doc_id, data)
  select 'log-2027-' || lpad(n::text, 2, '0'), jsonb_build_object('x', repeat('a', 260000)) from generate_series(1, 12) n;
insert into public.saves (doc_id, data)
  select 'log-2028-' || lpad(n::text, 2, '0'), jsonb_build_object('x', repeat('a', 260000)) from generate_series(1, 8) n;
select public.expect_error($q$insert into public.saves (doc_id, data) values ('log-2029-01', jsonb_build_object('x', repeat('a', 260000)))$q$, 'more than 8 MB');
update public.saves set data = jsonb_build_object('x', repeat('b', 260000)) where doc_id = 'log-2026-01';
select public.expect(true, 'rewriting a document of the same size works when full');
select public.expect_error($q$insert into public.saves (doc_id, data) values ('core', jsonb_build_object('x', repeat('a', 200000)))$q$, 'growing past 8 MB with the profile');
select public.as_user('bb');
insert into public.saves (doc_id, data) values ('core', '{}');
select public.expect((select count(*) from public.saves) = 1, 'one account at its limit does not affect another');

-- ---------- shared check-ins, reviews and milestones ----------
select public.as_user('aa');
insert into public.activities (day, habit_key, habit_name, kind)
  select current_date, 'h' || n, 'Habit', 'full' from generate_series(1, 200) n;
select public.expect_error($q$insert into public.activities (day, habit_key, habit_name, kind) values (current_date, 'extra', 'Habit', 'full')$q$, 'more than 200 check-ins a day');
insert into public.activities (day, habit_key, habit_name, kind) values (current_date, 'h1', 'Habit', 'full') on conflict (user_id, day, habit_key) do nothing;
insert into public.activities (day, habit_key, habit_name, kind) values (current_date - 1, 'h1', 'Habit', 'full');
select public.expect((select count(*) from public.activities) = 201, 'sending again and other days still work');

insert into public.shared_reviews (rid, day, answers)
  select 'review' || n, current_date, '{}' from generate_series(1, 600) n;
select public.expect_error($q$insert into public.shared_reviews (rid, day, answers) values ('reviewextra', current_date, '{}')$q$, 'more than 600 reviews');
insert into public.shared_reviews (rid, day, answers) values ('review1', current_date, '{}') on conflict (user_id, rid) do nothing;
select public.expect(true, 'sending a review again works at the limit');

insert into public.milestones (kind, ref, day)
  select 'level', n::text, current_date from generate_series(1, 1500) n;
select public.expect_error($q$insert into public.milestones (kind, ref, day) values ('level', '9999', current_date)$q$, 'more than 1500 milestones');
insert into public.milestones (kind, ref, day) values ('level', '1', current_date) on conflict (user_id, kind, ref) do nothing;
select public.expect(true, 'sending a milestone again works at the limit');

-- ---------- friend requests ----------
reset role;
set role authenticated;
select public.as_user('aa');
insert into public.friendships (addressee)
  select ('20000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid from generate_series(1, 50) n;
select public.expect_error($q$insert into public.friendships (addressee) values ('20000000-0000-0000-0000-000000000051')$q$, 'more than 50 requests waiting');
delete from public.friendships where addressee = '20000000-0000-0000-0000-000000000001';
insert into public.friendships (addressee) values ('20000000-0000-0000-0000-000000000051');
select public.expect((select count(*) from public.friendships) = 50, 'cancelling a request frees a place');
select public.as_user('bb');
insert into public.friendships (addressee) values ('20000000-0000-0000-0000-000000000052');
select public.expect((select count(*) from public.friendships) = 1, 'the limit is per player');
reset role;
