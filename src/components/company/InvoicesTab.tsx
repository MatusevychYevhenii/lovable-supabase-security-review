import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { InvoiceStatus } from "@/lib/database.types";
import { formatMoney, summarizeInvoices } from "@/lib/invoices";
import { invoicesQuery } from "@/lib/queries";
import { supabase } from "@/lib/supabase";

import { ListState } from "./ListState";

const STATUSES: InvoiceStatus[] = ["open", "paid", "overdue"];
const LABELS: Record<InvoiceStatus, string> = { open: "Open", paid: "Paid", overdue: "Overdue" };
const toStatus = (value: string): InvoiceStatus => STATUSES.find((s) => s === value) ?? "open";

function StatusSelect({
  value,
  onChange,
  label,
  id,
}: {
  value: InvoiceStatus;
  onChange: (status: InvoiceStatus) => void;
  label: string;
  id?: string;
}) {
  return (
    <Select value={value} onValueChange={(v) => onChange(toStatus(v))}>
      <SelectTrigger {...(id ? { id } : {})} aria-label={label} className="w-32">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {STATUSES.map((status) => (
          <SelectItem key={status} value={status}>
            {LABELS[status]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function InvoicesTab({ companyId }: { companyId: string }) {
  const queryClient = useQueryClient();
  const invoices = useQuery(invoicesQuery(companyId));
  const [customer, setCustomer] = useState("");
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState<InvoiceStatus>("open");
  // Refreshes this company's list and the dashboard totals.
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["invoices"] });
  const onError = (error: Error) => toast.error(error.message);

  const add = useMutation({
    mutationFn: async (input: { customer: string; amount: number; status: InvoiceStatus }) => {
      const { error } = await supabase.from("invoices").insert({ company_id: companyId, ...input });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      setCustomer("");
      setAmount("");
      setStatus("open");
      await refresh();
    },
    onError,
  });

  const setInvoiceStatus = useMutation({
    mutationFn: async (input: { id: string; status: InvoiceStatus }) => {
      const { error } = await supabase
        .from("invoices")
        .update({ status: input.status })
        .eq("id", input.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: refresh,
    onError,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("invoices").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: refresh,
    onError,
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const name = customer.trim();
    const value = Number(amount);
    if (name.length === 0 || name.length > 200) {
      toast.error("Enter a customer name of up to 200 characters.");
      return;
    }
    if (amount.trim() === "" || !Number.isFinite(value) || value < 0 || value > 9999999999) {
      toast.error("Enter an amount of 0 or more.");
      return;
    }
    add.mutate({ customer: name, amount: Math.round(value * 100) / 100, status });
  }

  const totals = summarizeInvoices(invoices.data ?? []);

  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-3 gap-3">
        {[
          { label: "Invoices", value: String(totals.count) },
          { label: "Total", value: formatMoney(totals.total) },
          { label: "Overdue", value: formatMoney(totals.overdue) },
        ].map((item) => (
          <div key={item.label} className="rounded-lg border bg-card p-4">
            <dt className="text-xs text-muted-foreground">{item.label}</dt>
            <dd className="mt-1 truncate text-lg font-semibold text-foreground">{item.value}</dd>
          </div>
        ))}
      </dl>

      <form
        onSubmit={handleSubmit}
        className="flex flex-wrap items-end gap-3 rounded-lg border bg-card p-4"
      >
        <div className="min-w-40 flex-1 space-y-1.5">
          <Label htmlFor="inv-customer">Customer</Label>
          <Input
            id="inv-customer"
            value={customer}
            maxLength={200}
            onChange={(e) => setCustomer(e.target.value)}
          />
        </div>
        <div className="w-32 space-y-1.5">
          <Label htmlFor="inv-amount">Amount</Label>
          <Input
            id="inv-amount"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="inv-status">Status</Label>
          <StatusSelect id="inv-status" label="Status" value={status} onChange={setStatus} />
        </div>
        <Button type="submit" disabled={add.isPending}>
          {add.isPending ? "Saving…" : "Add invoice"}
        </Button>
      </form>

      <ListState
        isPending={invoices.isPending}
        error={invoices.error}
        isEmpty={invoices.data?.length === 0}
        emptyText="No invoices yet."
      >
        <div className="overflow-x-auto rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Customer</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.data?.map((invoice) => (
                <TableRow key={invoice.id}>
                  <TableCell className="font-medium">{invoice.customer}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(invoice.amount)}
                  </TableCell>
                  <TableCell>
                    <StatusSelect
                      label={`Status of invoice for ${invoice.customer}`}
                      value={invoice.status}
                      onChange={(next) => setInvoiceStatus.mutate({ id: invoice.id, status: next })}
                    />
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete invoice for ${invoice.customer}`}
                      disabled={remove.isPending}
                      onClick={() => remove.mutate(invoice.id)}
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListState>
    </div>
  );
}
