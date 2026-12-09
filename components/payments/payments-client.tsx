"use client";

import * as React from "react";
import Link from "next/link";
import { CreditCard, Plus } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/input";
import { parseRupees } from "@/lib/domain/money";
import { formatPaise } from "@/lib/formatters/money";

export interface PaymentHistoryRow {
  _id: string;
  paymentReference: string;
  amountPaise: number;
  paymentMethod: string;
  paymentDate: string;
  status: "pending" | "succeeded" | "failed";
  failureReason?: string;
  customerId?: { _id: string; name: string; email: string } | null;
  invoiceId?: { _id: string; invoiceNumber: string; balanceDuePaise: number } | null;
}

interface UnpaidInvoiceOption {
  _id: string;
  invoiceNumber: string;
  balanceDuePaise: number;
  customerSnapshot: { name: string };
}

export function PaymentsClient({
  initialPayments,
  unpaidInvoices,
}: {
  initialPayments: PaymentHistoryRow[];
  unpaidInvoices: UnpaidInvoiceOption[];
}) {
  const [payments, setPayments] = React.useState<PaymentHistoryRow[]>(initialPayments);
  const [openInvoices, setOpenInvoices] =
    React.useState<UnpaidInvoiceOption[]>(unpaidInvoices);
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [modalOpen, setModalOpen] = React.useState(false);

  const [invoiceId, setInvoiceId] = React.useState(unpaidInvoices[0]?._id ?? "");
  const [amountRupees, setAmountRupees] = React.useState(
    unpaidInvoices[0] ? (unpaidInvoices[0].balanceDuePaise / 100).toFixed(2) : "",
  );
  const [method, setMethod] = React.useState<"upi" | "bank_transfer" | "card_simulated" | "cash">("upi");
  const [simStatus, setSimStatus] = React.useState<"succeeded" | "failed" | "pending">("succeeded");
  const [saving, setSaving] = React.useState(false);

  const reload = React.useCallback(async (status = statusFilter) => {
    const qs = new URLSearchParams({ limit: "50" });
    if (status !== "all") qs.set("status", status);
    const [payRes, invRes] = await Promise.all([
      fetch(`/api/payments?${qs.toString()}`),
      fetch(`/api/invoices?limit=50`),
    ]);
    const [payJson, invJson] = await Promise.all([payRes.json(), invRes.json()]);
    if (payJson.ok) setPayments(payJson.data.items);
    if (invJson.ok) {
      const unpaid = (invJson.data.items as Array<UnpaidInvoiceOption & { status: string }>).filter(
        (i) => i.status !== "draft" && i.balanceDuePaise > 0,
      );
      setOpenInvoices(unpaid);
      if (unpaid[0]) {
        setInvoiceId(unpaid[0]._id);
        setAmountRupees((unpaid[0].balanceDuePaise / 100).toFixed(2));
      }
    }
  }, [statusFilter]);

  const handleInvoiceChange = (nextId: string) => {
    setInvoiceId(nextId);
    const found = openInvoices.find((i) => i._id === nextId);
    if (found) setAmountRupees((found.balanceDuePaise / 100).toFixed(2));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const amountPaise = parseRupees(amountRupees);
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceId,
          amountPaise,
          paymentMethod: method,
          status: simStatus,
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
      toast.success(`Payment ${json.data.payment.paymentReference} recorded`);
      setModalOpen(false);
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not record payment");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Payments
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track manual and simulated payments, partial settlements, and failed attempts.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select
            value={statusFilter}
            onChange={(e) => {
              const next = e.target.value;
              setStatusFilter(next);
              reload(next);
            }}
            className="w-36"
            aria-label="Filter payments by status"
          >
            <option value="all">All Statuses</option>
            <option value="succeeded">Succeeded</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
          </Select>
          <Button onClick={() => setModalOpen(true)} disabled={!openInvoices.length}>
            <Plus className="h-4 w-4" />
            Record Payment
          </Button>
        </div>
      </div>

      {payments.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="No payments recorded"
          description="Record a manual or simulated payment against an unpaid invoice."
          action={
            openInvoices.length ? (
              <Button onClick={() => setModalOpen(true)}>
                <Plus className="h-4 w-4" />
                Record Payment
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
                  <th className="px-5 py-3.5">Reference</th>
                  <th className="px-5 py-3.5">Invoice</th>
                  <th className="px-5 py-3.5">Customer</th>
                  <th className="px-5 py-3.5">Method</th>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Amount</th>
                  <th className="px-5 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <tr key={p._id} className="transition hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      {p.paymentReference}
                    </td>
                    <td className="px-5 py-3.5">
                      {p.invoiceId ? (
                        <Link
                          href={`/invoices/${p.invoiceId._id}`}
                          className="font-medium text-indigo-600 hover:underline"
                        >
                          {p.invoiceId.invoiceNumber}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-800">{p.customerId?.name ?? "Customer"}</p>
                      <p className="text-xs text-slate-500">{p.customerId?.email}</p>
                    </td>
                    <td className="px-5 py-3.5 capitalize text-slate-600">
                      {p.paymentMethod.replace("_", " ")}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">{p.paymentDate}</td>
                    <td className="px-5 py-3.5 font-semibold tabular-nums text-slate-900">
                      {formatPaise(p.amountPaise)}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={p.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Record / Simulate Payment"
        description="Simulate a payment outcome or record a manual bank/UPI settlement."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Unpaid Invoice *
            </label>
            <Select
              value={invoiceId}
              onChange={(e) => handleInvoiceChange(e.target.value)}
              required
            >
              {openInvoices.map((inv) => (
                <option key={inv._id} value={inv._id}>
                  {inv.invoiceNumber} — {inv.customerSnapshot.name} (Due{" "}
                  {formatPaise(inv.balanceDuePaise)})
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Amount (INR ₹) *
            </label>
            <Input
              value={amountRupees}
              onChange={(e) => setAmountRupees(e.target.value)}
              required
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Payment Method
              </label>
              <Select
                value={method}
                onChange={(e) =>
                  setMethod(e.target.value as "upi" | "bank_transfer" | "card_simulated" | "cash")
                }
              >
                <option value="upi">UPI</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="card_simulated">Card (Simulated)</option>
                <option value="cash">Cash</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Status
              </label>
              <Select
                value={simStatus}
                onChange={(e) =>
                  setSimStatus(e.target.value as "succeeded" | "failed" | "pending")
                }
              >
                <option value="succeeded">Succeeded</option>
                <option value="pending">Pending</option>
                <option value="failed">Failed</option>
              </Select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Recording..." : "Submit Payment"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

