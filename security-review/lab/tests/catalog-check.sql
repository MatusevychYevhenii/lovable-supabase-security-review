-- Read-only checks a reviewer can paste into the Supabase SQL editor.
\echo '1. tables in public without row-level security'
select c.relname from pg_class c where c.relnamespace='public'::regnamespace and c.relkind in ('r','p') and not c.relrowsecurity;
\echo '2. policies whose rule is simply "true"'
select tablename, policyname, cmd from pg_policies where 'true' in (qual, with_check);
\echo '3. views that skip row-level security'
select c.relname from pg_class c where c.relnamespace='public'::regnamespace and c.relkind='v'
  and not coalesce(c.reloptions::text ~* 'security_invoker=(true|on|1)', false);
\echo '4. public storage buckets'
select id from storage.buckets where public;
\echo '5. write rules on tables that decide who has access'
select tablename, policyname, cmd, coalesce(with_check, qual) as rule from pg_policies where tablename ~ '(member|role|team|profile)' and cmd in ('INSERT','UPDATE','ALL');
\echo '6. SECURITY DEFINER functions anon can call through the API'
select p.proname from pg_proc p where p.pronamespace='public'::regnamespace and p.prosecdef and has_function_privilege('anon', p.oid, 'execute');
