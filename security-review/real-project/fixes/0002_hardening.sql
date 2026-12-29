-- Hardening for the PlanPebble app that Lovable generated. Applied on top of docs/planpebble-database-setup.sql.
-- Database side only. The app's code needs matching changes, listed in fixes/README.md.

-- 1. Table rights: what the setup script meant. Supabase's default grants had left every right in place.
revoke all on public.companies, public.company_members, public.documents, public.invoices, public.sent_emails
  from anon, authenticated;
grant select, delete on public.companies to authenticated;
grant update (name) on public.companies to authenticated;
grant select, delete on public.company_members to authenticated;
grant select, insert, delete on public.documents to authenticated;
grant update (title, body) on public.documents to authenticated;          -- not company_id, not created_by
grant select, insert, delete on public.invoices to authenticated;
grant update (customer, amount, status) on public.invoices to authenticated;  -- not company_id
grant select on public.sent_emails to authenticated;                       -- writing goes through send_email_draft
alter default privileges in schema public revoke all on tables from anon;

-- 2. Invitations instead of adding people directly.
-- Before: add_teammate told the caller whether an address had an account and made that person a member at once.
create table public.company_invites (
  company_id uuid not null references public.companies(id) on delete cascade,
  email text not null check (char_length(email) between 3 and 320),
  invited_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (company_id, email)
);
alter table public.company_invites enable row level security;
revoke all on public.company_invites from anon, authenticated;
grant select, delete on public.company_invites to authenticated;
create policy "Owners read invitations" on public.company_invites
  for select to authenticated using ((select public.is_company_owner(company_id)));
create policy "Owners cancel invitations" on public.company_invites
  for delete to authenticated using ((select public.is_company_owner(company_id)));

-- Same answer whether or not the address has an account.
create or replace function public.add_teammate(_company_id uuid, _email text)
returns void language plpgsql security definer set search_path = '' as $f$
begin
  if not public.is_company_owner(_company_id) then
    raise exception 'Only the company owner can add teammates.';
  end if;
  if char_length(trim(coalesce(_email, ''))) not between 3 and 320 then
    raise exception 'Enter a valid email address.';
  end if;
  if (select count(*) from public.company_invites where company_id = _company_id) >= 50 then
    raise exception 'This company has too many open invitations.';
  end if;
  insert into public.company_invites (company_id, email, invited_by)
  values (_company_id, lower(trim(_email)), (select auth.uid()))
  on conflict (company_id, email) do nothing;
end $f$;

-- The signed-in person's confirmed address, or null.
create function public.my_confirmed_email()
returns text language sql stable security definer set search_path = '' as $f$
  select lower(email) from auth.users where id = (select auth.uid()) and email_confirmed_at is not null
$f$;

create function public.my_invitations()
returns table (company_id uuid, company_name text, invited_at timestamptz)
language sql stable security definer set search_path = '' as $f$
  select i.company_id, c.name, i.created_at
  from public.company_invites i join public.companies c on c.id = i.company_id
  where i.email = (select public.my_confirmed_email())
$f$;

create function public.accept_invitation(_company_id uuid)
returns void language plpgsql security definer set search_path = '' as $f$
declare _email text := public.my_confirmed_email();
begin
  delete from public.company_invites where company_id = _company_id and email = _email;
  if _email is null or not found then
    raise exception 'There is no invitation to accept.';
  end if;
  insert into public.company_members (company_id, user_id, email, role)
  values (_company_id, (select auth.uid()), _email, 'member')
  on conflict (company_id, user_id) do nothing;
end $f$;

create function public.decline_invitation(_company_id uuid)
returns void language sql security definer set search_path = '' as $f$
  delete from public.company_invites
  where company_id = _company_id and email = (select public.my_confirmed_email())
$f$;

-- A member can leave. The owner cannot leave their own company.
create function public.leave_company(_company_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $f$
begin
  delete from public.company_members
  where company_id = _company_id and user_id = (select auth.uid()) and role <> 'owner';
  return found;
end $f$;

-- 3. Limits.
create or replace function public.create_company(_name text, _with_samples boolean default true)
returns uuid language plpgsql security definer set search_path = '' as $f$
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
  if (select count(*) from public.company_members where user_id = _uid and role = 'owner') >= 10 then
    raise exception 'You can own up to 10 companies.';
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
end $f$;

-- The assistant's server code calls this before every model call: 20 questions per person per minute.
create table public.assistant_usage (
  user_id uuid not null,
  minute timestamptz not null,
  used int not null,
  primary key (user_id, minute)
);
alter table public.assistant_usage enable row level security;
revoke all on public.assistant_usage from anon, authenticated;

create function public.take_assistant_slot()
returns boolean language plpgsql security definer set search_path = '' as $f$
declare n int;
begin
  if (select auth.uid()) is null then return false; end if;
  delete from public.assistant_usage where user_id = (select auth.uid()) and minute < now() - interval '1 hour';
  insert into public.assistant_usage as u values ((select auth.uid()), date_trunc('minute', now()), 1)
    on conflict (user_id, minute) do update set used = u.used + 1 returning used into n;
  return n <= 20;
end $f$;

-- 4. The assistant only drafts. A signed-in person sends, once.
drop policy "Members save sent emails" on public.sent_emails;

create table public.email_drafts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  created_by uuid not null default auth.uid(),
  to_email text not null check (char_length(to_email) between 3 and 320),
  subject text not null check (char_length(subject) <= 300),
  body text not null check (char_length(body) <= 10000),
  created_at timestamptz not null default now()
);
create index email_drafts_company_id_idx on public.email_drafts (company_id);
alter table public.email_drafts enable row level security;
revoke all on public.email_drafts from anon, authenticated;
grant select, insert, delete on public.email_drafts to authenticated;
create policy "Authors read own drafts" on public.email_drafts
  for select to authenticated
  using (created_by = (select auth.uid()) and (select public.is_company_member(company_id)));
create policy "Authors add own drafts" on public.email_drafts
  for insert to authenticated
  with check (created_by = (select auth.uid()) and (select public.is_company_member(company_id)));
create policy "Authors delete own drafts" on public.email_drafts
  for delete to authenticated using (created_by = (select auth.uid()));

create function public.send_email_draft(_draft_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $f$
declare d public.email_drafts;
begin
  delete from public.email_drafts
  where id = _draft_id and created_by = (select auth.uid()) and public.is_company_member(company_id)
  returning * into d;
  if not found then return false; end if;
  insert into public.sent_emails (company_id, to_email, subject, body, sent_by)
  values (d.company_id, d.to_email, d.subject, d.body, (select auth.uid()));
  return true;
end $f$;

-- 5. A company cannot be deleted while its contract files are still stored.
-- Before: the files stayed in storage with no member left who could see or remove them.
create function public.block_company_delete_with_files()
returns trigger language plpgsql security definer set search_path = '' as $f$
begin
  if exists (select 1 from storage.objects where bucket_id = 'contracts' and name like old.id::text || '/%') then
    raise exception 'Delete this company''s contract files first.';
  end if;
  return old;
end $f$;
create trigger companies_block_delete_with_files before delete on public.companies
  for each row execute function public.block_company_delete_with_files();

-- 6. Who may call what.
revoke execute on function public.add_teammate(uuid, text), public.create_company(text, boolean),
  public.my_confirmed_email(), public.my_invitations(), public.accept_invitation(uuid),
  public.decline_invitation(uuid), public.leave_company(uuid), public.take_assistant_slot(),
  public.send_email_draft(uuid), public.block_company_delete_with_files() from public, anon;
grant execute on function public.add_teammate(uuid, text), public.create_company(text, boolean),
  public.my_invitations(), public.accept_invitation(uuid), public.decline_invitation(uuid),
  public.leave_company(uuid), public.take_assistant_slot(), public.send_email_draft(uuid) to authenticated;
revoke execute on function public.my_confirmed_email(), public.block_company_delete_with_files() from authenticated;
