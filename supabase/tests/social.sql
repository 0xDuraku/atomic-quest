\set ON_ERROR_STOP on
-- helpers come from rls.sql and partners.sql, which run first
reset role;
delete from auth.users;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000aa', 'ana@example.com'),
  ('00000000-0000-0000-0000-0000000000bb', 'budi@example.com'),
  ('00000000-0000-0000-0000-0000000000cc', 'citra@example.com');
set role authenticated;
select public.as_user('aa'); insert into public.profiles (name) values ('Ana');
select public.as_user('bb'); insert into public.profiles (name) values ('Budi');
select public.as_user('cc'); insert into public.profiles (name) values ('Citra');

-- ---------- leaderboard: opt-in ----------
select public.as_user('aa');
select public.expect(not (select board from public.profiles), 'nobody is on the leaderboard by default');
select public.expect_error('select * from public.leaderboard()', 'viewing the leaderboard without joining');
select public.expect_error('select public.report_day(current_date, 3, 3, 0, 0, 0)', 'reporting without joining');
select public.expect_error($q$insert into public.profiles (user_id, name, board) values (auth.uid(), 'Ana2', true)$q$, 'joining while creating the profile');
update public.profiles set board = true;
select public.expect((select count(*) from public.leaderboard()) = 1, 'only players who joined are listed');
select public.expect(public.rows_changed($q$update public.profiles set board = true where name = 'Budi'$q$) = 0, 'nobody can be signed up by someone else');

-- ---------- points are computed by the server ----------
select public.expect_error($q$insert into public.board_days (user_id, day, quests, full_done, mini_done, monsters, slips) values (auth.uid(), current_date, 3, 3, 0, 0, 0)$q$, 'writing points directly');
select public.report_day(current_date, 4, 2, 2, 0, 0);
select public.expect((select points from public.board_days) = 0.750, 'a mini version counts half');
select public.report_day(current_date, 1, 1, 0, 0, 0);
select public.expect((select points from public.board_days) = 0.333, 'a short list is measured against three');
select public.report_day(current_date, 5, 5, 0, 3, 1);
select public.expect((select points from public.board_days) = 0.667, 'a slip takes its share away');
select public.report_day(current_date, 3, 0, 0, 3, 3);
select public.expect((select points from public.board_days) = 0, 'points never go below zero');
select public.report_day(current_date, 5, 5, 0, 0, 0);
select public.expect((select count(*) from public.board_days) = 1 and (select points from public.board_days) = 1, 'one row per day, at most one point');
select public.report_day(current_date - 1, 3, 3, 0, 0, 0);
select public.expect_error('select public.report_day(current_date - 3, 3, 3, 0, 0, 0)', 'reporting an old day');
select public.expect_error('select public.report_day(current_date + 3, 3, 3, 0, 0, 0)', 'reporting the future');
select public.expect_error('select public.report_day(null, 3, 3, 0, 0, 0)', 'reporting no day');
select public.expect_error('select public.report_day(current_date, 3, 3, 1, 0, 0)', 'more done than listed');
select public.expect_error('select public.report_day(current_date, 3, -1, 0, 0, 0)', 'negative counts');
select public.expect_error('select public.report_day(current_date, 3, 0, 0, 1, 2)', 'more slips than monsters');
select public.expect_error('select public.report_day(current_date, 100000, 0, 0, 0, 0)', 'absurd list size');
select public.expect_error('update public.board_days set full_done = 0', 'editing days directly');
select public.expect_error('delete from public.board_days', 'deleting single days');

-- ---------- ranking ----------
select public.as_user('bb'); update public.profiles set board = true;
select public.report_day(current_date, 6, 3, 0, 0, 0);
select public.expect((select count(*) from public.board_days) = 1, 'players read only their own days');
select public.expect((select string_agg(place || ':' || name || ':' || points, ',' order by place) from public.leaderboard()) = '1:Ana:2.00,2:Budi:0.50', 'ranked by points of the last 30 days');
select public.expect((select bool_and(players = 2) from public.leaderboard()), 'the number of players is reported');
-- old days drop out, and a month never counts for more than thirty days
reset role;
insert into public.board_days (user_id, day, quests, full_done, mini_done, monsters, slips)
  select '00000000-0000-0000-0000-0000000000bb', current_date - n, 3, 3, 0, 0, 0 from generate_series(1, 60) n;
insert into public.board_days (user_id, day, quests, full_done, mini_done, monsters, slips)
  values ('00000000-0000-0000-0000-0000000000bb', current_date + 1, 3, 3, 0, 0, 0);
set role authenticated;
select public.expect((select points from public.leaderboard() where name = 'Budi') <= 30, 'at most thirty points');
select public.expect((select points from public.leaderboard() where name = 'Budi') >= 29, 'recent days count');
-- the list is the first twenty plus yourself
reset role;
insert into auth.users (id, email) select ('10000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid, 'p' || n || '@example.com' from generate_series(1, 25) n;
insert into public.profiles (user_id, name, level, board) select id, 'Player' || right(id::text, 3), 50, true from auth.users where email like 'p%@example.com';
insert into public.board_days (user_id, day, quests, full_done, mini_done, monsters, slips)
  select id, current_date - n, 3, 3, 0, 0, 0 from auth.users, generate_series(0, 2) n where email like 'p%@example.com';
set role authenticated;
select public.as_user('aa');
select public.expect((select count(*) from public.leaderboard()) = 21, 'twenty places plus the caller');
select public.expect((select count(*) from public.leaderboard() where name = 'Ana') = 1, 'the caller is always listed');
select public.as_user('cc');
select public.expect((select count(*) from public.profiles) = 1, 'the leaderboard opens no profiles');
select public.expect_error('select * from public.leaderboard()', 'players who did not join see nothing');

-- adding a friend from the leaderboard goes through the normal request
select public.as_user('aa');
insert into public.friendships (addressee) values ('10000000-0000-0000-0000-000000000001');

-- leaving removes the points
update public.profiles set board = false where user_id = auth.uid();
select public.expect((select count(*) from public.board_days) = 0, 'leaving removes your days');
select public.expect_error('select public.report_day(current_date, 3, 3, 0, 0, 0)', 'reporting after leaving');
update public.profiles set board = true where user_id = auth.uid();
select public.expect((select points from public.leaderboard() where name = 'Ana') = 0, 'joining again starts from zero');

-- ---------- milestones ----------
reset role;
delete from public.friendships;
set role authenticated;
select public.as_user('aa');
insert into public.milestones (kind, ref, day) values ('level', '5', current_date), ('item', 'o:iron', current_date);
insert into public.milestones (kind, ref, day) values ('level', '5', current_date) on conflict (user_id, kind, ref) do nothing;
select public.expect((select count(*) from public.milestones) = 2, 'each milestone is recorded once');
select public.expect_error($q$insert into public.milestones (kind, ref, day) values ('other', '1', current_date)$q$, 'unknown kind');
select public.expect_error($q$insert into public.milestones (kind, ref, day) values ('trophy', '<b>hi</b>', current_date)$q$, 'free text as a milestone');
select public.expect_error($q$insert into public.milestones (kind, ref, day) values ('level', '6', current_date - 30)$q$, 'backdated milestone');
select public.expect_error($q$insert into public.milestones (user_id, kind, ref, day) values ('00000000-0000-0000-0000-0000000000bb', 'level', '9', current_date)$q$, 'milestone for someone else');
select public.expect_error($q$update public.milestones set ref = '99'$q$, 'rewriting a milestone');
select public.as_user('bb');
select public.expect((select count(*) from public.milestones) = 0, 'strangers see no milestones');
select public.expect_error($q$insert into public.reactions (milestone_id, emoji) values (1, 'love')$q$, 'cheering a stranger');
select public.expect(public.rows_changed('delete from public.milestones') = 0, 'nobody removes someone elses milestone');
insert into public.friendships (addressee) values ('00000000-0000-0000-0000-0000000000aa');
select public.expect((select count(*) from public.milestones) = 0, 'a pending request shows nothing');
select public.as_user('aa'); update public.friendships set status = 'accepted' where addressee = auth.uid();
select public.expect_error($q$insert into public.reactions (milestone_id, emoji) select id, 'love' from public.milestones limit 1$q$, 'cheering yourself');
select public.as_user('bb');
select public.expect((select count(*) from public.milestones) = 2, 'friends see milestones');
insert into public.reactions (milestone_id, emoji) select id, 'love' from public.milestones;
select public.expect_error($q$insert into public.reactions (milestone_id, emoji) select id, 'break' from public.milestones limit 1$q$, 'two reactions on one milestone');
select public.as_user('cc');
select public.expect((select count(*) from public.milestones) = 0 and (select count(*) from public.reactions) = 0, 'others see neither milestones nor cheers');
select public.as_user('aa');
select public.expect((select count(*) from public.reactions) = 2, 'the owner sees the cheers');
delete from public.friendships;
select public.expect((select count(*) from public.reactions) = 0, 'ending the friendship removes the cheers');

-- erase and delete
insert into public.activities (day, habit_key, habit_name, kind) values (current_date, 'read', 'Read', 'full');
update public.profiles set board = true where user_id = auth.uid();
select public.report_day(current_date, 3, 3, 0, 0, 0);
select public.clear_my_shared_data();
select public.expect((select count(*) from public.milestones) = 0 and (select count(*) from public.board_days) = 0 and (select count(*) from public.activities) = 0, 'erasing removes milestones and points');
select public.expect(not (select board from public.profiles where user_id = auth.uid()), 'erasing leaves the leaderboard');
select public.as_user('bb');
insert into public.milestones (kind, ref, day) values ('trophy', 'first', current_date);
select public.delete_my_account();
reset role;
select public.expect((select count(*) from public.board_days where user_id = '00000000-0000-0000-0000-0000000000bb') = 0 and (select count(*) from public.milestones) = 0, 'deleting the account removes points and milestones');

-- visitors who are not signed in
set role anon;
select public.expect_error('select * from public.milestones', 'anon reading milestones');
select public.expect_error('select * from public.board_days', 'anon reading points');
select public.expect_error('select * from public.leaderboard()', 'anon reading the leaderboard');
select public.expect_error('select public.report_day(current_date, 3, 3, 0, 0, 0)', 'anon reporting');
reset role;
