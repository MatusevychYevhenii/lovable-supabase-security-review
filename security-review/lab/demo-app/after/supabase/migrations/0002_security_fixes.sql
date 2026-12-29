-- Fixes for findings 2-8 of the sample review. Applied on top of 0001_schema.sql.
begin;

-- Helpers live in a schema the API does not expose. SECURITY DEFINER lets policies
-- read memberships without triggering the memberships policies again (no recursion).
create schema private;
grant usage on schema private to authenticated;

create function private.my_org_ids() returns setof uuid
  language sql stable security definer set search_path = '' as
  $$ select org_id from public.memberships where user_id = (select auth.uid()) $$;
create function private.my_owned_org_ids() returns setof uuid
  language sql stable security definer set search_path = '' as
  $$ select org_id from public.memberships where user_id = (select auth.uid()) and role = 'owner' $$;

-- Visitors who are not signed in need no table at all. Grants are a second lock behind RLS.
revoke all on all tables in schema public from anon;
revoke all on all functions in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on functions from anon, public;

-- Finding 2: invoices had no row-level security, and the view skipped it.
alter table public.invoices enable row level security;
create policy "Members read invoices" on public.invoices for select to authenticated
  using (org_id in (select private.my_org_ids()));
create policy "Members add invoices" on public.invoices for insert to authenticated
  with check (org_id in (select private.my_org_ids()));
create policy "Members change invoices" on public.invoices for update to authenticated
  using (org_id in (select private.my_org_ids())) with check (org_id in (select private.my_org_ids()));
create policy "Owners delete invoices" on public.invoices for delete to authenticated
  using (org_id in (select private.my_owned_org_ids()));
alter view public.invoice_totals set (security_invoker = true);

-- Finding 3: users could write their own membership row.
drop policy "Users can create own membership" on public.memberships;
drop policy "Users can update own membership" on public.memberships;
drop policy "Users can create orgs" on public.orgs;
create policy "Owners view company members" on public.memberships for select to authenticated
  using (org_id in (select private.my_owned_org_ids()));
create policy "Owners add members" on public.memberships for insert to authenticated
  with check (org_id in (select private.my_owned_org_ids()));
create policy "Owners change members" on public.memberships for update to authenticated
  using (org_id in (select private.my_owned_org_ids())) with check (org_id in (select private.my_owned_org_ids()));

create function private.create_organization(p_name text) returns uuid
  language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if (select auth.uid()) is null then raise exception 'not signed in' using errcode = '42501'; end if;
  insert into public.orgs (name) values (p_name) returning id into v_id;
  insert into public.memberships (org_id, user_id, role) values (v_id, (select auth.uid()), 'owner');
  return v_id;
end $$;
create function public.create_organization(p_name text) returns uuid
  language sql security invoker set search_path = '' as $$ select private.create_organization(p_name) $$;

-- Finding 4: documents were readable by every signed-in user.
drop policy "Authenticated users can view documents" on public.documents;
create policy "Members read documents" on public.documents for select to authenticated
  using (org_id in (select private.my_org_ids()));

-- Finding 5: contracts bucket was public and listable.
update storage.buckets set public = false where id = 'contracts';
drop policy "Anyone can view contracts" on storage.objects;
drop policy "Authenticated users can upload contracts" on storage.objects;
create policy "Members read contracts" on storage.objects for select to authenticated
  using (bucket_id = 'contracts' and (storage.foldername(name))[1] in (select id::text from private.my_org_ids() as id));
create policy "Members upload contracts" on storage.objects for insert to authenticated
  with check (bucket_id = 'contracts' and (storage.foldername(name))[1] in (select id::text from private.my_org_ids() as id));

-- Finding 7: the assistant may only draft an email. A signed-in person sends it.
create table public.email_drafts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  to_addr text not null, subject text not null, body text not null,
  sent boolean not null default false
);
alter table public.email_drafts enable row level security;
create policy "Authors read own drafts" on public.email_drafts for select to authenticated
  using (created_by = (select auth.uid()) and org_id in (select private.my_org_ids()));
create policy "Authors add own drafts" on public.email_drafts for insert to authenticated
  with check (created_by = (select auth.uid()) and org_id in (select private.my_org_ids()) and not sent);

create function private.send_email_draft(p_draft uuid) returns boolean
  language plpgsql security definer set search_path = '' as $$
declare d public.email_drafts;
begin
  update public.email_drafts set sent = true
    where id = p_draft and not sent and created_by = (select auth.uid())
      and org_id in (select private.my_org_ids())
    returning * into d;
  if not found then return false; end if;
  insert into public.emails_sent (org_id, to_addr, subject, body) values (d.org_id, d.to_addr, d.subject, d.body);
  return true;
end $$;
create function public.send_email_draft(p_draft uuid) returns boolean
  language sql security invoker set search_path = '' as $$ select private.send_email_draft(p_draft) $$;

-- Finding 8: per-user limit for the assistant, safe under parallel requests.
create table private.assistant_usage (
  user_id uuid not null, minute timestamptz not null, used int not null, primary key (user_id, minute)
);
create function private.take_assistant_slot() returns boolean
  language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if (select auth.uid()) is null then return false; end if;
  insert into private.assistant_usage as u values ((select auth.uid()), date_trunc('minute', now()), 1)
    on conflict (user_id, minute) do update set used = u.used + 1 returning used into n;
  return n <= 20;
end $$;
create function public.take_assistant_slot() returns boolean
  language sql security invoker set search_path = '' as $$ select private.take_assistant_slot() $$;

revoke execute on all functions in schema private from public;
grant execute on all functions in schema private to authenticated;
revoke execute on function public.create_organization(text), public.send_email_draft(uuid), public.take_assistant_slot() from public, anon;
grant execute on function public.create_organization(text), public.send_email_draft(uuid), public.take_assistant_slot() to authenticated;

commit;
