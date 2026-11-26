-- Atomic Quest: penyimpanan save per user

create table public.saves (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  doc_id     text        not null check (doc_id = 'core' or doc_id ~ '^log-20[0-9]{2}-(0[1-9]|1[0-2])$'),
  data       jsonb       not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 262144),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, doc_id)
);

create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger saves_touch_updated_at
before update on public.saves
for each row execute function public.touch_updated_at();

-- Hak akses eksplisit: pengunjung tanpa login nggak punya akses sama sekali
revoke all on table public.saves from anon, authenticated;
grant select, insert, update, delete on table public.saves to authenticated;
grant select, insert, update, delete on table public.saves to service_role;

-- Row Level Security: tiap user cuma bisa lihat dan ubah datanya sendiri
alter table public.saves enable row level security;

create policy "baca save sendiri" on public.saves
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "tambah save sendiri" on public.saves
  for insert to authenticated with check ((select auth.uid()) = user_id);

create policy "ubah save sendiri" on public.saves
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "hapus save sendiri" on public.saves
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Hapus akun sendiri (save ikut terhapus lewat cascade)
create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'harus login';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
