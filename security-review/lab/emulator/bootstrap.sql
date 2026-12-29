-- Local stand-in for the parts of Supabase the demo app depends on.
-- Mirrors the documented behaviour: API roles, JWT claims in request.jwt.claims,
-- auth.uid()/auth.jwt(), storage.buckets/objects, and the default grants that
-- existing Supabase projects give the API roles on schema public.
do $$ begin
  if not exists (select from pg_roles where rolname='anon') then create role anon nologin noinherit; end if;
  if not exists (select from pg_roles where rolname='authenticated') then create role authenticated nologin noinherit; end if;
  if not exists (select from pg_roles where rolname='service_role') then create role service_role nologin noinherit bypassrls; end if;
  if not exists (select from pg_roles where rolname='authenticator') then create role authenticator login noinherit password 'local-only'; end if;
end $$;
grant anon, authenticated, service_role to authenticator;

create extension if not exists pgcrypto;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;

create schema auth;
grant usage on schema auth to anon, authenticated, service_role;
create table auth.users (id uuid primary key default gen_random_uuid(), email text unique not null, encrypted_password text not null);
create function auth.jwt() returns jsonb language sql stable as
  $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt()->>'sub','')::uuid $$;
create function auth.role() returns text language sql stable as $$ select auth.jwt()->>'role' $$;

create schema storage;
grant usage on schema storage to anon, authenticated, service_role;
create table storage.buckets (id text primary key, name text not null, public boolean default false);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id),
  name text not null, owner_id text default auth.uid()::text, unique (bucket_id, name));
alter table storage.objects enable row level security;
grant all on storage.objects, storage.buckets to anon, authenticated, service_role;
create function storage.foldername(name text) returns text[] language sql immutable as
  $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;

-- emulator-only: login lookup and file bytes, never reachable through the API roles
create schema emu;
create table emu.files (bucket_id text, name text, body text, primary key (bucket_id, name));
create function emu.login(p_email text, p_password text) returns uuid language sql security definer set search_path = '' as
  $$ select id from auth.users where email = p_email and encrypted_password = public.crypt(p_password, encrypted_password) $$;
create function emu.bucket_public(b text) returns boolean language sql security definer set search_path='' as
  $$ select public from storage.buckets where id=b $$;
create function emu.file_body(b text, n text) returns text language sql security definer set search_path='' as
  $$ select body from emu.files where bucket_id=b and name=n $$;
create function emu.file_put(b text, n text, t text) returns void language sql security definer set search_path='' as
  $$ insert into emu.files values (b,n,t) on conflict (bucket_id,name) do update set body=excluded.body $$;
grant usage on schema emu to authenticator;
revoke execute on all functions in schema emu from public;
grant execute on all functions in schema emu to authenticator;
