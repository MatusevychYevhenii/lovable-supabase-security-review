-- The assistant's limit, second version. Applied on top of 0002_hardening.sql.
-- 0002 allowed 20 questions a minute per person and nothing else. That still lets one account ask
-- 28,800 questions a day, and each question can send the model the company's documents and invoices.
-- Now: 20 a minute and 200 a day per person, 1,000 a day for the whole project. Refused attempts are not counted.
create index assistant_usage_minute_idx on public.assistant_usage (minute);

create or replace function public.take_assistant_slot()
returns boolean language plpgsql security definer set search_path = '' as $f$
declare
  _uid uuid := (select auth.uid());
  _this_minute bigint;
  _my_day bigint;
  _all_day bigint;
begin
  if _uid is null then return false; end if;
  -- One person's requests are counted one at a time, so parallel requests cannot slip past the limit.
  perform pg_advisory_xact_lock(hashtextextended(_uid::text, 42));
  delete from public.assistant_usage where minute < now() - interval '1 day';
  select coalesce(sum(used) filter (where user_id = _uid and minute = date_trunc('minute', now())), 0),
         coalesce(sum(used) filter (where user_id = _uid), 0),
         coalesce(sum(used), 0)
    into _this_minute, _my_day, _all_day
    from public.assistant_usage
    where minute >= now() - interval '1 day';
  if _this_minute >= 20 or _my_day >= 200 or _all_day >= 1000 then return false; end if;
  insert into public.assistant_usage as u values (_uid, date_trunc('minute', now()), 1)
    on conflict (user_id, minute) do update set used = u.used + 1;
  return true;
end $f$;
