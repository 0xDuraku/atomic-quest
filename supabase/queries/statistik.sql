-- Jalankan di SQL Editor Supabase untuk memantau pertumbuhan user
select
  (select count(*) from auth.users)                                                as total_user,
  (select count(*) from auth.users where created_at > now() - interval '7 days')    as user_baru_7_hari,
  (select count(*) from public.saves where doc_id = 'core')                        as bikin_karakter,
  (select count(distinct user_id) from public.saves
     where doc_id like 'log-%' and updated_at > now() - interval '7 days')         as aktif_7_hari;
