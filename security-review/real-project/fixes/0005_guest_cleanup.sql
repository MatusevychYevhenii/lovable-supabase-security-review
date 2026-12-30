-- Removes guests older than 7 days, with their workspaces, once a day. Applied on top of 0004_guest_access.sql.
-- Applied to the project on 30 December 2026, after the owner's yes: it deletes for good.
-- Without it guest accounts stay forever; 0004 still caps how fast they can be added (50 in 24 hours).
--
-- Tested on the real project before it was applied, in one block that was rolled back: an 8-day-old guest
-- went with its workspace, documents, invoices and emails; a 6-day-old guest and a guest of that day stayed
-- with everything; the five registered accounts and all other rows were unchanged.
-- The schedule is set (the job is listed in cron.job). Its first nightly run had not happened when this was written.

-- Deletes the workspaces first (documents, invoices and emails go with them), then the guest accounts.
-- A guest cannot store contract files, so the "delete the files first" rule never stops this.
-- Only accounts marked as guests (anonymous) are touched; a registered person is never selected.
create function public.remove_old_guests()
returns int language plpgsql security definer set search_path = '' as $f$
declare _n int;
begin
  delete from public.companies c
  using public.company_members m, auth.users u
  where m.company_id = c.id and m.role = 'owner' and u.id = m.user_id
    and u.is_anonymous and u.created_at < now() - interval '7 days';
  delete from auth.users where is_anonymous and created_at < now() - interval '7 days';
  get diagnostics _n = row_count;
  -- Assistant usage counters older than a day count for nothing; a removed guest's last-day counter stays
  -- until then, so the daily limit still counts what was really asked.
  delete from public.assistant_usage where minute < now() - interval '1 day';
  return _n;
end $f$;
revoke execute on function public.remove_old_guests() from public, anon, authenticated;

-- Every night at 03:17 UTC.
create extension if not exists pg_cron;
select cron.schedule('remove-old-guests', '17 3 * * *', $$select public.remove_old_guests()$$);
