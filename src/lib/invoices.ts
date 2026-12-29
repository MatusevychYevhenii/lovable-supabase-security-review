import type { InvoiceStatus } from "./database.types";

export type InvoiceTotals = { count: number; total: number; overdue: number };

type InvoiceLike = { amount: number | string; status: InvoiceStatus };

/** Totals shown on the dashboard: number of invoices, total amount and overdue amount. */
export function summarizeInvoices(invoices: readonly InvoiceLike[]): InvoiceTotals {
  let totalCents = 0;
  let overdueCents = 0;
  for (const invoice of invoices) {
    const cents = Math.round(Number(invoice.amount) * 100);
    if (!Number.isFinite(cents)) continue;
    totalCents += cents;
    if (invoice.status === "overdue") overdueCents += cents;
  }
  return { count: invoices.length, total: totalCents / 100, overdue: overdueCents / 100 };
}

/** Groups invoices by company so each company gets only its own totals. */
export function summarizeByCompany(
  invoices: readonly (InvoiceLike & { company_id: string })[],
): Map<string, InvoiceTotals> {
  const groups = new Map<string, (InvoiceLike & { company_id: string })[]>();
  for (const invoice of invoices) {
    const list = groups.get(invoice.company_id) ?? [];
    list.push(invoice);
    groups.set(invoice.company_id, list);
  }
  const result = new Map<string, InvoiceTotals>();
  for (const [companyId, list] of groups) result.set(companyId, summarizeInvoices(list));
  return result;
}

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function formatMoney(amount: number | string): string {
  return money.format(Number(amount));
}
