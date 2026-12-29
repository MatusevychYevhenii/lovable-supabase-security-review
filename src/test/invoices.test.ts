import { describe, expect, it } from "vitest";

import { summarizeByCompany, summarizeInvoices } from "@/lib/invoices";

describe("invoice totals", () => {
  it("counts invoices, sums all amounts and sums only overdue ones", () => {
    const totals = summarizeInvoices([
      { amount: 1200, status: "paid" },
      { amount: 850, status: "open" },
      { amount: 2400, status: "overdue" },
      { amount: "640.10", status: "overdue" },
    ]);
    expect(totals).toEqual({ count: 4, total: 5090.1, overdue: 3040.1 });
  });

  it("returns zeros for a company without invoices", () => {
    expect(summarizeInvoices([])).toEqual({ count: 0, total: 0, overdue: 0 });
  });

  it("keeps each company's totals separate", () => {
    const byCompany = summarizeByCompany([
      { company_id: "a", amount: 100, status: "overdue" },
      { company_id: "b", amount: 40, status: "open" },
      { company_id: "a", amount: 60, status: "paid" },
    ]);
    expect(byCompany.get("a")).toEqual({ count: 2, total: 160, overdue: 100 });
    expect(byCompany.get("b")).toEqual({ count: 1, total: 40, overdue: 0 });
  });
});
