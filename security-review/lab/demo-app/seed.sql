-- Synthetic data only. Every name, address and amount is invented.
insert into auth.users (id,email,encrypted_password) values
 ('a0000000-0000-4000-8000-000000000001','anna@fernhill.example', crypt('demo-anna', gen_salt('bf',4))),
 ('a0000000-0000-4000-8000-000000000002','ben@fernhill.example',  crypt('demo-ben',  gen_salt('bf',4))),
 ('b0000000-0000-4000-8000-000000000001','mia@quillby.example',    crypt('demo-mia',  gen_salt('bf',4))),
 ('e0000000-0000-4000-8000-000000000001','eve@outsider.example',  crypt('demo-eve',  gen_salt('bf',4)));
insert into public.orgs (id,name) values
 ('11111111-1111-4111-8111-111111111111','Fernhill Studio'),
 ('22222222-2222-4222-8222-222222222222','Quillby Dental');
insert into public.memberships values
 ('11111111-1111-4111-8111-111111111111','a0000000-0000-4000-8000-000000000001','owner'),
 ('11111111-1111-4111-8111-111111111111','a0000000-0000-4000-8000-000000000002','member'),
 ('22222222-2222-4222-8222-222222222222','b0000000-0000-4000-8000-000000000001','owner');
insert into public.documents (org_id,title,body) values
 ('11111111-1111-4111-8111-111111111111','Brand guide','Fernhill Studio uses green and cream. Logo files are in the shared folder.'),
 ('11111111-1111-4111-8111-111111111111','Rate card','Design day: 480. Workshop: 900.'),
 ('22222222-2222-4222-8222-222222222222','Lease terms','Quillby Dental lease ends in March. Landlord accepts 8 percent less if signed early.'),
 ('22222222-2222-4222-8222-222222222222','Hiring plan','Quillby Dental plans to replace the practice manager in spring.');
insert into public.invoices (org_id,customer,amount,status) values
 ('11111111-1111-4111-8111-111111111111','Tidebrook Cafe',1440.00,'open'),
 ('11111111-1111-4111-8111-111111111111','Larch Books',900.00,'overdue'),
 ('11111111-1111-4111-8111-111111111111','Pebble Yoga',480.00,'paid'),
 ('22222222-2222-4222-8222-222222222222','Patient plan 1041',2350.00,'overdue'),
 ('22222222-2222-4222-8222-222222222222','Patient plan 1042',610.00,'open');
insert into storage.objects (bucket_id,name) values
 ('contracts','11111111-1111-4111-8111-111111111111/tidebrook-contract.txt'),
 ('contracts','22222222-2222-4222-8222-222222222222/lease-contract.txt');
insert into emu.files values
 ('contracts','11111111-1111-4111-8111-111111111111/tidebrook-contract.txt','CONTRACT Fernhill Studio / Tidebrook Cafe. Fee 1440.'),
 ('contracts','22222222-2222-4222-8222-222222222222/lease-contract.txt','CONTRACT Quillby Dental lease. Monthly rent 3200.');
