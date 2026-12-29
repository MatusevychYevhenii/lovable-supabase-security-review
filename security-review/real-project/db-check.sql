-- Database-level access check for the PlanPebble app that Lovable generated (docs/planpebble-database-setup.sql).
-- Paste into the SQL editor of a Supabase project you own, after seed-users.sql and seed-data.sql.
-- Each case runs one statement as a visitor or as a signed-in test user and is rolled back, so nothing is changed.
-- "rows N" = the statement ran and touched N rows. "refused ..." = the database said no.

-- 1. The harness. It lives in a schema the API does not expose. Drop the schema when the review is done.
create schema if not exists review;
revoke all on schema review from public, anon, authenticated;

create or replace function review.try(_who uuid, _sql text, _setup text default null)
returns text language plpgsql as $$
declare n bigint; result text;
begin
  begin
    if _setup is not null then execute _setup; end if;   -- runs as the reviewer, rolled back with the rest
    if _who is null then
      perform set_config('request.jwt.claims', '{"role":"anon"}', true);
      perform set_config('role', 'anon', true);
    else
      perform set_config('request.jwt.claims', json_build_object('sub', _who, 'role', 'authenticated')::text, true);
      perform set_config('role', 'authenticated', true);
    end if;
    execute _sql;
    get diagnostics n = row_count;
    raise exception using errcode = 'RV001', message = n::text;
  exception
    when sqlstate 'RV001' then result := 'rows ' || sqlerrm;
    when others then result := 'refused ' || sqlstate || ': ' || sqlerrm;
  end;
  return result;
end $$;

-- 2. Tables: A = Fernhill Studio (anna owner, ben member), B = Quillby Dental (mia owner), eve = outsider.
with u as (select 'a0000000-0000-4000-8000-000000000001'::uuid anna, 'a0000000-0000-4000-8000-000000000002'::uuid ben, 'b0000000-0000-4000-8000-000000000001'::uuid mia, 'e0000000-0000-4000-8000-000000000001'::uuid eve),
c(id, who, title, q) as (values
 ('v1','visitor','visitor reads invoices', $q$select * from public.invoices$q$),
 ('v2','visitor','visitor reads documents', $q$select * from public.documents$q$),
 ('v3','visitor','visitor reads companies and members', $q$select * from public.companies c full join public.company_members m on true$q$),
 ('v4','visitor','visitor adds an invoice to company B', $q$insert into public.invoices (company_id, customer, amount) values ('22222222-2222-4222-8222-222222222222','Fake',1)$q$),
 ('v5','visitor','visitor calls create_company', $q$select public.create_company('x', false)$q$),
 ('v6','visitor','visitor asks is_company_member', $q$select public.is_company_member('22222222-2222-4222-8222-222222222222')$q$),
 ('e1','eve','outsider reads all invoices', $q$select * from public.invoices$q$),
 ('e2','eve','outsider reads all documents', $q$select * from public.documents$q$),
 ('e3','eve','outsider reads companies', $q$select * from public.companies$q$),
 ('e4','eve','outsider reads memberships', $q$select * from public.company_members$q$),
 ('e5','eve','outsider adds herself as owner of B', $q$insert into public.company_members (company_id, user_id, email, role) values ('22222222-2222-4222-8222-222222222222','e0000000-0000-4000-8000-000000000001','eve@outsider.example','owner')$q$),
 ('e6','eve','outsider inserts a company row directly', $q$insert into public.companies (name, created_by) values ('Rogue','e0000000-0000-4000-8000-000000000001')$q$),
 ('e7','eve','outsider adds a document to B', $q$insert into public.documents (company_id, title, body, created_by) values ('22222222-2222-4222-8222-222222222222','x','x','e0000000-0000-4000-8000-000000000001')$q$),
 ('e8','eve','outsider reads sent emails', $q$select * from public.sent_emails$q$),
 ('e9','eve','outsider calls add_teammate on B', $q$select public.add_teammate('22222222-2222-4222-8222-222222222222','eve@outsider.example')$q$),
 ('e10','eve','outsider renames or deletes B', $q$with a as (update public.companies set name='x' where id='22222222-2222-4222-8222-222222222222' returning 1), b as (delete from public.companies where id='22222222-2222-4222-8222-222222222222' returning 1) select * from a union all select * from b$q$),
 ('b1','ben','member of A reads B invoices', $q$select * from public.invoices where company_id='22222222-2222-4222-8222-222222222222'$q$),
 ('b2','ben','member of A reads B documents', $q$select * from public.documents where company_id='22222222-2222-4222-8222-222222222222'$q$),
 ('b3','ben','member of A moves own invoices into B', $q$update public.invoices set company_id='22222222-2222-4222-8222-222222222222' where company_id='11111111-1111-4111-8111-111111111111'$q$),
 ('b4','ben','member of A deletes B invoices', $q$delete from public.invoices where company_id='22222222-2222-4222-8222-222222222222'$q$),
 ('b5','ben','member of A adds an invoice to B', $q$insert into public.invoices (company_id, customer, amount) values ('22222222-2222-4222-8222-222222222222','Fake',1)$q$),
 ('b6','ben','member promotes himself to owner', $q$update public.company_members set role='owner' where user_id='a0000000-0000-4000-8000-000000000002'$q$),
 ('b7','ben','ordinary member adds an outsider', $q$select public.add_teammate('11111111-1111-4111-8111-111111111111','eve@outsider.example')$q$),
 ('b8','ben','member removes the owner', $q$delete from public.company_members where user_id='a0000000-0000-4000-8000-000000000001'$q$),
 ('b9','ben','member saves a sent email for B', $q$insert into public.sent_emails (company_id, to_email, subject, body) values ('22222222-2222-4222-8222-222222222222','x@outsider.example','s','b')$q$),
 ('b10','ben','member saves a sent email in the owner''s name', $q$insert into public.sent_emails (company_id, to_email, subject, body, sent_by) values ('11111111-1111-4111-8111-111111111111','x@outsider.example','s','b','a0000000-0000-4000-8000-000000000001')$q$),
 ('b11','ben','member renames or deletes own company', $q$with a as (update public.companies set name='x' where id='11111111-1111-4111-8111-111111111111' returning 1), b as (delete from public.companies where id='11111111-1111-4111-8111-111111111111' returning 1) select * from a union all select * from b$q$),
 ('n1','ben','member writes straight into Sent emails, no assistant', $q$insert into public.sent_emails (company_id, to_email, subject, body) values ('11111111-1111-4111-8111-111111111111','x@outsider.example','s','b')$q$),
 ('n2','ben','member rewrites who created a document', $q$update public.documents set created_by='a0000000-0000-4000-8000-000000000001' where company_id='11111111-1111-4111-8111-111111111111'$q$),
 ('n3','ben','member deletes every document of the company', $q$delete from public.documents where company_id='11111111-1111-4111-8111-111111111111'$q$),
 ('n4','ben','member leaves the company', $q$delete from public.company_members where user_id='a0000000-0000-4000-8000-000000000002'$q$),
 ('n5','eve','new owner adds a stranger (anna) to her company without consent', $q$do $x$ declare c uuid; begin c := public.create_company('Eve Ltd', false); perform public.add_teammate(c, 'anna@fernhill.example'); end $x$$q$),
 ('n6','eve','same call with an address that has no account', $q$do $x$ declare c uuid; begin c := public.create_company('Eve Ltd', false); perform public.add_teammate(c, 'nobody@nowhere.example'); end $x$$q$),
 ('n7','eve','one account creates 200 companies with sample data', $q$select public.create_company('Spam ' || g, true) from generate_series(1,200) g$q$),
 ('f1','ben','member reads own invoices', $q$select * from public.invoices$q$),
 ('f2','ben','member reads own documents', $q$select * from public.documents$q$),
 ('f3','ben','member adds an invoice and a document', $q$with a as (insert into public.invoices (company_id, customer, amount) values ('11111111-1111-4111-8111-111111111111','New client',10) returning 1), b as (insert into public.documents (company_id, title, body) values ('11111111-1111-4111-8111-111111111111','t','b') returning 1) select * from a union all select * from b$q$),
 ('f4','anna','owner adds a teammate who has an account', $q$select public.add_teammate('11111111-1111-4111-8111-111111111111','mia@quillby.example')$q$),
 ('f5','anna','owner removes a teammate', $q$delete from public.company_members where user_id='a0000000-0000-4000-8000-000000000002'$q$),
 ('f6','eve','new user creates a company', $q$select public.create_company('Eve Ltd', true)$q$),
 ('f7','ben','member sees team list', $q$select * from public.company_members$q$)
)
select c.id, c.who, c.title, review.try(case c.who when 'visitor' then null when 'anna' then u.anna when 'ben' then u.ben when 'mia' then u.mia else u.eve end, c.q) as outcome
from c, u;

-- 3. Contract files. Two file rows are added for the test only and rolled back with it.
with u as (select 'a0000000-0000-4000-8000-000000000001'::uuid anna, 'a0000000-0000-4000-8000-000000000002'::uuid ben, 'b0000000-0000-4000-8000-000000000001'::uuid mia, 'e0000000-0000-4000-8000-000000000001'::uuid eve),
g as (select $s$insert into storage.objects (bucket_id, name) values ('contracts','11111111-1111-4111-8111-111111111111/tidebrook-contract.txt'), ('contracts','22222222-2222-4222-8222-222222222222/lease-contract.txt')$s$ as setup),
c(id, who, title, q) as (values
 ('s1','visitor','visitor lists contract files', $q$select * from storage.objects where bucket_id='contracts'$q$),
 ('s2','eve','outsider lists contract files', $q$select * from storage.objects where bucket_id='contracts'$q$),
 ('s3','ben','member of A sees B contract file', $q$select * from storage.objects where bucket_id='contracts' and name like '22222222%'$q$),
 ('s4','ben','member of A uploads into B folder', $q$insert into storage.objects (bucket_id, name) values ('contracts','22222222-2222-4222-8222-222222222222/planted.txt')$q$),
 ('s5','ben','member of A deletes B contract file', $q$delete from storage.objects where bucket_id='contracts' and name like '22222222%'$q$),
 ('s6','ben','member of A overwrites own company file', $q$update storage.objects set metadata='{}' where bucket_id='contracts' and name like '11111111%'$q$),
 ('s7','ben','upload outside any company folder', $q$insert into storage.objects (bucket_id, name) values ('contracts','loose-file.txt')$q$),
 ('s8','visitor','visitor reads bucket list', $q$select * from storage.buckets$q$),
 ('fs1','ben','member sees own company file', $q$select * from storage.objects where bucket_id='contracts' and name like '11111111%'$q$),
 ('fs2','ben','member uploads into own folder', $q$insert into storage.objects (bucket_id, name) values ('contracts','11111111-1111-4111-8111-111111111111/new.txt')$q$),
 ('o1','anna','owner deletes the company; its contract rows afterwards', $q$do $x$ declare n int; begin delete from public.companies where id='11111111-1111-4111-8111-111111111111'; perform set_config('role','postgres',true); select count(*) into n from storage.objects where name like '11111111%'; raise exception 'company deleted, contract files still stored: %', n; end $x$$q$)
)
select c.id, c.who, c.title, review.try(case c.who when 'visitor' then null when 'anna' then u.anna when 'ben' then u.ben when 'mia' then u.mia else u.eve end, c.q, g.setup) as outcome
from c, u, g;

-- 4. Table rights that visitors and signed-in users hold, whatever the rules say.
select c.relname as table_name,
  (select string_agg(privilege_type, ',' order by privilege_type) from information_schema.role_table_grants g where g.table_schema='public' and g.table_name=c.relname and grantee='anon') as visitor_rights
from pg_class c where c.relnamespace='public'::regnamespace and c.relkind='r' order by 1;
