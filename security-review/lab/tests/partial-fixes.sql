-- Two fixes that look right and are not. Run against the "before" database; everything is rolled back.
\echo '--- A. RLS switched on for invoices only: table is closed, the view still answers'
begin; alter table public.invoices enable row level security; set local role anon;
select count(*) as rows_from_table from public.invoices; select company, total from public.invoice_totals; rollback;
\echo '--- B. A members policy that queries its own table'
begin; create policy "Members view company members" on public.memberships for select to authenticated
  using (org_id in (select org_id from public.memberships where user_id = auth.uid()));
set local role authenticated; set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000002"}';
select count(*) from public.memberships; rollback;
