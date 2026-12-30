-- NOT APPLIED. It deletes, so it waits for the owner's own yes.
-- Removes guests older than 7 days, with their workspaces, once a day. Applied on top of 0004_guest_access.sql.
-- Without it guest accounts stay forever; 0004 still caps how fast they can be added (50 in 24 hours).
-- Tested on a local copy of the schema only (an 8-day-old guest goes with its workspace, a 6-day-old one and
-- registered people stay). Not run on the real project, and the schedule itself is untested.

-- Deletes the workspaces first (documents, invoices and emails go with them), then the guest accounts.
-- A guest cannot store contract files, so the "delete the files first" rule never stops this.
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
  return _n;
end $f$;
revoke execute on function public.remove_old_guests() from public, anon, authenticated;

-- Every night at 03:17 UTC.
create extension if not exists pg_cron;
select cron.schedule('remove-old-guests', '17 3 * * *', $$select public.remove_old_guests()$$);
