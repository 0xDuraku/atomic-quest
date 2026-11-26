\set ON_ERROR_STOP on
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');

create function public.expect_error(q text, label text) returns void language plpgsql as $$
begin
  begin
    execute q;
  exception when others then
    raise notice 'LULUS: % (%)', label, sqlerrm;
    return;
  end;
  raise exception 'GAGAL: % seharusnya ditolak', label;
end $$;
create function public.expect(ok boolean, label text) returns void language plpgsql as $$
begin
  if ok is not true then raise exception 'GAGAL: %', label; end if;
  raise notice 'LULUS: %', label;
end $$;

-- user A menyimpan data
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into public.saves (doc_id, data) values ('core', '{"name":"A"}'), ('log-2026-11', '{"days":{}}');
select public.expect((select count(*) from public.saves) = 2, 'A melihat 2 barisnya sendiri');

-- user B
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select public.expect((select count(*) from public.saves) = 0, 'B tidak bisa membaca data A');
with u as (update public.saves set data = '{"hack":1}' returning 1)
select public.expect((select count(*) from u) = 0, 'B tidak bisa mengubah data A');
with d as (delete from public.saves returning 1)
select public.expect((select count(*) from d) = 0, 'B tidak bisa menghapus data A');
select public.expect_error($q$insert into public.saves (user_id, doc_id, data) values ('00000000-0000-0000-0000-00000000000a','log-2026-10','{}')$q$, 'B menulis atas nama A');
insert into public.saves (doc_id, data) values ('core', '{"name":"B"}');
select public.expect_error($q$update public.saves set user_id = '00000000-0000-0000-0000-00000000000a', doc_id = 'log-2026-09'$q$, 'B memindahkan baris ke A');
select public.expect_error($q$insert into public.saves (doc_id, data) values ('sembarang','{}')$q$, 'doc_id ngawur');
select public.expect_error($q$insert into public.saves (doc_id, data) values ('log-2026-08','[1]')$q$, 'data bukan objek');
select public.expect_error($q$insert into public.saves (doc_id, data) values ('log-2026-07', jsonb_build_object('x', repeat('a', 300000)))$q$, 'data kebesaran');

-- pengunjung tanpa login
set role anon;
set request.jwt.claim.sub = '';
select public.expect_error('select * from public.saves', 'anon membaca tabel');
select public.expect_error('select public.delete_my_account()', 'anon memanggil hapus akun');

-- B menghapus akunnya; data A utuh
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select public.delete_my_account();
reset role;
select public.expect((select count(*) from auth.users) = 1, 'akun B terhapus');
select public.expect((select count(*) from public.saves where user_id = '00000000-0000-0000-0000-00000000000b') = 0, 'save B ikut terhapus');
select public.expect((select count(*) from public.saves where user_id = '00000000-0000-0000-0000-00000000000a') = 2, 'save A tetap utuh');
