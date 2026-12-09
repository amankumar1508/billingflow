"use client";

import * as React from "react";
import Link from "next/link";
import { Eye, Pause, Play, Plus, RefreshCw, Repeat, XCircle } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/input";
import { todayIST } from "@/lib/domain/billing-dates";
import { formatPaise } from "@/lib/formatters/money";

export interface SubscriptionRow {
  _id: string;
  status: "active" | "paused" | "cancelled" | "past_due";
  startDate: string;
  currentPeriodStart: string;
  nextBillingDate: string | null;
  customerId?: { _id: string; name: string; email: string; companyName?: string } | null;
  productId?: { _id: string; name: string; category?: string } | null;
  pricingPlanId?: { _id: string; name: string; pricePaise: number; billingInterval: string } | null;
}

interface CustomerOption {
  _id: string;
  name: string;
  email: string;
}

interface PlanOption {
  _id: string;
  name: string;
  pricePaise: number;
  billingInterval: string;
  productId?: { _id: string; name: string; status: string } | null;
}

export function SubscriptionsClient({
  initialSubscriptions,
  customers,
  plans,
}: {
  initialSubscriptions: SubscriptionRow[];
  customers: CustomerOption[];
  plans: PlanOption[];
}) {
  const [subscriptions, setSubscriptions] =
    React.useState<SubscriptionRow[]>(initialSubscriptions);
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [createOpen, setCreateOpen] = React.useState(false);
  const [customerId, setCustomerId] = React.useState(customers[0]?._id ?? "");
  const [pricingPlanId, setPricingPlanId] = React.useState(plans[0]?._id ?? "");
  const [startDate, setStartDate] = React.useState(todayIST());
  const [saving, setSaving] = React.useState(false);

  const reload = React.useCallback(async (status = statusFilter) => {
    const qs = new URLSearchParams({ limit: "50" });
    if (status !== "all") qs.set("status", status);
    const res = await fetch(`/api/subscriptions?${qs.toString()}`);
    const json = await res.json();
    if (json.ok) setSubscriptions(json.data.items);
  }, [statusFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId, pricingPlanId, startDate }),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
      toast.success("Subscription created");
      setCreateOpen(false);
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create subscription");
    } finally {
      setSaving(false);
    }
  };

  const runAction = async (id: string, action: "pause" | "resume" | "cancel" | "renew") => {
    try {
      const res = await fetch(`/api/subscriptions/${id}/${action}`, { method: "POST" });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
      toast.success(`Subscription ${action} successful`);
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Failed to ${action} subscription`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Subscriptions
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage recurring plans, upgrades, pauses, cancellations, and simulated renewals.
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
            aria-label="Filter subscriptions by status"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="past_due">Past Due</option>
            <option value="cancelled">Cancelled</option>
          </Select>
          <Button onClick={() => setCreateOpen(true)} disabled={!customers.length || !plans.length}>
            <Plus className="h-4 w-4" />
            New Subscription
          </Button>
        </div>
      </div>

      {subscriptions.length === 0 ? (
        <EmptyState
          icon={Repeat}
          title="No subscriptions found"
          description="Assign an active customer to a product pricing plan to start recurring billing."
          action={
            customers.length && plans.length ? (
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                New Subscription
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
                  <th className="px-5 py-3.5">Customer</th>
                  <th className="px-5 py-3.5">Product & Plan</th>
                  <th className="px-5 py-3.5">Price</th>
                  <th className="px-5 py-3.5">Next Billing</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subscriptions.map((sub) => (
                  <tr key={sub._id} className="transition hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <Link
                        href={`/subscriptions/${sub._id}`}
                        className="font-medium text-slate-900 hover:text-indigo-600"
                      >
                        {sub.customerId?.name ?? "Customer"}
                      </Link>
                      <p className="text-xs text-slate-500">{sub.customerId?.email}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-800">{sub.productId?.name}</p>
                      <p className="text-xs text-slate-500">{sub.pricingPlanId?.name}</p>
                    </td>
                    <td className="px-5 py-3.5 tabular-nums">
                      {sub.pricingPlanId
                        ? `${formatPaise(sub.pricingPlanId.pricePaise)} / ${sub.pricingPlanId.billingInterval.replace("_", "-")}`
                        : "—"}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {sub.nextBillingDate ?? "—"}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={sub.status} />
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-1">
                        <Link
                          href={`/subscriptions/${sub._id}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          title="View details & upgrade/downgrade"
                        >
                          <Eye className="h-4 w-4" />
                        </Link>
                        {sub.status === "active" && sub.pricingPlanId?.billingInterval !== "one_time" && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-indigo-600"
                            onClick={() => runAction(sub._id, "renew")}
                            title="Simulate renewal"
                          >
                            <RefreshCw className="h-4 w-4" />
                          </Button>
                        )}
                        {sub.status === "active" && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-amber-600"
                            onClick={() => runAction(sub._id, "pause")}
                            title="Pause subscription"
                          >
                            <Pause className="h-4 w-4" />
                          </Button>
                        )}
                        {sub.status === "paused" && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-emerald-600"
                            onClick={() => runAction(sub._id, "resume")}
                            title="Resume subscription"
                          >
                            <Play className="h-4 w-4" />
                          </Button>
                        )}
                        {sub.status !== "cancelled" && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-rose-600"
                            onClick={() => runAction(sub._id, "cancel")}
                            title="Cancel subscription"
                          >
                            <XCircle className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New Subscription"
        description="Assign a customer to an active pricing plan."
      >
        <form onSubmit={handleCreate} className="space-y-4">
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
              Pricing Plan *
            </label>
            <Select
              value={pricingPlanId}
              onChange={(e) => setPricingPlanId(e.target.value)}
              required
            >
              {plans.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.productId?.name ?? "Product"} — {p.name} ({formatPaise(p.pricePaise)} /{" "}
                  {p.billingInterval})
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Start Date *
            </label>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Creating..." : "Create Subscription"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
