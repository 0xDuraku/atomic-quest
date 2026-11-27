\set ON_ERROR_STOP on
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');

create function public.expect_error(q text, label text) returns void language plpgsql as $$
begin
  begin
    execute q;
  exception when others then
    raise notice 'PASS: % (%)', label, sqlerrm;
    return;
  end;
  raise exception 'FAIL: % should have been rejected', label;
end $$;
create function public.expect(ok boolean, label text) returns void language plpgsql as $$
begin
  if ok is not true then raise exception 'FAIL: %', label; end if;
  raise notice 'PASS: %', label;
end $$;

-- user A saves data
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into public.saves (doc_id, data) values ('core', '{"name":"A"}'), ('log-2026-11', '{"days":{}}');
select public.expect((select count(*) from public.saves) = 2, 'A sees exactly its own 2 rows');

-- user B
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select public.expect((select count(*) from public.saves) = 0, 'B cannot read A data');
with u as (update public.saves set data = '{"hack":1}' returning 1)
select public.expect((select count(*) from u) = 0, 'B cannot change A data');
with d as (delete from public.saves returning 1)
select public.expect((select count(*) from d) = 0, 'B cannot delete A data');
select public.expect_error($q$insert into public.saves (user_id, doc_id, data) values ('00000000-0000-0000-0000-00000000000a','log-2026-10','{}')$q$, 'B writing as A');
insert into public.saves (doc_id, data) values ('core', '{"name":"B"}');
select public.expect_error($q$update public.saves set user_id = '00000000-0000-0000-0000-00000000000a', doc_id = 'log-2026-09'$q$, 'B moving a row to A');
select public.expect_error($q$insert into public.saves (doc_id, data) values ('whatever','{}')$q$, 'invalid doc_id');
select public.expect_error($q$insert into public.saves (doc_id, data) values ('log-2026-08','[1]')$q$, 'data is not an object');
select public.expect_error($q$insert into public.saves (doc_id, data) values ('log-2026-07', jsonb_build_object('x', repeat('a', 300000)))$q$, 'data too large');

-- signed-out visitor
set role anon;
set request.jwt.claim.sub = '';
select public.expect_error('select * from public.saves', 'anon reading the table');
select public.expect_error('select public.delete_my_account()', 'anon calling delete account');

-- B deletes their account; A is untouched
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select public.delete_my_account();
reset role;
select public.expect((select count(*) from auth.users) = 1, 'account B deleted');
select public.expect((select count(*) from public.saves where user_id = '00000000-0000-0000-0000-00000000000b') = 0, 'save B deleted with it');
select public.expect((select count(*) from public.saves where user_id = '00000000-0000-0000-0000-00000000000a') = 2, 'save A untouched');
