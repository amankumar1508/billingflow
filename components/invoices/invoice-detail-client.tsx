"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CreditCard, Download, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/input";
import { parseRupees } from "@/lib/domain/money";
import { formatPaise } from "@/lib/formatters/money";

interface InvoiceDetail {
  _id: string;
  invoiceNumber: string;
  customerSnapshot: {
    name: string;
    email: string;
    companyName?: string;
    billingAddress?: string;
  };
  lineItems: Array<{
    description: string;
    quantity: number;
    unitPricePaise: number;
    totalPaise: number;
  }>;
  subtotalPaise: number;
  discountPaise: number;
  taxBps: number;
  taxPaise: number;
  totalPaise: number;
  paidPaise: number;
  balanceDuePaise: number;
  issueDate: string;
  dueDate: string;
  status: "draft" | "pending" | "paid" | "overdue";
  notes?: string;
}

interface PaymentRow {
  _id: string;
  paymentReference: string;
  amountPaise: number;
  paymentMethod: string;
  paymentDate: string;
  status: "pending" | "succeeded" | "failed";
  failureReason?: string;
}

export function InvoiceDetailClient({
  initialInvoice,
  initialPayments,
}: {
  initialInvoice: InvoiceDetail;
  initialPayments: PaymentRow[];
}) {
  const router = useRouter();
  const [invoice, setInvoice] = React.useState(initialInvoice);
  const [payments, setPayments] = React.useState(initialPayments);
  const [payOpen, setPayOpen] = React.useState(false);
  const [amountRupees, setAmountRupees] = React.useState(
    (initialInvoice.balanceDuePaise / 100).toFixed(2),
  );
  const [method, setMethod] = React.useState<"upi" | "bank_transfer" | "card_simulated" | "cash">("upi");
  const [simStatus, setSimStatus] = React.useState<"succeeded" | "failed" | "pending">("succeeded");
  const [saving, setSaving] = React.useState(false);

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const amountPaise = parseRupees(amountRupees);
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceId: invoice._id,
          amountPaise,
          paymentMethod: method,
          status: simStatus,
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);

      toast.success(`Payment ${json.data.payment.paymentReference} recorded (${simStatus})`);
      setPayOpen(false);

      const refreshed = await fetch(`/api/invoices/${invoice._id}`);
      const refJson = await refreshed.json();
      if (refJson.ok) {
        setInvoice(refJson.data.invoice);
        setPayments(refJson.data.payments);
        setAmountRupees((refJson.data.invoice.balanceDuePaise / 100).toFixed(2));
      }
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not record payment");
    } finally {
      setSaving(false);
    }
  };

  const markAsIssued = async () => {
    const res = await fetch(`/api/invoices/${invoice._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "pending" }),
    });
    const json = await res.json();
    if (json.ok) {
      setInvoice(json.data);
      toast.success("Invoice marked as Pending (Issued)");
      router.refresh();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/invoices"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                {invoice.invoiceNumber}
              </h1>
              <StatusBadge status={invoice.status} />
            </div>
            <p className="text-sm text-slate-500">
              Issued {invoice.issueDate} · Due {invoice.dueDate}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href={`/api/invoices/${invoice._id}/pdf`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ExternalLink className="h-4 w-4" />
            Preview PDF
          </a>
          <a
            href={`/api/invoices/${invoice._id}/pdf?download=true`}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            Download PDF
          </a>
          {invoice.status === "draft" && (
            <Button variant="secondary" onClick={markAsIssued}>
              Issue Invoice
            </Button>
          )}
          {invoice.status !== "draft" && invoice.balanceDuePaise > 0 && (
            <Button onClick={() => setPayOpen(true)}>
              <CreditCard className="h-4 w-4" />
              Record Payment
            </Button>
          )}
        </div>
      </div>

      {/* Invoice Sheet */}
      <Card className="p-6">
        <div className="mb-6 flex flex-col justify-between gap-4 border-b border-slate-100 pb-6 sm:flex-row">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Billed To
            </p>
            <p className="mt-1 text-base font-semibold text-slate-900">
              {invoice.customerSnapshot.name}
            </p>
            {invoice.customerSnapshot.companyName ? (
              <p className="text-sm text-slate-600">{invoice.customerSnapshot.companyName}</p>
            ) : null}
            <p className="text-sm text-slate-500">{invoice.customerSnapshot.email}</p>
            {invoice.customerSnapshot.billingAddress ? (
              <p className="text-sm text-slate-500">{invoice.customerSnapshot.billingAddress}</p>
            ) : null}
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Balance Due
            </p>
            <p className="mt-1 text-3xl font-bold text-slate-900 tabular-nums">
              {formatPaise(invoice.balanceDuePaise)}
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2.5 pr-4">Description</th>
                <th className="py-2.5 pr-4 text-right">Qty</th>
                <th className="py-2.5 pr-4 text-right">Unit Price</th>
                <th className="py-2.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoice.lineItems.map((item, idx) => (
                <tr key={idx}>
                  <td className="py-3 pr-4 font-medium text-slate-800">{item.description}</td>
                  <td className="py-3 pr-4 text-right tabular-nums">{item.quantity}</td>
                  <td className="py-3 pr-4 text-right tabular-nums">
                    {formatPaise(item.unitPricePaise)}
                  </td>
                  <td className="py-3 text-right font-medium tabular-nums">
                    {formatPaise(item.totalPaise)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-6 flex justify-end">
          <div className="w-full max-w-xs space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatPaise(invoice.subtotalPaise)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Discount</span>
              <span className="tabular-nums">-{formatPaise(invoice.discountPaise)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Tax ({(invoice.taxBps / 100).toFixed(2)}%)</span>
              <span className="tabular-nums">{formatPaise(invoice.taxPaise)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 font-semibold text-slate-900">
              <span>Total</span>
              <span className="tabular-nums">{formatPaise(invoice.totalPaise)}</span>
            </div>
            <div className="flex justify-between text-emerald-700">
              <span>Paid</span>
              <span className="tabular-nums">{formatPaise(invoice.paidPaise)}</span>
            </div>
          </div>
        </div>
      </Card>

      {/* Payments for this invoice */}
      <Card>
        <CardHeader>
          <CardTitle>Recorded Payments ({payments.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {payments.length === 0 ? (
            <p className="text-sm text-slate-400">No payments recorded for this invoice yet.</p>
          ) : (
            <div className="space-y-2.5">
              {payments.map((p) => (
                <div
                  key={p._id}
                  className="flex items-center justify-between rounded-lg border border-slate-100 p-3"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {p.paymentReference} · <span className="capitalize">{p.paymentMethod.replace("_", " ")}</span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {p.paymentDate}
                      {p.failureReason ? ` · ${p.failureReason}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold tabular-nums">
                      {formatPaise(p.amountPaise)}
                    </span>
                    <StatusBadge status={p.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title={`Record Payment — ${invoice.invoiceNumber}`}
        description={`Outstanding balance: ${formatPaise(invoice.balanceDuePaise)}`}
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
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
                Simulation Outcome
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
            <Button type="button" variant="secondary" onClick={() => setPayOpen(false)}>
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

