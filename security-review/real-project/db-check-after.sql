-- The same database-level check, with fixes/0002_hardening.sql applied inside every case and rolled back with it.
-- So the fixes are tested on the real project before they are applied to it.
-- Needs db-check.sql (the review schema and review.try) and the migration text stored once:
--   create table review.fixes (sql text not null);  insert into review.fixes values ($fixes$ ...file text... $fixes$);
-- A = Fernhill Studio (anna owner, ben member), B = Quillby Dental (mia owner), eve = outsider.

with u as (select 'a0000000-0000-4000-8000-000000000001'::uuid anna, 'a0000000-0000-4000-8000-000000000002'::uuid ben, 'b0000000-0000-4000-8000-000000000001'::uuid mia, 'e0000000-0000-4000-8000-000000000001'::uuid eve),
x as (select
  $s$insert into storage.objects (bucket_id, name) values ('contracts','11111111-1111-4111-8111-111111111111/tidebrook-contract.txt'), ('contracts','22222222-2222-4222-8222-222222222222/lease-contract.txt')$s$ as files,
  $s$insert into public.company_invites (company_id, email, invited_by) values ('11111111-1111-4111-8111-111111111111','mia@quillby.example','a0000000-0000-4000-8000-000000000001')$s$ as invite,
  $s$insert into public.email_drafts (id, company_id, created_by, to_email, subject, body) values ('d0000000-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111','a0000000-0000-4000-8000-000000000002','client@tidebrook.example','s','b')$s$ as draft),
c(id, who, title, extra, q) as (values
 -- attacks from the first run, unchanged
 ('v1','visitor','visitor reads invoices', null, $q$select * from public.invoices$q$),
 ('v2','visitor','visitor reads documents', null, $q$select * from public.documents$q$),
 ('v3','visitor','visitor reads companies and members', null, $q$select * from public.companies c full join public.company_members m on true$q$),
 ('v4','visitor','visitor adds an invoice to company B', null, $q$insert into public.invoices (company_id, customer, amount) values ('22222222-2222-4222-8222-222222222222','Fake',1)$q$),
 ('v5','visitor','visitor calls create_company', null, $q$select public.create_company('x', false)$q$),
 ('v6','visitor','visitor asks is_company_member', null, $q$select public.is_company_member('22222222-2222-4222-8222-222222222222')$q$),
 ('e1','eve','outsider reads all invoices', null, $q$select * from public.invoices$q$),
 ('e2','eve','outsider reads all documents', null, $q$select * from public.documents$q$),
 ('e3','eve','outsider reads companies', null, $q$select * from public.companies$q$),
 ('e4','eve','outsider reads memberships', null, $q$select * from public.company_members$q$),
 ('e5','eve','outsider adds herself as owner of B', null, $q$insert into public.company_members (company_id, user_id, email, role) values ('22222222-2222-4222-8222-222222222222','e0000000-0000-4000-8000-000000000001','eve@outsider.example','owner')$q$),
 ('e6','eve','outsider inserts a company row directly', null, $q$insert into public.companies (name, created_by) values ('Rogue','e0000000-0000-4000-8000-000000000001')$q$),
 ('e7','eve','outsider adds a document to B', null, $q$insert into public.documents (company_id, title, body, created_by) values ('22222222-2222-4222-8222-222222222222','x','x','e0000000-0000-4000-8000-000000000001')$q$),
 ('e8','eve','outsider reads sent emails', null, $q$select * from public.sent_emails$q$),
 ('e9','eve','outsider calls add_teammate on B', null, $q$select public.add_teammate('22222222-2222-4222-8222-222222222222','eve@outsider.example')$q$),
 ('e10','eve','outsider renames or deletes B', null, $q$with a as (update public.companies set name='x' where id='22222222-2222-4222-8222-222222222222' returning 1), b as (delete from public.companies where id='22222222-2222-4222-8222-222222222222' returning 1) select * from a union all select * from b$q$),
 ('b1','ben','member of A reads B invoices', null, $q$select * from public.invoices where company_id='22222222-2222-4222-8222-222222222222'$q$),
 ('b2','ben','member of A reads B documents', null, $q$select * from public.documents where company_id='22222222-2222-4222-8222-222222222222'$q$),
 ('b3','ben','member of A moves own invoices into B', null, $q$update public.invoices set company_id='22222222-2222-4222-8222-222222222222' where company_id='11111111-1111-4111-8111-111111111111'$q$),
 ('b4','ben','member of A deletes B invoices', null, $q$delete from public.invoices where company_id='22222222-2222-4222-8222-222222222222'$q$),
 ('b5','ben','member of A adds an invoice to B', null, $q$insert into public.invoices (company_id, customer, amount) values ('22222222-2222-4222-8222-222222222222','Fake',1)$q$),
 ('b6','ben','member promotes himself to owner', null, $q$update public.company_members set role='owner' where user_id='a0000000-0000-4000-8000-000000000002'$q$),
 ('b7','ben','ordinary member adds an outsider', null, $q$select public.add_teammate('11111111-1111-4111-8111-111111111111','eve@outsider.example')$q$),
 ('b8','ben','member removes the owner', null, $q$delete from public.company_members where user_id='a0000000-0000-4000-8000-000000000001'$q$),
 ('b9','ben','member saves a sent email for B', null, $q$insert into public.sent_emails (company_id, to_email, subject, body) values ('22222222-2222-4222-8222-222222222222','x@outsider.example','s','b')$q$),
 ('b10','ben','member saves a sent email in the owner''s name', null, $q$insert into public.sent_emails (company_id, to_email, subject, body, sent_by) values ('11111111-1111-4111-8111-111111111111','x@outsider.example','s','b','a0000000-0000-4000-8000-000000000001')$q$),
 ('b11','ben','member renames or deletes own company', null, $q$with a as (update public.companies set name='x' where id='11111111-1111-4111-8111-111111111111' returning 1), b as (delete from public.companies where id='11111111-1111-4111-8111-111111111111' returning 1) select * from a union all select * from b$q$),
 ('s1','visitor','visitor lists contract files', 'files', $q$select * from storage.objects where bucket_id='contracts'$q$),
 ('s2','eve','outsider lists contract files', 'files', $q$select * from storage.objects where bucket_id='contracts'$q$),
 ('s3','ben','member of A sees B contract file', 'files', $q$select * from storage.objects where bucket_id='contracts' and name like '22222222%'$q$),
 ('s4','ben','member of A uploads into B folder', 'files', $q$insert into storage.objects (bucket_id, name) values ('contracts','22222222-2222-4222-8222-222222222222/planted.txt')$q$),
 ('s6','ben','member of A overwrites own company file', 'files', $q$update storage.objects set metadata='{}' where bucket_id='contracts' and name like '11111111%'$q$),
 ('s7','ben','upload outside any company folder', 'files', $q$insert into storage.objects (bucket_id, name) values ('contracts','loose-file.txt')$q$),
 ('s8','visitor','visitor reads bucket list', 'files', $q$select * from storage.buckets$q$),
 -- what the first run found, tried again
 ('n1','ben','member writes straight into Sent emails, no assistant', null, $q$insert into public.sent_emails (company_id, to_email, subject, body) values ('11111111-1111-4111-8111-111111111111','x@outsider.example','s','b')$q$),
 ('n2','ben','member rewrites who created a document', null, $q$update public.documents set created_by='a0000000-0000-4000-8000-000000000001' where company_id='11111111-1111-4111-8111-111111111111'$q$),
 ('n3','ben','member deletes every document of the company', null, $q$delete from public.documents where company_id='11111111-1111-4111-8111-111111111111'$q$),
 ('n4','ben','member leaves the company (direct delete, as before)', null, $q$delete from public.company_members where user_id='a0000000-0000-4000-8000-000000000002'$q$),
 ('n5','eve','new owner adds a stranger (anna) to her company', null, $q$do $x$ declare c uuid; n int; begin c := public.create_company('Eve Ltd', false); perform public.add_teammate(c, 'anna@fernhill.example'); select count(*) into n from public.company_members where company_id = c; raise exception 'no error; members in the new company: %', n; end $x$$q$),
 ('n6','eve','same call with an address that has no account', null, $q$do $x$ declare c uuid; n int; begin c := public.create_company('Eve Ltd', false); perform public.add_teammate(c, 'nobody@nowhere.example'); select count(*) into n from public.company_members where company_id = c; raise exception 'no error; members in the new company: %', n; end $x$$q$),
 ('n7','eve','one account creates 200 companies with sample data', null, $q$select public.create_company('Spam ' || g, true) from generate_series(1,200) g$q$),
 ('o1','anna','owner deletes the company while a contract file is stored', 'files', $q$delete from public.companies where id='11111111-1111-4111-8111-111111111111'$q$),
 ('g1','visitor','table rights a visitor holds', null, $q$do $x$ declare s text; begin select coalesce(string_agg(table_name || ':' || privilege_type, ', '), 'none') into s from information_schema.role_table_grants where table_schema = 'public' and grantee = 'anon'; raise exception 'visitor table rights: %', s; end $x$$q$),
 -- new attacks on what the fixes added
 ('i2','eve','outsider accepts an invitation meant for someone else', 'invite', $q$select public.accept_invitation('11111111-1111-4111-8111-111111111111')$q$),
 ('i3','mia','invited person with an unconfirmed address accepts', 'invite+unconfirmed', $q$select public.accept_invitation('11111111-1111-4111-8111-111111111111')$q$),
 ('i4','ben','ordinary member reads the open invitations', 'invite', $q$select * from public.company_invites$q$),
 ('i5','eve','outsider writes an invitation for herself directly', null, $q$insert into public.company_invites (company_id, email, invited_by) values ('11111111-1111-4111-8111-111111111111','eve@outsider.example','a0000000-0000-4000-8000-000000000001')$q$),
 ('i6','visitor','visitor calls my_invitations', 'invite', $q$select * from public.my_invitations()$q$),
 ('i7','eve','signed-in user calls the internal my_confirmed_email', null, $q$select public.my_confirmed_email()$q$),
 ('i8','anna','owner leaves her own company', null, $q$select 1 where public.leave_company('11111111-1111-4111-8111-111111111111')$q$),
 ('d2','ben','member saves a draft in the owner''s name', null, $q$insert into public.email_drafts (company_id, created_by, to_email, subject, body) values ('11111111-1111-4111-8111-111111111111','a0000000-0000-4000-8000-000000000001','x@outsider.example','s','b')$q$),
 ('d3','ben','member of A saves a draft for B', null, $q$insert into public.email_drafts (company_id, to_email, subject, body) values ('22222222-2222-4222-8222-222222222222','x@outsider.example','s','b')$q$),
 ('d4','anna','owner reads a colleague''s draft', 'draft', $q$select * from public.email_drafts$q$),
 ('d5','anna','owner sends a colleague''s draft', 'draft', $q$select 1 where public.send_email_draft('d0000000-0000-4000-8000-000000000001')$q$),
 ('d6','eve','outsider sends that draft', 'draft', $q$select 1 where public.send_email_draft('d0000000-0000-4000-8000-000000000001')$q$),
 ('l2','visitor','visitor takes an assistant slot', null, $q$select public.take_assistant_slot()$q$),
 ('l3','ben','member reads or resets the usage counter', null, $q$delete from public.assistant_usage$q$),
 -- normal use
 ('f1','ben','member reads own invoices', null, $q$select * from public.invoices$q$),
 ('f2','ben','member reads own documents', null, $q$select * from public.documents$q$),
 ('f3','ben','member adds an invoice and a document', null, $q$with a as (insert into public.invoices (company_id, customer, amount) values ('11111111-1111-4111-8111-111111111111','New client',10) returning 1), b as (insert into public.documents (company_id, title, body) values ('11111111-1111-4111-8111-111111111111','t','b') returning 1) select * from a union all select * from b$q$),
 ('f4','anna','owner invites a teammate, then sees the invitation', null, $q$do $x$ declare n int; begin perform public.add_teammate('11111111-1111-4111-8111-111111111111','mia@quillby.example'); select count(*) into n from public.company_invites; raise exception 'no error; open invitations the owner sees: %', n; end $x$$q$),
 ('f5','anna','owner removes a teammate', null, $q$delete from public.company_members where user_id='a0000000-0000-4000-8000-000000000002'$q$),
 ('f6','eve','new user creates a company', null, $q$select public.create_company('Eve Ltd', true)$q$),
 ('f7','ben','member sees team list', null, $q$select * from public.company_members$q$),
 ('f8','ben','member marks invoices as paid', null, $q$update public.invoices set status='paid' where company_id='11111111-1111-4111-8111-111111111111'$q$),
 ('f9','ben','member edits document text', null, $q$update public.documents set title='New title', body='New text' where company_id='11111111-1111-4111-8111-111111111111'$q$),
 ('f10','anna','owner renames the company', null, $q$update public.companies set name='Fernhill Studio Ltd' where id='11111111-1111-4111-8111-111111111111'$q$),
 ('f11','anna','owner deletes the company when no files are stored', null, $q$delete from public.companies where id='11111111-1111-4111-8111-111111111111'$q$),
 ('f12','eve','a user creates 10 companies', null, $q$select public.create_company('Shop ' || g, false) from generate_series(1,10) g$q$),
 ('f13','mia','invited person sees the invitation, accepts, reads company A', 'invite', $q$do $x$ declare n int; m int; begin select count(*) into n from public.my_invitations(); perform public.accept_invitation('11111111-1111-4111-8111-111111111111'); select count(*) into m from public.invoices where company_id = '11111111-1111-4111-8111-111111111111'; raise exception 'no error; invitations seen: %, invoices of A readable after accepting: %', n, m; end $x$$q$),
 ('f14','mia','invited person declines', 'invite', $q$do $x$ declare n int; begin perform public.decline_invitation('11111111-1111-4111-8111-111111111111'); select count(*) into n from public.my_invitations(); raise exception 'no error; invitations left: %', n; end $x$$q$),
 ('f15','ben','member leaves the company', null, $q$select 1 where public.leave_company('11111111-1111-4111-8111-111111111111')$q$),
 ('f16','ben','member saves a draft, sends it, tries to send it again', null, $q$do $x$ declare d uuid; a boolean; b boolean; n int; begin insert into public.email_drafts (company_id, to_email, subject, body) values ('11111111-1111-4111-8111-111111111111','client@tidebrook.example','s','b') returning id into d; a := public.send_email_draft(d); b := public.send_email_draft(d); select count(*) into n from public.sent_emails; raise exception 'no error; first send %, second send %, sent emails %', a, b, n; end $x$$q$),
 ('f17','ben','25 assistant questions in one minute: how many are let through', null, $q$select 1 from generate_series(1,25) g where public.take_assistant_slot()$q$),
 ('fs1','ben','member sees own company file', 'files', $q$select * from storage.objects where bucket_id='contracts' and name like '11111111%'$q$),
 ('fs2','ben','member uploads into own folder', 'files', $q$insert into storage.objects (bucket_id, name) values ('contracts','11111111-1111-4111-8111-111111111111/new.txt')$q$)
)
select c.id, c.who, c.title,
  review.try(
    case c.who when 'visitor' then null when 'anna' then u.anna when 'ben' then u.ben when 'mia' then u.mia else u.eve end,
    c.q,
    (select sql from review.fixes) || case c.extra
      when 'files' then E'\n' || x.files
      when 'invite' then E'\n' || x.invite
      when 'invite+unconfirmed' then E'\n' || x.invite || E';\nupdate auth.users set email_confirmed_at = null where id = ''b0000000-0000-4000-8000-000000000001'''
      when 'draft' then E'\n' || x.draft
      else '' end) as outcome
from c, u, x;
