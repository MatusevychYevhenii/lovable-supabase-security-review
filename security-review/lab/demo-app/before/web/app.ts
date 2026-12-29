// PlanPebble web client, first version.
const URL_ = import.meta.env.VITE_SUPABASE_URL;
const ANON = import.meta.env.VITE_SUPABASE_ANON_KEY;
// "admin stats need to see every company"
const ADMIN = import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY;
export const get = (path: string, token = ANON) =>
  fetch(`${URL_}/rest/v1/${path}`, { headers: { apikey: token, Authorization: `Bearer ${token}` } }).then(r => r.json());
export const adminStats = () => get("invoice_totals", ADMIN);
export const myInvoices = (token: string) => get("invoices?select=customer,amount,status", token);
(window as any).planpebble = { adminStats, myInvoices };
