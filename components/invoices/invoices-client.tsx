"use client";

import * as React from "react";
import Link from "next/link";
import { Download, Eye, FileText, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select, Textarea } from "@/components/ui/input";
import { todayIST } from "@/lib/domain/billing-dates";
import { parseRupees } from "@/lib/domain/money";
import { formatPaise } from "@/lib/formatters/money";

export interface InvoiceRow {
  _id: string;
  invoiceNumber: string;
  customerId: string;
  customerSnapshot: {
    name: string;
    email: string;
    companyName?: string;
  };
  totalPaise: number;
  paidPaise: number;
  balanceDuePaise: number;
  issueDate: string;
  dueDate: string;
  status: "draft" | "pending" | "paid" | "overdue";
}

interface CustomerOption {
  _id: string;
  name: string;
  email: string;
}

interface LineItemDraft {
  description: string;
  quantity: number;
  priceRupees: string;
}

export function InvoicesClient({
  initialInvoices,
  customers,
}: {
  initialInvoices: InvoiceRow[];
  customers: CustomerOption[];
}) {
  const [invoices, setInvoices] = React.useState<InvoiceRow[]>(initialInvoices);
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [q, setQ] = React.useState("");
  const [createOpen, setCreateOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const [customerId, setCustomerId] = React.useState(customers[0]?._id ?? "");
  const [issueDate, setIssueDate] = React.useState(todayIST());
  const [dueDate, setDueDate] = React.useState(todayIST());
  const [discountRupees, setDiscountRupees] = React.useState("0");
  const [taxPercent, setTaxPercent] = React.useState("18");
  const [status, setStatus] = React.useState<"pending" | "draft">("pending");
  const [notes, setNotes] = React.useState("");
  const [items, setItems] = React.useState<LineItemDraft[]>([
    { description: "", quantity: 1, priceRupees: "" },
  ]);

  const reload = React.useCallback(async (nextStatus = statusFilter, search = q) => {
    const qs = new URLSearchParams({ limit: "50" });
    if (nextStatus !== "all") qs.set("status", nextStatus);
    if (search.trim()) qs.set("q", search.trim());
    const res = await fetch(`/api/invoices?${qs.toString()}`);
    const json = await res.json();
    if (json.ok) setInvoices(json.data.items);
  }, [statusFilter, q]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const lineItems = items.map((item) => ({
        description: item.description.trim(),
        quantity: Number(item.quantity),
        unitPricePaise: parseRupees(item.priceRupees),
      }));
      const discountPaise = parseRupees(discountRupees || "0");
      const taxBps = Math.round(Number(taxPercent || "0") * 100);

      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId,
          issueDate,
          dueDate,
          lineItems,
          discountPaise,
          taxBps,
          status,
          notes,
        }),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
      toast.success(`Invoice ${json.data.invoiceNumber} created`);
      setCreateOpen(false);
      setItems([{ description: "", quantity: 1, priceRupees: "" }]);
      setDiscountRupees("0");
      setNotes("");
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create invoice");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Invoices
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Create itemized invoices with server-validated tax, discounts, and PDF exports.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)} disabled={!customers.length}>
          <Plus className="h-4 w-4" />
          Create Invoice
        </Button>
      </div>

      <Card className="p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            reload(statusFilter, q);
          }}
          className="flex flex-wrap items-center gap-3"
        >
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search invoice # or customer..."
              className="pl-9"
            />
          </div>
          <Select
            value={statusFilter}
            onChange={(e) => {
              const next = e.target.value;
              setStatusFilter(next);
              reload(next, q);
            }}
            className="w-36"
            aria-label="Filter invoices by status"
          >
            <option value="all">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="pending">Pending</option>
            <option value="paid">Paid</option>
            <option value="overdue">Overdue</option>
          </Select>
          <Button type="submit" variant="secondary">
            Filter
          </Button>
        </form>
      </Card>

      {invoices.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No invoices found"
          description="Create an invoice for a customer to start tracking balances and payments."
          action={
            customers.length ? (
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                Create Invoice
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Invoice #</th>
                  <th className="px-5 py-3.5">Customer</th>
                  <th className="px-5 py-3.5">Due Date</th>
                  <th className="px-5 py-3.5">Total</th>
                  <th className="px-5 py-3.5">Balance Due</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => (
                  <tr key={inv._id} className="transition hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      <Link href={`/invoices/${inv._id}`} className="hover:text-indigo-600">
                        {inv.invoiceNumber}
                      </Link>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-800">{inv.customerSnapshot.name}</p>
                      <p className="text-xs text-slate-500">{inv.customerSnapshot.email}</p>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">{inv.dueDate}</td>
                    <td className="px-5 py-3.5 font-medium tabular-nums">
                      {formatPaise(inv.totalPaise)}
                    </td>
                    <td className="px-5 py-3.5 font-semibold tabular-nums text-slate-900">
                      {formatPaise(inv.balanceDuePaise)}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={inv.status} />
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-1">
                        <Link
                          href={`/invoices/${inv._id}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          title="View invoice & record payment"
                        >
                          <Eye className="h-4 w-4" />
                        </Link>
                        <a
                          href={`/api/invoices/${inv._id}/pdf?download=true`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
                          title="Download PDF"
                        >
                          <Download className="h-4 w-4" />
                        </a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Create Invoice Modal */}
      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Invoice"
        description="Totals, discounts, and tax are calculated securely on the server in integer paise."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Customer *
              </label>
              <Select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                required
              >
                {customers.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name} ({c.email})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Initial Status
              </label>
              <Select
                value={status}
                onChange={(e) => setStatus(e.target.value as "pending" | "draft")}
              >
                <option value="pending">Pending (Issued)</option>
                <option value="draft">Draft</option>
              </Select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Issue Date *
              </label>
              <Input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Due Date *
              </label>
              <Input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Line Items
              </label>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() =>
                  setItems([...items, { description: "", quantity: 1, priceRupees: "" }])
                }
              >
                <Plus className="h-3.5 w-3.5" />
                Add Line
              </Button>
            </div>

            {items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-12 items-center gap-2">
                <Input
                  className="col-span-6"
                  placeholder="Item description"
                  value={item.description}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx].description = e.target.value;
                    setItems(next);
                  }}
                  required
                />
                <Input
                  className="col-span-2"
                  type="number"
                  min={1}
                  placeholder="Qty"
                  value={item.quantity}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx].quantity = Number(e.target.value);
                    setItems(next);
                  }}
                  required
                />
                <Input
                  className="col-span-3"
                  placeholder="Price ₹"
                  value={item.priceRupees}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx].priceRupees = e.target.value;
                    setItems(next);
                  }}
                  required
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="col-span-1 text-rose-600"
                  disabled={items.length === 1}
                  onClick={() => setItems(items.filter((_, i) => i !== idx))}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Discount (INR ₹)
              </label>
              <Input
                value={discountRupees}
                onChange={(e) => setDiscountRupees(e.target.value)}
                placeholder="0"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Tax (%)
              </label>
              <Input
                type="number"
                step="0.01"
                min={0}
                max={100}
                value={taxPercent}
                onChange={(e) => setTaxPercent(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Notes
            </label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Payment terms or thank-you note..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Creating..." : "Create Invoice"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

