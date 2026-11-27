\set ON_ERROR_STOP on
-- helpers come from rls.sql, which runs first
reset role;
delete from auth.users;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000aa', 'ana@example.com'),
  ('00000000-0000-0000-0000-0000000000bb', 'budi@example.com'),
  ('00000000-0000-0000-0000-0000000000cc', 'citra@example.com'),
  ('00000000-0000-0000-0000-0000000000dd', 'dodo@example.com');
create function public.as_user(who text) returns void language sql as
  $$ select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000' || who, false) $$;
create function public.rows_changed(q text) returns int language plpgsql as
  $$ declare n int; begin execute q; get diagnostics n = row_count; return n; end $$;

set role authenticated;
select public.as_user('aa');
select public.expect_error($q$select * from public.find_players('bud')$q$, 'search before turning the feature on');
insert into public.profiles (name) values ('Ana');
select public.expect((select player_id ~ '^AQ-[A-Z2-9]{6}$' from public.profiles), 'player id is generated');
select public.expect_error($q$update public.profiles set player_id = 'AQ-AAAAAA'$q$, 'changing the player id');
select public.as_user('bb');
select public.expect_error($q$insert into public.profiles (name) values ('ana')$q$, 'name taken, any letter case');
select public.expect_error($q$insert into public.profiles (name) values ('Budi  B')$q$, 'double space in name');
select public.expect_error($q$insert into public.profiles (name) values ('budi@x')$q$, 'at sign in name');
select public.expect_error($q$insert into public.profiles (name) values (' Budi')$q$, 'leading space in name');
select public.expect_error($q$insert into public.profiles (user_id, name) values ('00000000-0000-0000-0000-0000000000cc', 'Fake')$q$, 'profile for someone else');
insert into public.profiles (name) values ('Budi');
select public.as_user('cc'); insert into public.profiles (name) values ('Citra');

-- strangers see nothing
select public.expect((select count(*) from public.profiles) = 1, 'a stranger sees only their own profile');
select public.as_user('aa');
select public.expect((select count(*) from public.find_players('bud')) = 1, 'search by name prefix');
select public.expect((select count(*) from public.find_players('BUDI@example.com')) = 1, 'search by exact email');
select public.expect((select count(*) from public.find_players('budi@')) = 0, 'partial email finds nobody');
select public.expect((select count(*) from public.find_players('%')) = 0 and (select count(*) from public.find_players('%%%')) = 0, 'wildcards are literal');
select public.expect((select count(*) from public.find_players('dodo@example.com')) = 0, 'users without a profile cannot be found');
select public.expect((select count(*) from public.find_players('ana')) = 0, 'search never returns yourself');
reset role;
select set_config('test.budi', (select player_id from public.profiles where name = 'Budi'), false);
set role authenticated;
select public.expect((select name from public.find_players(lower(current_setting('test.budi')))) = 'Budi', 'search by player id');

-- shared data before there is any partnership
select public.as_user('aa');
insert into public.activities (day, habit_key, habit_name, kind) values
  (current_date, 'water', 'Drink water', 'full'), (current_date, 'scroll', 'Scrolling', 'resist');
insert into public.shared_reviews (rid, day, answers) values ('review0001', current_date, '{"q1":"good week"}');
select public.expect_error($q$insert into public.activities (day, habit_key, habit_name, kind) values (current_date - 30, 'old', 'Old', 'full')$q$, 'backdating far into the past');
select public.expect_error($q$insert into public.activities (day, habit_key, habit_name, kind) values (current_date + 5, 'new', 'New', 'full')$q$, 'recording the future');
select public.as_user('bb');
select public.expect((select count(*) from public.activities) = 0 and (select count(*) from public.shared_reviews) = 0, 'strangers see no activity');

-- request and approval
select public.as_user('aa');
select public.expect_error($q$insert into public.friendships (addressee, status) values ('00000000-0000-0000-0000-0000000000bb', 'accepted')$q$, 'creating an accepted partnership');
select public.expect_error($q$insert into public.friendships (requester, addressee) values ('00000000-0000-0000-0000-0000000000cc', '00000000-0000-0000-0000-0000000000bb')$q$, 'requesting in someone elses name');
insert into public.friendships (addressee) values ('00000000-0000-0000-0000-0000000000bb');
select public.expect(public.rows_changed($q$update public.friendships set status = 'accepted'$q$) = 0, 'the requester cannot approve their own request');
select public.as_user('bb');
select public.expect((select count(*) from public.profiles where name = 'Ana') = 1, 'a pending request shows who asked');
select public.expect((select count(*) from public.activities) = 0, 'pending requests see no activity');
select public.expect_error($q$insert into public.friendships (addressee) values ('00000000-0000-0000-0000-0000000000aa')$q$, 'a second row for the same pair');
select public.expect_error($q$update public.friendships set addressee = '00000000-0000-0000-0000-0000000000cc'$q$, 'redirecting a request');
select public.as_user('cc');
select public.expect((select count(*) from public.friendships) = 0, 'others cannot see the request');
select public.expect(public.rows_changed($q$delete from public.friendships$q$) = 0, 'others cannot delete the request');
select public.as_user('bb');
select public.expect(public.rows_changed($q$update public.friendships set status = 'accepted'$q$) = 1, 'the invited player approves');
select public.expect((select count(*) from public.activities) = 2 and (select count(*) from public.shared_reviews) = 1, 'partners see shared activity and reviews');

-- partners cannot edit each other
select public.expect(public.rows_changed($q$update public.activities set hidden = true$q$) = 0, 'a partner cannot hide your activity');
select public.expect_error($q$delete from public.activities$q$, 'deleting activity');
select public.expect_error($q$insert into public.activities (user_id, day, habit_key, habit_name, kind) values ('00000000-0000-0000-0000-0000000000aa', current_date, 'x', 'X', 'slip')$q$, 'posting as a partner');

-- reactions
insert into public.reactions (activity_id, emoji) select id, 'love' from public.activities;
insert into public.reactions (review_id, emoji) select id, 'break' from public.shared_reviews;
select public.expect((select count(*) from public.reactions) = 3, 'partner reacts to activity and review');
update public.reactions set emoji = 'break' where activity_id is not null;
select public.expect_error($q$insert into public.reactions (activity_id, emoji) select id, 'love' from public.activities limit 1$q$, 'two reactions on one item');
select public.expect_error($q$insert into public.reactions (activity_id, review_id, emoji) values (1, 1, 'love')$q$, 'one reaction on two items');
select public.expect_error($q$update public.reactions set emoji = 'angry'$q$, 'unknown emoji');
select public.as_user('aa');
select public.expect((select count(*) from public.reactions) = 3, 'the owner sees reactions');
select public.expect_error($q$insert into public.reactions (activity_id, emoji) select id, 'love' from public.activities limit 1$q$, 'reacting to yourself');
select public.expect(public.rows_changed($q$delete from public.reactions$q$) = 0, 'the owner cannot remove a partners reaction');
select public.as_user('cc');
select public.expect((select count(*) from public.reactions) = 0, 'strangers see no reactions');
select public.expect_error($q$insert into public.reactions (activity_id, emoji) values (1, 'love')$q$, 'stranger reacting');

-- final check-ins
select public.as_user('aa');
select public.expect_error($q$update public.activities set kind = 'full' where habit_key = 'scroll'$q$, 'rewriting a check-in');
select public.expect_error($q$update public.activities set habit_name = 'Other'$q$, 'renaming a check-in');
update public.activities set kind = 'slip' where habit_key = 'scroll';
select public.expect((select count(*) from public.reactions where activity_id is not null) = 1, 'resisted to slipped drops its reactions');
select public.expect_error($q$update public.activities set kind = 'resist' where habit_key = 'scroll'$q$, 'slipped back to resisted');
select public.expect_error($q$delete from public.shared_reviews$q$, 'deleting a review');
select public.expect_error($q$update public.shared_reviews set answers = '{}'$q$, 'editing a review');

-- stop sharing hides, sharing again shows the same record
update public.activities set hidden = true where habit_key = 'water';
select public.expect((select count(*) from public.activities) = 2, 'the owner still has the hidden record');
select public.as_user('bb');
select public.expect((select count(*) from public.activities) = 1, 'hidden activity disappears for partners');
select public.expect((select count(*) from public.reactions where activity_id is not null) = 0, 'and so do its reactions');
select public.as_user('aa');
update public.activities set hidden = false where habit_key = 'water';

-- ending the partnership
select public.as_user('bb');
select public.expect(public.rows_changed($q$delete from public.friendships$q$) = 1, 'either side can end it');
select public.expect((select count(*) from public.activities) = 0 and (select count(*) from public.shared_reviews) = 0, 'access ends with it');
select public.expect((select count(*) from public.profiles) = 1, 'and the profile is no longer visible');
reset role;
select public.expect((select count(*) from public.reactions) = 0, 'reactions between them are removed');

-- erase shared data, delete account
set role anon;
select public.expect_error('select * from public.profiles', 'anon reading profiles');
select public.expect_error('select * from public.activities', 'anon reading activity');
select public.expect_error($q$select * from public.find_players('ana')$q$, 'anon searching');
select public.expect_error('select public.clear_my_shared_data()', 'anon clearing data');
set role authenticated;
select public.as_user('bb'); insert into public.activities (day, habit_key, habit_name, kind) values (current_date, 'run', 'Run', 'full');
select public.as_user('aa'); select public.clear_my_shared_data();
reset role;
select public.expect((select count(*) from public.activities) = 1 and (select count(*) from public.shared_reviews) = 0, 'erase removes only your own shared data');
set role authenticated;
select public.as_user('bb'); select public.delete_my_account();
reset role;
select public.expect((select count(*) from public.profiles where name = 'Budi') = 0 and (select count(*) from public.activities) = 0, 'deleting the account removes the shared data');

-- deleting an account in the middle of an active partnership with reactions both ways
set role authenticated;
select public.as_user('aa'); insert into public.friendships (addressee) values ('00000000-0000-0000-0000-0000000000cc');
insert into public.activities (day, habit_key, habit_name, kind) values (current_date, 'read', 'Read', 'full');
select public.as_user('cc'); update public.friendships set status = 'accepted';
insert into public.reactions (activity_id, emoji) select id, 'love' from public.activities where user_id <> auth.uid();
insert into public.activities (day, habit_key, habit_name, kind) values (current_date, 'walk', 'Walk', 'full');
select public.as_user('aa');
insert into public.reactions (activity_id, emoji) select id, 'break' from public.activities where user_id <> auth.uid();
select public.delete_my_account();
reset role;
select public.expect((select count(*) from public.friendships) = 0 and (select count(*) from public.reactions) = 0, 'account deletion removes the partnership and reactions');
select public.expect((select count(*) from public.activities where habit_key = 'walk') = 1, 'the partner keeps their own activity');
