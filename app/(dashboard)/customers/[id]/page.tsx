import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, Mail, MapPin, Phone } from "lucide-react";
import { connectDb } from "@/lib/db/mongodb";
import { formatPaise } from "@/lib/formatters/money";
import { isValidObjectId } from "@/lib/utils/api";
import { getCustomerProfile } from "@/services/customer.service";
import { StatusBadge } from "@/components/shared/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function CustomerProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!isValidObjectId(id)) notFound();

  await connectDb();
  let profile;
  try {
    profile = await getCustomerProfile(id);
  } catch {
    notFound();
  }

  const { customer, subscriptions, invoices, payments } = profile;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/customers"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {customer.name}
            </h1>
            <StatusBadge status={customer.isArchived ? "archived" : "active"} />
          </div>
          <p className="text-sm text-slate-500">Customer financial profile & history</p>
        </div>
      </div>

      {/* Contact Info */}
      <Card>
        <CardContent className="grid gap-4 pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-center gap-2.5 text-sm text-slate-600">
            <Mail className="h-4 w-4 text-slate-400" />
            <span className="truncate">{customer.email}</span>
          </div>
          <div className="flex items-center gap-2.5 text-sm text-slate-600">
            <Phone className="h-4 w-4 text-slate-400" />
            <span>{customer.phone || "No phone"}</span>
          </div>
          <div className="flex items-center gap-2.5 text-sm text-slate-600">
            <Building2 className="h-4 w-4 text-slate-400" />
            <span>{customer.companyName || "Individual"}</span>
          </div>
          <div className="flex items-center gap-2.5 text-sm text-slate-600">
            <MapPin className="h-4 w-4 text-slate-400" />
            <span className="truncate">{customer.billingAddress || "No address"}</span>
          </div>
        </CardContent>
      </Card>

      {/* Subscriptions */}
      <Card>
        <CardHeader>
          <CardTitle>Subscriptions ({subscriptions.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {subscriptions.length === 0 ? (
            <p className="text-sm text-slate-400">No subscriptions for this customer.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Product & Plan</th>
                    <th className="py-2 pr-4">Price</th>
                    <th className="py-2 pr-4">Next Billing</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subscriptions.map((sub) => {
                    const product = sub.productId as unknown as { name?: string } | null;
                    const plan = sub.pricingPlanId as unknown as {
                      name?: string;
                      pricePaise?: number;
                      billingInterval?: string;
                    } | null;
                    return (
                      <tr key={String(sub._id)}>
                        <td className="py-2.5 pr-4">
                          <Link
                            href={`/subscriptions/${String(sub._id)}`}
                            className="font-medium text-indigo-600 hover:underline"
                          >
                            {product?.name ?? "Product"} — {plan?.name ?? "Plan"}
                          </Link>
                        </td>
                        <td className="py-2.5 pr-4 tabular-nums">
                          {plan?.pricePaise !== undefined
                            ? `${formatPaise(plan.pricePaise)} / ${plan.billingInterval}`
                            : "—"}
                        </td>
                        <td className="py-2.5 pr-4 text-slate-600">
                          {sub.nextBillingDate ?? "—"}
                        </td>
                        <td className="py-2.5">
                          <StatusBadge status={sub.status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Invoices & Payments */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Invoice History ({invoices.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {invoices.length === 0 ? (
              <p className="text-sm text-slate-400">No invoices issued yet.</p>
            ) : (
              <div className="space-y-2.5">
                {invoices.map((inv) => (
                  <Link
                    key={String(inv._id)}
                    href={`/invoices/${String(inv._id)}`}
                    className="flex items-center justify-between rounded-lg border border-slate-100 p-3 hover:bg-slate-50"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900">
                        {inv.invoiceNumber}
                      </p>
                      <p className="text-xs text-slate-500">Due {inv.dueDate}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-semibold tabular-nums">
                        {formatPaise(inv.totalPaise)}
                      </span>
                      <StatusBadge status={inv.status} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Payment History ({payments.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {payments.length === 0 ? (
              <p className="text-sm text-slate-400">No payments recorded yet.</p>
            ) : (
              <div className="space-y-2.5">
                {payments.map((pay) => {
                  const inv = pay.invoiceId as unknown as { invoiceNumber?: string } | null;
                  return (
                    <div
                      key={String(pay._id)}
                      className="flex items-center justify-between rounded-lg border border-slate-100 p-3"
                    >
                      <div>
                        <p className="text-sm font-medium text-slate-900">
                          {pay.paymentReference}
                        </p>
                        <p className="text-xs text-slate-500">
                          {inv?.invoiceNumber ?? "Invoice"} · {pay.paymentDate}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-semibold tabular-nums">
                          {formatPaise(pay.amountPaise)}
                        </span>
                        <StatusBadge status={pay.status} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
