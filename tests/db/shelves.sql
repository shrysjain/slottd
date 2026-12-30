-- Run by scripts/test_db.sh against a throwaway cluster. The first block stands
-- in for the parts of Supabase that the migration relies on.
\set ON_ERROR_STOP on
create role anon; create role authenticated;
create schema auth;
grant usage on schema auth, public to anon, authenticated;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable
  as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
-- Supabase projects have historically granted new tables to both roles.
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');

\ir ../../supabase/migrations/20261230000000_shelves.sql

create function pg_temp.fails(command text, code text) returns void language plpgsql as $$
begin
  begin execute command;
  exception when others then
    if sqlstate = code then return; end if;
    raise exception 'Expected % but got % (%) for: %', code, sqlstate, sqlerrm, command;
  end;
  raise exception 'Expected % but it succeeded: %', code, command;
end $$;

-- Person A saves, updates, and is refused with a stale revision.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
do $$
declare r record;
begin
  select * into r from public.save_shelf('movies', 0, '{"v":1}'); assert r.saved and r.revision = 1;
  select * into r from public.save_shelf('movies', 1, '{"v":2}'); assert r.saved and r.revision = 2;
  select * into r from public.save_shelf('movies', 1, '{"v":3}'); assert not r.saved and r.revision = 2 and r.data = '{"v":2}';
  select * into r from public.save_shelf('movies', 0, '{"v":3}'); assert not r.saved and r.revision = 2;
  assert (select count(*) from public.shelves) = 1;
end $$;
select pg_temp.fails($$select * from public.save_shelf('books', 0, '{}')$$, '23514');
select pg_temp.fails($$select * from public.save_shelf('music', 0, '[]')$$, '23514');
select pg_temp.fails($$select * from public.save_shelf('music', 0, jsonb_build_object('x', repeat('a', 8388608)))$$, '23514');
select pg_temp.fails($$update public.shelves set data = '{}'$$, '42501');
select pg_temp.fails($$insert into public.shelves (user_id, medium, data) values (auth.uid(), 'music', '{}')$$, '42501');
select pg_temp.fails($$delete from public.shelves$$, '42501');

-- Person B sees nothing of A's, and saving does not touch it.
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
do $$
declare r record;
begin
  assert (select count(*) from public.shelves) = 0;
  select * into r from public.save_shelf('movies', 2, '{"stolen":true}'); assert not found;
  select * into r from public.save_shelf('movies', 0, '{"b":1}'); assert r.saved and r.revision = 1;
end $$;

-- Signed-out visitors can do nothing.
set role anon; set request.jwt.claim.sub = '';
select pg_temp.fails($$select * from public.shelves$$, '42501');
select pg_temp.fails($$select * from public.save_shelf('movies', 0, '{}')$$, '42501');
select pg_temp.fails($$select public.delete_account()$$, '42501');
set role authenticated;
select pg_temp.fails($$select * from public.save_shelf('movies', 0, '{}')$$, '42501');
select pg_temp.fails($$select public.delete_account()$$, '42501');

-- Deleting B's account removes B's lists and leaves A's.
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select public.delete_account();
reset role;
do $$ begin
  assert (select array_agg(data) from public.shelves) = array['{"v":2}'::jsonb];
  assert (select count(*) from auth.users) = 1;
end $$;
\echo 'Database rules pass.'
