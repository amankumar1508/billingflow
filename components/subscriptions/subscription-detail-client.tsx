"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Pause, Play, RefreshCw, XCircle } from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { formatPaise } from "@/lib/formatters/money";

interface PlanOption {
  _id: string;
  name: string;
  pricePaise: number;
  billingInterval: string;
  productId?: { name: string; status: string } | null;
}

interface SubscriptionDetail {
  _id: string;
  status: "active" | "paused" | "cancelled" | "past_due";
  startDate: string;
  currentPeriodStart: string;
  nextBillingDate: string | null;
  customerId?: { _id: string; name: string; email: string; companyName?: string } | null;
  productId?: { _id: string; name: string; category?: string } | null;
  pricingPlanId?: { _id: string; name: string; pricePaise: number; billingInterval: string } | null;
  history: Array<{
    action: string;
    note?: string;
    timestamp: string;
    fromStatus?: string;
    toStatus?: string;
    fromPlanId?: { name: string } | null;
    toPlanId?: { name: string } | null;
  }>;
}

export function SubscriptionDetailClient({
  subscription: initialSub,
  plans,
}: {
  subscription: SubscriptionDetail;
  plans: PlanOption[];
}) {
  const router = useRouter();
  const [sub, setSub] = React.useState<SubscriptionDetail>(initialSub);
  const [selectedPlanId, setSelectedPlanId] = React.useState(
    initialSub.pricingPlanId?._id ?? "",
  );
  const [busy, setBusy] = React.useState(false);

  const callEndpoint = async (url: string, method: "POST" | "PATCH", body?: unknown) => {
    setBusy(true);
    try {
      const res = await fetch(url, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
      setSub(json.data);
      toast.success("Subscription updated");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/subscriptions"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                {sub.customerId?.name ?? "Subscription"}
              </h1>
              <StatusBadge status={sub.status} />
            </div>
            <p className="text-sm text-slate-500">
              {sub.productId?.name} · {sub.pricingPlanId?.name}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {sub.status === "active" && sub.pricingPlanId?.billingInterval !== "one_time" && (
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => callEndpoint(`/api/subscriptions/${sub._id}/renew`, "POST")}
            >
              <RefreshCw className="h-4 w-4" />
              Simulate Renewal
            </Button>
          )}
          {sub.status === "active" && (
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => callEndpoint(`/api/subscriptions/${sub._id}/pause`, "POST")}
            >
              <Pause className="h-4 w-4" />
              Pause
            </Button>
          )}
          {sub.status === "paused" && (
            <Button
              disabled={busy}
              onClick={() => callEndpoint(`/api/subscriptions/${sub._id}/resume`, "POST")}
            >
              <Play className="h-4 w-4" />
              Resume
            </Button>
          )}
          {sub.status !== "cancelled" && (
            <Button
              variant="destructive"
              disabled={busy}
              onClick={() => callEndpoint(`/api/subscriptions/${sub._id}/cancel`, "POST")}
            >
              <XCircle className="h-4 w-4" />
              Cancel
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Billing Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Current Plan</span>
              <span className="font-medium text-slate-900">{sub.pricingPlanId?.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Price</span>
              <span className="font-semibold tabular-nums text-slate-900">
                {sub.pricingPlanId ? formatPaise(sub.pricingPlanId.pricePaise) : "—"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Start Date</span>
              <span className="text-slate-900">{sub.startDate}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Current Period Start</span>
              <span className="text-slate-900">{sub.currentPeriodStart}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Next Billing Date</span>
              <span className="font-medium text-indigo-600">
                {sub.nextBillingDate ?? "Not scheduled"}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Upgrade or Downgrade Plan</CardTitle>
            <CardDescription>
              Switch to another active pricing plan and automatically recalculate next billing date.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {sub.status === "cancelled" ? (
              <p className="text-sm text-slate-500">
                Cancelled subscriptions cannot change plans.
              </p>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  callEndpoint(`/api/subscriptions/${sub._id}`, "PATCH", {
                    pricingPlanId: selectedPlanId,
                  });
                }}
                className="flex flex-wrap items-center gap-3"
              >
                <Select
                  value={selectedPlanId}
                  onChange={(e) => setSelectedPlanId(e.target.value)}
                  className="min-w-[260px] flex-1"
                >
                  {plans.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.productId?.name ?? "Product"} — {p.name} ({formatPaise(p.pricePaise)} /{" "}
                      {p.billingInterval})
                    </option>
                  ))}
                </Select>
                <Button
                  type="submit"
                  disabled={busy || selectedPlanId === sub.pricingPlanId?._id}
                >
                  Change Plan
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Subscription History</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {[...sub.history].reverse().map((h, idx) => (
            <div
              key={idx}
              className="flex flex-col justify-between gap-1 rounded-lg border border-slate-100 p-3 sm:flex-row sm:items-center"
            >
              <div>
                <p className="text-sm font-medium capitalize text-slate-900">
                  {h.action.replace(/_/g, " ")}
                </p>
                {h.note ? <p className="text-xs text-slate-500">{h.note}</p> : null}
              </div>
              <span className="text-xs text-slate-400">
                {new Date(h.timestamp).toLocaleString("en-IN")}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
