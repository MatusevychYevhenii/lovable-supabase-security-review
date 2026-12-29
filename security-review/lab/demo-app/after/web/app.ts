// PlanPebble web client, fixed: only the public key is in the browser.
const URL_ = import.meta.env.VITE_SUPABASE_URL;
const ANON = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const get = (path: string, token = ANON) =>
  fetch(`${URL_}/rest/v1/${path}`, { headers: { apikey: ANON, Authorization: `Bearer ${token}` } }).then(r => r.json());
export const myStats = (token: string) => get("invoice_totals", token);
export const myInvoices = (token: string) => get("invoices?select=customer,amount,status", token);
(window as any).planpebble = { myStats, myInvoices };
