-- Run in the Supabase SQL Editor to keep an eye on user growth
select
  (select count(*) from auth.users)                                                as total_users,
  (select count(*) from auth.users where created_at > now() - interval '7 days')    as new_users_7_days,
  (select count(*) from public.saves where doc_id = 'core')                        as characters_created,
  (select count(distinct user_id) from public.saves
     where doc_id like 'log-%' and updated_at > now() - interval '7 days')         as active_users_7_days;
