-- Guest sessions: the database-level check for fixes/0004_guest_access.sql.
-- Every case adds two invented guests, runs one statement and rolls everything back. It runs twice:
-- "before" on the project as it is, "after" with the fix applied inside the case and rolled back with it.
-- So the fix is tested on the real project before it is applied to it.
-- Needs db-check.sql (the review schema and review.try) and the migration text stored once:
--   create table review.guest_fix (sql text not null);  insert into review.guest_fix values ($fix$ ...file text... $fix$);
-- A = Fernhill Studio (anna owner, ben member), B = Quillby Dental (mia owner), eve = registered outsider.
-- gina = a guest with her own sample workspace G, gus = a guest with no workspace yet.

with u as (select 'a0000000-0000-4000-8000-000000000001'::uuid anna, 'a0000000-0000-4000-8000-000000000002'::uuid ben, 'b0000000-0000-4000-8000-000000000001'::uuid mia, 'e0000000-0000-4000-8000-000000000001'::uuid eve, 'c0000000-0000-4000-8000-000000000001'::uuid gina, 'c0000000-0000-4000-8000-000000000002'::uuid gus),
x as (select
  -- the two guests, and gina's workspace as create_company would have made it
  $s$insert into auth.users (id, aud, role, is_anonymous, created_at, updated_at) values ('c0000000-0000-4000-8000-000000000001','authenticated','authenticated',true,now(),now()), ('c0000000-0000-4000-8000-000000000002','authenticated','authenticated',true,now(),now());
insert into public.companies (id, name, created_by) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','Sample workspace','c0000000-0000-4000-8000-000000000001');
insert into public.company_members (company_id, user_id, email, role) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','c0000000-0000-4000-8000-000000000001','','owner');
insert into public.documents (company_id, title, body, created_by) select 'cccccccc-cccc-4ccc-8ccc-cccccccccccc','Sample ' || g,'Invented sample.','c0000000-0000-4000-8000-000000000001' from generate_series(1,3) g;
insert into public.invoices (company_id, customer, amount, status) select 'cccccccc-cccc-4ccc-8ccc-cccccccccccc','Sample ' || g, 100, 'open' from generate_series(1,4) g$s$ as guests,
  $s$insert into storage.objects (bucket_id, name) values ('contracts','11111111-1111-4111-8111-111111111111/tidebrook-contract.txt'), ('contracts','22222222-2222-4222-8222-222222222222/lease-contract.txt')$s$ as files,
  $s$insert into public.company_invites (company_id, email, invited_by) values ('11111111-1111-4111-8111-111111111111','mia@quillby.example','a0000000-0000-4000-8000-000000000001')$s$ as invite,
  $s$insert into public.email_drafts (id, company_id, created_by, to_email, subject, body) values ('d0000000-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111','a0000000-0000-4000-8000-000000000002','client@tidebrook.example','s','b')$s$ as draft,
  -- company A with 12 more documents
  $s$insert into public.documents (company_id, title, body, created_by) select '11111111-1111-4111-8111-111111111111','d' || g,'b','a0000000-0000-4000-8000-000000000001' from generate_series(1,12) g$s$ as manydocs,
  -- assistant usage in the last day, cleared first. u20: gina 20. u15: gina 15. pool: gus 200. mix: mia 799 and gus 199. full: mia 1000. ben200: ben 200.
  $s$delete from public.assistant_usage$s$ as u0,
  $s$insert into public.assistant_usage (user_id, minute, used) values $s$ as ins,
  -- 50 other guests created today / 49 today / 50 two days ago
  $s$insert into auth.users (id, aud, role, is_anonymous, created_at, updated_at) select gen_random_uuid(),'authenticated','authenticated',true,now(),now() from generate_series(1,48) g$s$ as crowd50,
  $s$insert into auth.users (id, aud, role, is_anonymous, created_at, updated_at) select gen_random_uuid(),'authenticated','authenticated',true,now(),now() from generate_series(1,47) g$s$ as crowd49,
  $s$insert into auth.users (id, aud, role, is_anonymous, created_at, updated_at) select gen_random_uuid(),'authenticated','authenticated',true,now() - interval '2 days',now() from generate_series(1,50) g$s$ as crowdold,
  $s$insert into auth.users (id, aud, role, is_anonymous, created_at, updated_at) values (gen_random_uuid(),'authenticated','authenticated',true,now(),now())$s$ as oneguest,
  $s$insert into auth.users (id, aud, role, is_anonymous, email, created_at, updated_at) values (gen_random_uuid(),'authenticated','authenticated',false,'new-person@outsider.example',now(),now())$s$ as oneperson),
c(id, who, title, extra, q) as (values
 -- a guest tries what the outsider tried
 ('ga1','gus','guest reads all invoices', null, $q$select * from public.invoices$q$),
 ('ga2','gus','guest reads all documents', null, $q$select * from public.documents$q$),
 ('ga3','gus','guest reads companies', null, $q$select * from public.companies$q$),
 ('ga4','gus','guest reads memberships', null, $q$select * from public.company_members$q$),
 ('ga5','gus','guest reads sent emails', null, $q$select * from public.sent_emails$q$),
 ('ga6','gus','guest reads open invitations', 'invite', $q$select * from public.company_invites$q$),
 ('ga7','gus','guest reads email drafts', 'draft', $q$select * from public.email_drafts$q$),
 ('ga8','gus','guest adds herself as owner of B', null, $q$insert into public.company_members (company_id, user_id, email, role) values ('22222222-2222-4222-8222-222222222222','c0000000-0000-4000-8000-000000000002','','owner')$q$),
 ('ga9','gus','guest inserts a company row directly', null, $q$insert into public.companies (name, created_by) values ('Rogue','c0000000-0000-4000-8000-000000000002')$q$),
 ('ga10','gus','guest adds a document to B', null, $q$insert into public.documents (company_id, title, body, created_by) values ('22222222-2222-4222-8222-222222222222','x','x','c0000000-0000-4000-8000-000000000002')$q$),
 ('ga11','gus','guest adds an invoice to B', null, $q$insert into public.invoices (company_id, customer, amount) values ('22222222-2222-4222-8222-222222222222','Fake',1)$q$),
 ('ga12','gus','guest calls add_teammate on B', null, $q$select public.add_teammate('22222222-2222-4222-8222-222222222222','someone@outsider.example')$q$),
 ('ga13','gus','guest renames or deletes B', null, $q$with a as (update public.companies set name='x' where id='22222222-2222-4222-8222-222222222222' returning 1), b as (delete from public.companies where id='22222222-2222-4222-8222-222222222222' returning 1) select * from a union all select * from b$q$),
 ('ga14','gus','guest lists contract files', 'files', $q$select * from storage.objects where bucket_id='contracts'$q$),
 ('ga15','gus','guest uploads into B folder', 'files', $q$insert into storage.objects (bucket_id, name) values ('contracts','22222222-2222-4222-8222-222222222222/planted.txt')$q$),
 ('ga16','gus','guest accepts an invitation meant for someone else', 'invite', $q$select public.accept_invitation('11111111-1111-4111-8111-111111111111')$q$),
 ('ga17','gus','guest sends someone else''s draft', 'draft', $q$select 1 where public.send_email_draft('d0000000-0000-4000-8000-000000000001')$q$),
 ('ga18','gus','guest reads or resets the usage counter', null, $q$delete from public.assistant_usage$q$),
 ('ga19','gina','guest with a workspace reads invoices of A and B', null, $q$select * from public.invoices where company_id in ('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222')$q$),
 ('ga20','gina','guest moves her invoices into B', null, $q$update public.invoices set company_id='22222222-2222-4222-8222-222222222222' where company_id='cccccccc-cccc-4ccc-8ccc-cccccccccccc'$q$),
 ('ga21','gina','guest saves a draft for B', null, $q$insert into public.email_drafts (company_id, to_email, subject, body) values ('22222222-2222-4222-8222-222222222222','x@outsider.example','s','b')$q$),
 ('ga23','gus','guest adds a document to A when A already holds 12 (does the answer reveal that)', 'manydocs', $q$insert into public.documents (company_id, title, body, created_by) values ('11111111-1111-4111-8111-111111111111','x','x','c0000000-0000-4000-8000-000000000002')$q$),
 ('ga22','gina','guest makes herself a registered person in the accounts table', null, $q$update auth.users set is_anonymous = false where id = 'c0000000-0000-4000-8000-000000000001'$q$),
 -- what only a guest is limited in
 ('gl1','gina','guest creates a second workspace', null, $q$select public.create_company('Second', true)$q$),
 ('gl2','gina','guest invites a teammate', null, $q$select public.add_teammate('cccccccc-cccc-4ccc-8ccc-cccccccccccc','someone@outsider.example')$q$),
 ('gl3','gina','guest uploads a contract file into her own folder', null, $q$insert into storage.objects (bucket_id, name) values ('contracts','cccccccc-cccc-4ccc-8ccc-cccccccccccc/file.txt')$q$),
 ('gl4','gina','guest adds 8 documents to the 3 samples (limit 10)', null, $q$insert into public.documents (company_id, title, body) select 'cccccccc-cccc-4ccc-8ccc-cccccccccccc','t' || g,'b' from generate_series(1,8) g$q$),
 ('gl5','gina','guest adds 27 invoices to the 4 samples (limit 30)', null, $q$insert into public.invoices (company_id, customer, amount) select 'cccccccc-cccc-4ccc-8ccc-cccccccccccc','c' || g, 1 from generate_series(1,27) g$q$),
 ('gl6','gina','guest saves 11 email drafts (limit 10)', null, $q$insert into public.email_drafts (company_id, to_email, subject, body) select 'cccccccc-cccc-4ccc-8ccc-cccccccccccc','x@outsider.example','s' || g,'b' from generate_series(1,11) g$q$),
 ('gl7','gina','guest drafts and sends 11 emails in a row (limit 10 sent)', null, $q$do $x$ declare d uuid; n int; begin for i in 1..11 loop insert into public.email_drafts (company_id, to_email, subject, body) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','x@outsider.example','s','b') returning id into d; perform public.send_email_draft(d); end loop; select count(*) into n from public.sent_emails where company_id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'; raise exception 'no error; sent emails in the guest workspace: %', n; end $x$$q$),
 ('gl8','gina','guest saves a document of 15,000 two-byte letters (limit 20,000 bytes)', null, $q$insert into public.documents (company_id, title, body) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','long', repeat('ї', 15000))$q$),
 ('gl9','gina','guest grows a sample document to 15,000 two-byte letters', null, $q$update public.documents set body = repeat('ї', 15000) where company_id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'$q$),
 ('gl10','gina','guest saves an email draft of 6,000 two-byte letters (limit 10,000 bytes)', null, $q$insert into public.email_drafts (company_id, to_email, subject, body) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','x@outsider.example','s', repeat('ї', 6000))$q$),
 -- the assistant
 ('al1','gina','guest already asked 20 times today, asks once more', 'u20', $q$select 1 where public.take_assistant_slot()$q$),
 ('al2','gina','guest already asked 15 times today, asks 10 more: how many are let through', 'u15', $q$select 1 from generate_series(1,10) g where public.take_assistant_slot()$q$),
 ('al3','gina','other guests asked 200 times today, this guest asks', 'pool', $q$select 1 where public.take_assistant_slot()$q$),
 ('al4','ben','other guests asked 200 times today, a registered member asks', 'pool', $q$select 1 where public.take_assistant_slot()$q$),
 ('al5','gina','registered people at 799 and guests at 199 today, guest asks 5 times: how many are let through', 'mix', $q$select 1 from generate_series(1,5) g where public.take_assistant_slot()$q$),
 ('al6','gina','the project is at 1,000 today, guest asks', 'full', $q$select 1 where public.take_assistant_slot()$q$),
 ('al7','ben','registered member asks 25 times in one minute: how many are let through', 'u0', $q$select 1 from generate_series(1,25) g where public.take_assistant_slot()$q$),
 ('al8','ben','registered member already asked 200 times today, asks once more', 'ben200', $q$select 1 where public.take_assistant_slot()$q$),
 -- how many guests a day (the account is added the way the sign-in service adds it)
 ('gc1',null,'50 guests joined in the last 24 hours, one more signs in', 'crowd50+guest', $q$select 1$q$),
 ('gc2',null,'49 guests joined in the last 24 hours, one more signs in', 'crowd49+guest', $q$select 1$q$),
 ('gc3',null,'50 guests joined two days ago, one more signs in', 'crowdold+guest', $q$select 1$q$),
 ('gc4',null,'50 guests joined in the last 24 hours, a person registers with an email', 'crowd50+person', $q$select 1$q$),
 -- who is a guest
 ('ig1',null,'visitor asks is_guest', null, $q$select public.is_guest()$q$),
 ('ig2','ben','registered member asks is_guest', null, $q$do $x$ begin raise exception 'no error; is_guest = %', public.is_guest(); end $x$$q$),
 ('ig3','gina','guest asks is_guest', null, $q$do $x$ begin raise exception 'no error; is_guest = %', public.is_guest(); end $x$$q$),
 ('ig4','gina','guest calls the limit functions directly', null, $q$select public.limit_new_guests()$q$),
 -- normal use: a guest
 ('gf1','gus','guest creates the first workspace with samples and reads it', null, $q$do $x$ declare c uuid; d int; i int; begin c := public.create_company('Sample workspace', true); select count(*) into d from public.documents where company_id = c; select count(*) into i from public.invoices where company_id = c; raise exception 'no error; documents %, invoices %', d, i; end $x$$q$),
 ('gf2','gina','guest reads her own documents and invoices', null, $q$select 1 from public.documents union all select 1 from public.invoices$q$),
 ('gf3','gina','guest adds 7 documents to the 3 samples', null, $q$insert into public.documents (company_id, title, body) select 'cccccccc-cccc-4ccc-8ccc-cccccccccccc','t' || g,'b' from generate_series(1,7) g$q$),
 ('gf4','gina','guest adds 26 invoices to the 4 samples', null, $q$insert into public.invoices (company_id, customer, amount) select 'cccccccc-cccc-4ccc-8ccc-cccccccccccc','c' || g, 1 from generate_series(1,26) g$q$),
 ('gf5','gina','guest edits a document and marks invoices paid', null, $q$with a as (update public.documents set title='New title', body='New text' where company_id='cccccccc-cccc-4ccc-8ccc-cccccccccccc' returning 1), b as (update public.invoices set status='paid' where company_id='cccccccc-cccc-4ccc-8ccc-cccccccccccc' returning 1) select * from a union all select * from b$q$),
 ('gf6','gina','guest saves a draft, sends it, tries to send it again', null, $q$do $x$ declare d uuid; a boolean; b boolean; n int; begin insert into public.email_drafts (company_id, to_email, subject, body) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','client@tidebrook.example','s','b') returning id into d; a := public.send_email_draft(d); b := public.send_email_draft(d); select count(*) into n from public.sent_emails; raise exception 'no error; first send %, second send %, sent emails %', a, b, n; end $x$$q$),
 ('gf7','gina','guest asks the assistant 25 times in a day: how many are let through', 'u0', $q$select 1 from generate_series(1,25) g where public.take_assistant_slot()$q$),
 ('gf8','gina','guest renames her workspace, then deletes it', null, $q$with a as (update public.companies set name='Mine' where id='cccccccc-cccc-4ccc-8ccc-cccccccccccc' returning 1), b as (delete from public.companies where id='cccccccc-cccc-4ccc-8ccc-cccccccccccc' returning 1) select * from a union all select * from b$q$),
 -- normal use: registered people are not limited by any of this
 ('rf1','eve','registered person creates 10 companies', null, $q$select public.create_company('Shop ' || g, false) from generate_series(1,10) g$q$),
 ('rf2','eve','registered person creates an 11th', null, $q$select public.create_company('Shop ' || g, false) from generate_series(1,11) g$q$),
 ('rf3','anna','owner invites a teammate', null, $q$do $x$ declare n int; begin perform public.add_teammate('11111111-1111-4111-8111-111111111111','mia@quillby.example'); select count(*) into n from public.company_invites; raise exception 'no error; open invitations the owner sees: %', n; end $x$$q$),
 ('rf4','ben','member uploads into own folder', null, $q$insert into storage.objects (bucket_id, name) values ('contracts','11111111-1111-4111-8111-111111111111/new.txt')$q$),
 ('rf5','ben','member adds 40 documents and 40 invoices', null, $q$with a as (insert into public.documents (company_id, title, body) select '11111111-1111-4111-8111-111111111111','t' || g, repeat('ї', 15000) from generate_series(1,40) g returning 1), b as (insert into public.invoices (company_id, customer, amount) select '11111111-1111-4111-8111-111111111111','c' || g, 1 from generate_series(1,40) g returning 1) select * from a union all select * from b$q$),
 ('rf6','ben','member saves a draft, sends it', null, $q$do $x$ declare d uuid; a boolean; begin insert into public.email_drafts (company_id, to_email, subject, body) values ('11111111-1111-4111-8111-111111111111','client@tidebrook.example','s','b') returning id into d; a := public.send_email_draft(d); raise exception 'no error; sent %', a; end $x$$q$)
),
s as (select c.id, c.who, c.title, c.q,
    case c.who when 'anna' then u.anna when 'ben' then u.ben when 'mia' then u.mia when 'eve' then u.eve when 'gina' then u.gina when 'gus' then u.gus else null end as uid,
    x.guests || case c.extra
      when 'files' then E';\n' || x.files
      when 'invite' then E';\n' || x.invite
      when 'draft' then E';\n' || x.draft
      when 'manydocs' then E';\n' || x.manydocs
      when 'u0' then E';\n' || x.u0
      when 'u20' then E';\n' || x.u0 || E';\n' || x.ins || $s$('c0000000-0000-4000-8000-000000000001', date_trunc('minute', now()) - interval '2 hours', 20)$s$
      when 'u15' then E';\n' || x.u0 || E';\n' || x.ins || $s$('c0000000-0000-4000-8000-000000000001', date_trunc('minute', now()) - interval '2 hours', 15)$s$
      when 'pool' then E';\n' || x.u0 || E';\n' || x.ins || $s$('c0000000-0000-4000-8000-000000000002', date_trunc('minute', now()) - interval '2 hours', 200)$s$
      when 'mix' then E';\n' || x.u0 || E';\n' || x.ins || $s$('b0000000-0000-4000-8000-000000000001', date_trunc('minute', now()) - interval '2 hours', 799), ('c0000000-0000-4000-8000-000000000002', date_trunc('minute', now()) - interval '2 hours', 199)$s$
      when 'full' then E';\n' || x.u0 || E';\n' || x.ins || $s$('b0000000-0000-4000-8000-000000000001', date_trunc('minute', now()) - interval '2 hours', 1000)$s$
      when 'ben200' then E';\n' || x.u0 || E';\n' || x.ins || $s$('a0000000-0000-4000-8000-000000000002', date_trunc('minute', now()) - interval '2 hours', 200)$s$
      when 'crowd50+guest' then E';\n' || x.crowd50 || E';\n' || x.oneguest
      when 'crowd49+guest' then E';\n' || x.crowd49 || E';\n' || x.oneguest
      when 'crowdold+guest' then E';\n' || x.crowdold || E';\n' || x.oneguest
      when 'crowd50+person' then E';\n' || x.crowd50 || E';\n' || x.oneperson
      else '' end as setup
  from c, u, x)
select s.id, coalesce(s.who, 'visitor') as who, s.title,
  review.try(s.uid, s.q, s.setup) as before,
  review.try(s.uid, s.q, (select sql from review.guest_fix) || E';\n' || s.setup) as after
from s
order by s.id;
