-- PlanPebble: fictional client portal, first version as an AI builder might leave it.
create table public.orgs (
  id uuid primary key default gen_random_uuid(),
  name text not null
);
create table public.memberships (
  org_id uuid references public.orgs(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','member')),
  primary key (org_id, user_id)
);
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  title text not null,
  body text not null
);
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  customer text not null,
  amount numeric(10,2) not null,
  status text not null default 'open'
);
create table public.emails_sent (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  to_addr text not null, subject text not null, body text not null,
  sent_at timestamptz not null default now()
);

alter table public.orgs enable row level security;
alter table public.memberships enable row level security;
alter table public.documents enable row level security;
alter table public.emails_sent enable row level security;

create policy "Members can view their orgs" on public.orgs for select to authenticated
  using (exists (select 1 from public.memberships m where m.org_id = id and m.user_id = auth.uid()));
create policy "Users can create orgs" on public.orgs for insert to authenticated with check (true);

create policy "Users can view own memberships" on public.memberships for select to authenticated using (user_id = auth.uid());
create policy "Users can create own membership" on public.memberships for insert to authenticated with check (user_id = auth.uid());
create policy "Users can update own membership" on public.memberships for update to authenticated using (user_id = auth.uid());

create policy "Authenticated users can view documents" on public.documents for select to authenticated using (true);
create policy "Members can add documents" on public.documents for insert to authenticated
  with check (exists (select 1 from public.memberships m where m.org_id = documents.org_id and m.user_id = auth.uid()));

create policy "Members can view sent emails" on public.emails_sent for select to authenticated
  using (exists (select 1 from public.memberships m where m.org_id = emails_sent.org_id and m.user_id = auth.uid()));

create view public.invoice_totals as
  select o.id as org_id, o.name as company, count(*) as invoices, sum(i.amount) as total,
         sum(i.amount) filter (where i.status = 'overdue') as overdue
  from public.invoices i join public.orgs o on o.id = i.org_id group by o.id, o.name;

insert into storage.buckets (id, name, public) values ('contracts', 'contracts', true);
create policy "Anyone can view contracts" on storage.objects for select using (bucket_id = 'contracts');
create policy "Authenticated users can upload contracts" on storage.objects for insert to authenticated with check (bucket_id = 'contracts');
