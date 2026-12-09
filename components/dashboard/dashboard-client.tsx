"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  CalendarClock,
  CreditCard,
  FileText,
  IndianRupee,
  RefreshCw,
  Repeat,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { MetricCard } from "@/components/shared/metric-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { formatPaise } from "@/lib/formatters/money";

interface OverviewData {
  invoicedRevenuePaise: number;
  collectedCashPaise: number;
  mrrPaise: number;
  outstandingBalancePaise: number;
  activeSubscriptions: number;
  cancelledSubscriptions: number;
  totalCustomers: number;
  totalInvoices: number;
  pendingInvoices: number;
  overdueInvoices: number;
  upcomingRenewals: Array<{
    _id: string;
    nextBillingDate: string | null;
    customerId?: { _id: string; name: string; companyName?: string } | null;
    productId?: { name: string } | null;
    pricingPlanId?: { name: string; pricePaise: number; billingInterval: string } | null;
  }>;
  recentPayments: Array<{
    _id: string;
    paymentReference: string;
    amountPaise: number;
    paymentMethod: string;
    paymentDate: string;
    status: string;
    customerId?: { name: string } | null;
    invoiceId?: { _id: string; invoiceNumber: string } | null;
  }>;
  recentActivity: Array<{
    _id: string;
    entityType: string;
    action: string;
    summary: string;
    createdAt: string;
  }>;
}

interface RevenueTrendData {
  monthlySeries: Array<{
    month: string;
    invoicedPaise: number;
    collectedPaise: number;
    invoiceCount: number;
  }>;
  paymentStats: Array<{
    _id: string;
    count: number;
    amountPaise: number;
  }>;
}

interface SubscriptionAnalyticsData {
  statusDistribution: Array<{
    status: string;
    key: string;
    count: number;
  }>;
}

const PIE_COLORS: Record<string, string> = {
  active: "#10b981",
  paused: "#f59e0b",
  past_due: "#ef4444",
  cancelled: "#94a3b8",
};

export function DashboardClient({
  initialOverview,
  initialRevenue,
  initialSubAnalytics,
}: {
  initialOverview: OverviewData;
  initialRevenue: RevenueTrendData;
  initialSubAnalytics: SubscriptionAnalyticsData;
}) {
  const [overview, setOverview] = React.useState<OverviewData>(initialOverview);
  const [revenue, setRevenue] = React.useState<RevenueTrendData>(initialRevenue);
  const [subAnalytics, setSubAnalytics] =
    React.useState<SubscriptionAnalyticsData>(initialSubAnalytics);
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const fetchDashboard = React.useCallback(async (fromVal: string, toVal: string) => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (fromVal) qs.set("from", fromVal);
      if (toVal) qs.set("to", toVal);
      const query = qs.toString() ? `?${qs.toString()}` : "";

      const [ovRes, revRes, subRes] = await Promise.all([
        fetch(`/api/analytics/overview${query}`),
        fetch(`/api/analytics/revenue${query}`),
        fetch(`/api/analytics/subscriptions`),
      ]);
      const [ovJson, revJson, subJson] = await Promise.all([
        ovRes.json(),
        revRes.json(),
        subRes.json(),
      ]);

      if (!ovJson.ok || !revJson.ok || !subJson.ok) {
        throw new Error(ovJson.error || revJson.error || subJson.error || "Failed to load analytics");
      }

      setOverview(ovJson.data);
      setRevenue(revJson.data);
      setSubAnalytics(subJson.data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to refresh dashboard";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  const revenueChartData = React.useMemo(
    () =>
      revenue.monthlySeries.map((row) => ({
        month: row.month,
        Invoiced: Math.round(row.invoicedPaise / 100),
        Collected: Math.round(row.collectedPaise / 100),
      })),
    [revenue.monthlySeries],
  );

  const nonZeroStatuses = React.useMemo(
    () => subAnalytics.statusDistribution.filter((s) => s.count > 0),
    [subAnalytics.statusDistribution],
  );

  return (
    <div className="space-y-6">
      {/* Header & Date Filter */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Revenue Overview
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Live MongoDB metrics separating MRR, invoiced revenue, collected cash, and receivables.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchDashboard(from, to);
          }}
          className="flex flex-wrap items-center gap-2"
        >
          <Input
            type="date"
            aria-label="From date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="w-36"
          />
          <span className="text-xs text-slate-400">to</span>
          <Input
            type="date"
            aria-label="To date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="w-36"
          />
          <Button type="submit" size="sm" disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Apply
          </Button>
          {(from || to) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setFrom("");
                setTo("");
                fetchDashboard("", "");
              }}
            >
              Reset
            </Button>
          )}
        </form>
      </div>

      {error ? (
        <div className="flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {/* Primary KPI Grid */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              title="Monthly Recurring (MRR)"
              value={formatPaise(overview.mrrPaise)}
              subtitle={`${overview.activeSubscriptions} active subscriptions`}
              icon={TrendingUp}
              accentClass="bg-indigo-50 text-indigo-600"
            />
            <MetricCard
              title="Collected Cash"
              value={formatPaise(overview.collectedCashPaise)}
              subtitle="Succeeded payments in range"
              icon={IndianRupee}
              accentClass="bg-emerald-50 text-emerald-600"
            />
            <MetricCard
              title="Invoiced Revenue"
              value={formatPaise(overview.invoicedRevenuePaise)}
              subtitle={`${overview.totalInvoices} non-draft invoices`}
              icon={FileText}
              accentClass="bg-sky-50 text-sky-600"
            />
            <MetricCard
              title="Outstanding Balance"
              value={formatPaise(overview.outstandingBalancePaise)}
              subtitle={`${overview.overdueInvoices} overdue · ${overview.pendingInvoices} pending`}
              icon={AlertCircle}
              accentClass="bg-amber-50 text-amber-600"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              title="Active Customers"
              value={overview.totalCustomers}
              icon={Users}
              accentClass="bg-slate-100 text-slate-700"
            />
            <MetricCard
              title="Active Subscriptions"
              value={overview.activeSubscriptions}
              subtitle={`${overview.cancelledSubscriptions} cancelled`}
              icon={Repeat}
              accentClass="bg-emerald-50 text-emerald-600"
            />
            <MetricCard
              title="Pending Invoices"
              value={overview.pendingInvoices}
              icon={FileText}
              accentClass="bg-amber-50 text-amber-600"
            />
            <MetricCard
              title="Overdue Invoices"
              value={overview.overdueInvoices}
              icon={AlertCircle}
              accentClass="bg-rose-50 text-rose-600"
            />
          </div>
        </>
      )}

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Monthly Revenue Trends (₹)</CardTitle>
            <CardDescription>
              Invoiced revenue vs. actual collected cash by month
            </CardDescription>
          </CardHeader>
          <CardContent>
            {revenueChartData.length === 0 ? (
              <div className="flex h-64 items-center justify-center text-sm text-slate-400">
                No invoice or payment data in this date range yet.
              </div>
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={revenueChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#64748b" }} />
                    <YAxis tick={{ fontSize: 12, fill: "#64748b" }} />
                    <Tooltip
                      formatter={(val: unknown) =>
                        `₹${Number(val ?? 0).toLocaleString("en-IN")}`
                      }
                    />
                    <Legend />
                    <Bar dataKey="Invoiced" fill="#6366f1" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="Collected" fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Subscription Distribution</CardTitle>
            <CardDescription>Breakdown across all lifecycle statuses</CardDescription>
          </CardHeader>
          <CardContent>
            {nonZeroStatuses.length === 0 ? (
              <div className="flex h-64 items-center justify-center text-sm text-slate-400">
                No subscriptions created yet.
              </div>
            ) : (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={nonZeroStatuses}
                      dataKey="count"
                      nameKey="status"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={3}
                    >
                      {nonZeroStatuses.map((entry) => (
                        <Cell
                          key={entry.key}
                          fill={PIE_COLORS[entry.key] ?? "#64748b"}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
            <div className="mt-2 grid grid-cols-2 gap-2">
              {subAnalytics.statusDistribution.map((s) => (
                <div
                  key={s.key}
                  className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-xs"
                >
                  <span className="flex items-center gap-2 text-slate-600">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: PIE_COLORS[s.key] ?? "#64748b" }}
                    />
                    {s.status}
                  </span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {s.count}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bottom Operational Lists */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Upcoming Renewals */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-indigo-600" />
                Upcoming Renewals
              </CardTitle>
              <CardDescription>Next 30 days</CardDescription>
            </div>
            <Link href="/subscriptions" className="text-xs font-medium text-indigo-600 hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {overview.upcomingRenewals.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                No renewals scheduled in the next 30 days.
              </p>
            ) : (
              overview.upcomingRenewals.map((sub) => (
                <Link
                  key={sub._id}
                  href={`/subscriptions/${sub._id}`}
                  className="flex items-center justify-between rounded-lg border border-slate-100 p-3 transition hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {sub.customerId?.name ?? "Customer"}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {sub.productId?.name} · {sub.pricingPlanId?.name}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-semibold text-slate-900 tabular-nums">
                      {sub.pricingPlanId
                        ? formatPaise(sub.pricingPlanId.pricePaise)
                        : "—"}
                    </p>
                    <p className="text-[11px] text-slate-400">{sub.nextBillingDate}</p>
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        {/* Recent Transactions */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-emerald-600" />
                Recent Transactions
              </CardTitle>
              <CardDescription>Latest payment attempts</CardDescription>
            </div>
            <Link href="/payments" className="text-xs font-medium text-indigo-600 hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {overview.recentPayments.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                No payments recorded yet.
              </p>
            ) : (
              overview.recentPayments.map((pay) => (
                <div
                  key={pay._id}
                  className="flex items-center justify-between rounded-lg border border-slate-100 p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {pay.customerId?.name ?? "Customer"}{" "}
                      <span className="text-xs font-normal text-slate-400">
                        · {pay.paymentReference}
                      </span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {pay.invoiceId?.invoiceNumber ?? "Invoice"} · {pay.paymentDate}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="text-xs font-semibold text-slate-900 tabular-nums">
                      {formatPaise(pay.amountPaise)}
                    </span>
                    <StatusBadge status={pay.status} />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-sky-600" />
              Recent Activity
            </CardTitle>
            <CardDescription>Audit log of billing events</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {overview.recentActivity.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                No recent activity logged.
              </p>
            ) : (
              overview.recentActivity.map((act) => (
                <div key={act._id} className="flex items-start gap-2.5 text-xs">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                  <div className="min-w-0">
                    <p className="text-slate-700">{act.summary}</p>
                    <p className="text-[11px] text-slate-400">
                      {new Date(act.createdAt).toLocaleString("en-IN")}
                    </p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
