create table if not exists public.nutriprep_records (
 user_id uuid primary key references auth.users(id) on delete cascade,
 data jsonb not null default '{}'::jsonb,
 revision bigint not null default 0
);
alter table public.nutriprep_records enable row level security;
revoke all on public.nutriprep_records from anon;
grant select, insert, update, delete on public.nutriprep_records to authenticated;
create policy "own records only" on public.nutriprep_records for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
