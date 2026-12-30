-- Guest sessions for the demo. Applied on top of 0003_assistant_daily_limit.sql.
-- A guest is a Supabase anonymous user: one click, no email, their own sample workspace.
-- Supabase gives a guest the same database role as a registered person, so every existing rule applies
-- to them unchanged. This file adds what only a guest needs: tighter limits, because a guest costs nothing to create.
-- The app's "Try the demo" button needs "Allow anonymous sign-ins" switched on in the project's Auth settings.

-- 1. Who is a guest. Read from the account itself, not from the sign-in token, so it is always current.
create function public.is_guest()
returns boolean language sql stable security definer set search_path = '' as $f$
  select coalesce((select u.is_anonymous from auth.users u where u.id = (select auth.uid())), false)
$f$;

-- 2. One workspace per guest (a registered person keeps 10). Same function as before, one limit added.
create or replace function public.create_company(_name text, _with_samples boolean default true)
returns uuid language plpgsql security definer set search_path = '' as $f$
declare
  _uid uuid := auth.uid();
  _guest boolean := public.is_guest();
  _email text;
  _company_id uuid;
begin
  if _uid is null then
    raise exception 'You need to be signed in.';
  end if;
  if char_length(trim(coalesce(_name, ''))) not between 1 and 80 then
    raise exception 'Company name must be 1 to 80 characters.';
  end if;
  -- One person's calls are counted one at a time, so parallel calls cannot slip past the limit.
  perform pg_advisory_xact_lock(hashtextextended(_uid::text, 43));
  if (select count(*) from public.company_members where user_id = _uid and role = 'owner')
     >= (case when _guest then 1 else 10 end) then
    if _guest then
      raise exception 'A guest session has one workspace. Create an account to add more.';
    end if;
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

-- 3. A guest invites nobody. Same function as before, one check added.
create or replace function public.add_teammate(_company_id uuid, _email text)
returns void language plpgsql security definer set search_path = '' as $f$
begin
  if not public.is_company_owner(_company_id) then
    raise exception 'Only the company owner can add teammates.';
  end if;
  if public.is_guest() then
    raise exception 'Guests cannot invite teammates. Create an account first.';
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

-- 4. A guest stores no contract files. A restrictive rule: it narrows the existing upload rule, it grants nothing.
create policy "Guests upload no contract files" on storage.objects
  as restrictive for insert to authenticated
  with check (bucket_id <> 'contracts' or not (select public.is_guest()));

-- 5. How much a guest workspace can hold. The number is the trigger's argument.
--    Documents 10 (3 samples and 7 of their own), invoices 30, email drafts 10, sent emails 10.
--    Text is also measured in bytes for a guest, so a full workspace stays under about half a megabyte.
create function public.enforce_guest_limits()
returns trigger language plpgsql security definer set search_path = '' as $f$
declare
  _cap int := tg_argv[0]::int;
  _n bigint;
begin
  -- Only a guest writing into their own workspace is measured. Anything else is left to the access rules,
  -- so the answer never tells a guest how much another company holds.
  if not public.is_guest() or not public.is_company_member(new.company_id) then
    return new;
  end if;
  if tg_op = 'INSERT' then
    -- One workspace's rows are counted one at a time, so parallel requests cannot slip past the limit.
    perform pg_advisory_xact_lock(hashtextextended(new.company_id::text, 44));
    execute format('select count(*) from public.%I where company_id = $1', tg_table_name)
      into _n using new.company_id;
    if _n >= _cap then
      raise exception 'This guest workspace is full. Create an account to add more.';
    end if;
  end if;
  if tg_table_name = 'documents' then
    if octet_length(new.title) + octet_length(new.body) > 20000 then
      raise exception 'This text is too long for a guest workspace.';
    end if;
  elsif tg_table_name = 'email_drafts' then
    if octet_length(new.subject) + octet_length(new.body) > 10000 then
      raise exception 'This email is too long for a guest workspace.';
    end if;
  end if;
  return new;
end $f$;

create trigger documents_guest_limits before insert or update on public.documents
  for each row execute function public.enforce_guest_limits('10');
create trigger invoices_guest_limits before insert on public.invoices
  for each row execute function public.enforce_guest_limits('30');
create trigger email_drafts_guest_limits before insert on public.email_drafts
  for each row execute function public.enforce_guest_limits('10');
create trigger sent_emails_guest_limits before insert on public.sent_emails
  for each row execute function public.enforce_guest_limits('10');

-- 6. The assistant: a guest gets 20 questions a day, and all guests together 200 of the project's 1,000,
--    so guests cannot use up what registered people have. A registered person keeps 20 a minute and 200 a day.
create or replace function public.take_assistant_slot()
returns boolean language plpgsql security definer set search_path = '' as $f$
declare
  _uid uuid := (select auth.uid());
  _guest boolean;
  _this_minute bigint;
  _my_day bigint;
  _guests_day bigint;
  _all_day bigint;
begin
  if _uid is null then return false; end if;
  _guest := public.is_guest();
  -- One person's requests are counted one at a time, and so are all guests' requests together.
  perform pg_advisory_xact_lock(hashtextextended(_uid::text, 42));
  if _guest then perform pg_advisory_xact_lock(4242); end if;
  delete from public.assistant_usage where minute < now() - interval '1 day';
  select coalesce(sum(u.used) filter (where u.user_id = _uid and u.minute = date_trunc('minute', now())), 0),
         coalesce(sum(u.used) filter (where u.user_id = _uid), 0),
         coalesce(sum(u.used) filter (where g.id is not null), 0),
         coalesce(sum(u.used), 0)
    into _this_minute, _my_day, _guests_day, _all_day
    from public.assistant_usage u
    left join auth.users g on g.id = u.user_id and g.is_anonymous
    where u.minute >= now() - interval '1 day';
  if _this_minute >= 20 or _all_day >= 1000 then return false; end if;
  if _guest then
    if _my_day >= 20 or _guests_day >= 200 then return false; end if;
  elsif _my_day >= 200 then
    return false;
  end if;
  insert into public.assistant_usage as u values (_uid, date_trunc('minute', now()), 1)
    on conflict (user_id, minute) do update set used = u.used + 1;
  return true;
end $f$;

-- 7. How many guests a day. Supabase limits guest sign-ins per address (30 an hour by default);
--    many addresses get past that, so the project also stops at 50 new guests in any 24 hours.
--    This is the only change outside the public schema: a trigger on auth.users that fires for guests only.
create function public.limit_new_guests()
returns trigger language plpgsql security definer set search_path = '' as $f$
begin
  perform pg_advisory_xact_lock(4243);
  if (select count(*) from auth.users where is_anonymous and created_at > now() - interval '1 day') >= 50 then
    raise exception 'Too many guest sessions today.';
  end if;
  return new;
end $f$;
create trigger limit_new_guests before insert on auth.users
  for each row when (new.is_anonymous) execute function public.limit_new_guests();

-- 8. Who may call what.
revoke execute on function public.is_guest(), public.enforce_guest_limits(), public.limit_new_guests()
  from public, anon, authenticated;
grant execute on function public.is_guest() to authenticated;
revoke execute on function public.create_company(text, boolean), public.add_teammate(uuid, text),
  public.take_assistant_slot() from public, anon;
