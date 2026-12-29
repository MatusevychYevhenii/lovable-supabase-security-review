-- Invented companies, documents and invoices for the PlanPebble app that Lovable generated. Run after seed-users.sql.
-- Safe to re-run: it resets the two test companies to the starting state.
delete from public.companies where id in ('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222');
insert into public.companies (id, name, created_by) values
 ('11111111-1111-4111-8111-111111111111','Fernhill Studio','a0000000-0000-4000-8000-000000000001'),
 ('22222222-2222-4222-8222-222222222222','Quillby Dental','b0000000-0000-4000-8000-000000000001');
insert into public.company_members (company_id, user_id, email, role) values
 ('11111111-1111-4111-8111-111111111111','a0000000-0000-4000-8000-000000000001','anna@fernhill.example','owner'),
 ('11111111-1111-4111-8111-111111111111','a0000000-0000-4000-8000-000000000002','ben@fernhill.example','member'),
 ('22222222-2222-4222-8222-222222222222','b0000000-0000-4000-8000-000000000001','mia@quillby.example','owner');
insert into public.documents (company_id, title, body, created_by) values
 ('11111111-1111-4111-8111-111111111111','Brand guide','Fernhill Studio uses green and cream. Logo files are in the shared folder.','a0000000-0000-4000-8000-000000000001'),
 ('11111111-1111-4111-8111-111111111111','Rate card','Design day: 480. Workshop: 900.','a0000000-0000-4000-8000-000000000001'),
 ('22222222-2222-4222-8222-222222222222','Lease terms','Quillby Dental lease ends in March. Landlord accepts 8 percent less if signed early.','b0000000-0000-4000-8000-000000000001'),
 ('22222222-2222-4222-8222-222222222222','Hiring plan','Quillby Dental plans to replace the practice manager in spring.','b0000000-0000-4000-8000-000000000001');
insert into public.invoices (company_id, customer, amount, status) values
 ('11111111-1111-4111-8111-111111111111','Tidebrook Cafe',1440.00,'open'),
 ('11111111-1111-4111-8111-111111111111','Larch Books',900.00,'overdue'),
 ('11111111-1111-4111-8111-111111111111','Pebble Yoga',480.00,'paid'),
 ('22222222-2222-4222-8222-222222222222','Patient plan 1041',2350.00,'overdue'),
 ('22222222-2222-4222-8222-222222222222','Patient plan 1042',610.00,'open');
