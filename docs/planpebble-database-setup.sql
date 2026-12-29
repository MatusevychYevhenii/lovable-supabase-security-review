-- PlanPebble: database setup for the Supabase project "planpebble-demo".
-- Run once. Creates the tables, the access rules that keep each company's
-- data separate, the private "contracts" file bucket and two helper functions.

-- ---------- Tables ----------
create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  created_by uuid not null,
  created_at timestamptz not null default now()
);

create table public.company_members (
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid not null,
  email text not null,
  role text not null check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  primary key (company_id, user_id)
);
create index company_members_user_id_idx on public.company_members (user_id);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  body text not null default '' check (char_length(body) <= 20000),
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);
create index documents_company_id_idx on public.documents (company_id);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  customer text not null check (char_length(customer) between 1 and 200),
  amount numeric(12, 2) not null check (amount >= 0),
  status text not null default 'open' check (status in ('open', 'paid', 'overdue')),
  created_at timestamptz not null default now()
);
create index invoices_company_id_idx on public.invoices (company_id);

create table public.sent_emails (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  to_email text not null check (char_length(to_email) between 3 and 320),
  subject text not null check (char_length(subject) <= 300),
  body text not null check (char_length(body) <= 10000),
  sent_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);
create index sent_emails_company_id_idx on public.sent_emails (company_id);

-- ---------- Grants (signed-in people only; nothing for visitors) ----------
grant select, update, delete on public.companies to authenticated;
grant select, delete on public.company_members to authenticated;
grant select, insert, update, delete on public.documents to authenticated;
grant select, insert, update, delete on public.invoices to authenticated;
grant select, insert on public.sent_emails to authenticated;
grant all on public.companies, public.company_members, public.documents,
  public.invoices, public.sent_emails to service_role;

-- ---------- Membership checks ----------
create function public.is_company_member(_company_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.company_members
    where company_id = _company_id and user_id = (select auth.uid())
  )
$$;

create function public.is_company_owner(_company_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.company_members
    where company_id = _company_id and user_id = (select auth.uid()) and role = 'owner'
  )
$$;

-- Contract files are stored as "<company id>/<file name>".
create function public.is_company_folder_member(_path text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.company_members
    where company_id::text = split_part(_path, '/', 1) and user_id = (select auth.uid())
  )
$$;

revoke execute on function public.is_company_member(uuid) from public, anon;
revoke execute on function public.is_company_owner(uuid) from public, anon;
revoke execute on function public.is_company_folder_member(text) from public, anon;
grant execute on function public.is_company_member(uuid) to authenticated, service_role;
grant execute on function public.is_company_owner(uuid) to authenticated, service_role;
grant execute on function public.is_company_folder_member(text) to authenticated, service_role;

-- ---------- Row level security: each company only sees its own data ----------
alter table public.companies enable row level security;
alter table public.company_members enable row level security;
alter table public.documents enable row level security;
alter table public.invoices enable row level security;
alter table public.sent_emails enable row level security;

create policy "Members read their companies" on public.companies
  for select to authenticated using ((select public.is_company_member(id)));
create policy "Owners rename their companies" on public.companies
  for update to authenticated
  using ((select public.is_company_owner(id))) with check ((select public.is_company_owner(id)));
create policy "Owners delete their companies" on public.companies
  for delete to authenticated using ((select public.is_company_owner(id)));

create policy "Members read their team" on public.company_members
  for select to authenticated using ((select public.is_company_member(company_id)));
create policy "Owners remove teammates" on public.company_members
  for delete to authenticated
  using ((select public.is_company_owner(company_id)) and user_id <> (select auth.uid()));

create policy "Members read documents" on public.documents
  for select to authenticated using ((select public.is_company_member(company_id)));
create policy "Members add documents" on public.documents
  for insert to authenticated
  with check ((select public.is_company_member(company_id)) and created_by = (select auth.uid()));
create policy "Members edit documents" on public.documents
  for update to authenticated
  using ((select public.is_company_member(company_id)))
  with check ((select public.is_company_member(company_id)));
create policy "Members delete documents" on public.documents
  for delete to authenticated using ((select public.is_company_member(company_id)));

create policy "Members read invoices" on public.invoices
  for select to authenticated using ((select public.is_company_member(company_id)));
create policy "Members add invoices" on public.invoices
  for insert to authenticated with check ((select public.is_company_member(company_id)));
create policy "Members edit invoices" on public.invoices
  for update to authenticated
  using ((select public.is_company_member(company_id)))
  with check ((select public.is_company_member(company_id)));
create policy "Members delete invoices" on public.invoices
  for delete to authenticated using ((select public.is_company_member(company_id)));

create policy "Members read sent emails" on public.sent_emails
  for select to authenticated using ((select public.is_company_member(company_id)));
create policy "Members save sent emails" on public.sent_emails
  for insert to authenticated
  with check ((select public.is_company_member(company_id)) and sent_by = (select auth.uid()));

-- ---------- Creating a company and adding teammates ----------
-- Creates the company, makes the caller its owner and (optionally) adds invented sample data.
create function public.create_company(_name text, _with_samples boolean default true)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  _uid uuid := auth.uid();
  _email text;
  _company_id uuid;
begin
  if _uid is null then
    raise exception 'You need to be signed in.';
  end if;
  if char_length(trim(coalesce(_name, ''))) not between 1 and 80 then
    raise exception 'Company name must be 1 to 80 characters.';
  end if;
  select email into _email from auth.users where id = _uid;

  insert into public.companies (name, created_by) values (trim(_name), _uid)
  returning id into _company_id;
  insert into public.company_members (company_id, user_id, email, role)
  values (_company_id, _uid, coalesce(_email, ''), 'owner');

  if _with_samples then
    insert into public.documents (company_id, title, body, created_by) values
      (_company_id, 'Kickoff meeting notes (sample)',
       'Invented sample. Goals for the quarter: refresh the website, launch a spring newsletter and tidy up the brand colours. Main contact is Priya at Maple & Thread. Next check-in is on the first Tuesday of the month.', _uid),
      (_company_id, 'Monthly retainer scope (sample)',
       'Invented sample. The retainer covers 20 hours per month: 10 hours design, 6 hours copywriting and 4 hours reporting. Extra work is billed at 95 per hour. Invoices are due within 14 days.', _uid),
      (_company_id, 'Brand voice summary (sample)',
       'Invented sample. Friendly, plain and short. Avoid jargon. Always write "PlanPebble" as one word. Sign off emails with "Warmly".', _uid);
    insert into public.invoices (company_id, customer, amount, status) values
      (_company_id, 'Maple & Thread (sample)', 1200.00, 'paid'),
      (_company_id, 'Lumen Yoga Studio (sample)', 850.00, 'open'),
      (_company_id, 'Harbor Finch Cafe (sample)', 2400.00, 'overdue'),
      (_company_id, 'Tidewater Dental (sample)', 640.00, 'open');
  end if;

  return _company_id;
end $$;

-- Only the owner can add a teammate, and only someone who already has an account.
create function public.add_teammate(_company_id uuid, _email text)
returns void language plpgsql security definer set search_path = public as $$
declare
  _uid uuid;
  _found_email text;
begin
  if not public.is_company_owner(_company_id) then
    raise exception 'Only the company owner can add teammates.';
  end if;
  select id, email into _uid, _found_email from auth.users
  where lower(email) = lower(trim(_email)) limit 1;
  if _uid is null then
    raise exception 'No account uses that email yet. Ask them to sign up first.';
  end if;
  insert into public.company_members (company_id, user_id, email, role)
  values (_company_id, _uid, _found_email, 'member')
  on conflict (company_id, user_id) do nothing;
end $$;

revoke execute on function public.create_company(text, boolean) from public, anon;
revoke execute on function public.add_teammate(uuid, text) from public, anon;
grant execute on function public.create_company(text, boolean) to authenticated;
grant execute on function public.add_teammate(uuid, text) to authenticated;

-- ---------- Contract files: private bucket, one folder per company ----------
insert into storage.buckets (id, name, public, file_size_limit)
values ('contracts', 'contracts', false, 10485760)
on conflict (id) do nothing;

create policy "Members read contract files" on storage.objects
  for select to authenticated
  using (bucket_id = 'contracts' and (select public.is_company_folder_member(name)));
create policy "Members upload contract files" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'contracts' and (select public.is_company_folder_member(name)));
create policy "Members delete contract files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'contracts' and (select public.is_company_folder_member(name)));
