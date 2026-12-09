import { addDays, format } from "date-fns";
import {
  ActivityLogModel,
  CustomerModel,
  InvoiceModel,
  PaymentModel,
  SubscriptionModel,
} from "@/models";
import { todayIST } from "@/lib/domain/billing-dates";
import { calculatePlanMrrPaise, type SubscriptionStatus } from "@/lib/domain/transitions";
import { syncOverdueInvoices } from "./invoice.service";

export interface DateRangeFilter {
  from?: string;
  to?: string;
}

export async function getAnalyticsOverview(range?: DateRangeFilter) {
  await syncOverdueInvoices();
  const today = todayIST();
  const next30Days = format(addDays(new Date(), 30), "yyyy-MM-dd");

  const invoiceDateMatch: Record<string, unknown> = { status: { $ne: "draft" } };
  const paymentDateMatch: Record<string, unknown> = { status: "succeeded" };
  if (range?.from || range?.to) {
    const issueFilter: Record<string, string> = {};
    const payFilter: Record<string, string> = {};
    if (range.from) {
      issueFilter.$gte = range.from;
      payFilter.$gte = range.from;
    }
    if (range.to) {
      issueFilter.$lte = range.to;
      payFilter.$lte = range.to;
    }
    invoiceDateMatch.issueDate = issueFilter;
    paymentDateMatch.paymentDate = payFilter;
  }

  const [
    totalCustomers,
    totalInvoices,
    pendingInvoices,
    overdueInvoices,
    [invoicedAgg],
    [collectedAgg],
    [outstandingAgg],
    activeSubscriptionsList,
    cancelledSubscriptions,
    upcomingRenewals,
    recentPayments,
    recentActivity,
  ] = await Promise.all([
    CustomerModel.countDocuments({ isArchived: false }),
    InvoiceModel.countDocuments(invoiceDateMatch),
    InvoiceModel.countDocuments({ ...invoiceDateMatch, status: "pending" }),
    InvoiceModel.countDocuments({ ...invoiceDateMatch, status: "overdue" }),
    InvoiceModel.aggregate<{ sum: number }>([
      { $match: invoiceDateMatch },
      { $group: { _id: null, sum: { $sum: "$totalPaise" } } },
    ]),
    PaymentModel.aggregate<{ sum: number }>([
      { $match: paymentDateMatch },
      { $group: { _id: null, sum: { $sum: "$amountPaise" } } },
    ]),
    InvoiceModel.aggregate<{ sum: number }>([
      { $match: { status: { $ne: "draft" } } },
      { $group: { _id: null, sum: { $sum: "$balanceDuePaise" } } },
    ]),
    SubscriptionModel.find({ status: "active" })
      .populate("pricingPlanId", "pricePaise billingInterval")
      .lean(),
    SubscriptionModel.countDocuments({ status: "cancelled" }),
    SubscriptionModel.find({
      status: "active",
      nextBillingDate: { $ne: null, $gte: today, $lte: next30Days },
    })
      .populate("customerId", "name email companyName")
      .populate("productId", "name")
      .populate("pricingPlanId", "name pricePaise billingInterval")
      .sort({ nextBillingDate: 1 })
      .limit(8)
      .lean(),
    PaymentModel.find()
      .populate("customerId", "name email")
      .populate("invoiceId", "invoiceNumber")
      .sort({ createdAt: -1 })
      .limit(8)
      .lean(),
    ActivityLogModel.find().sort({ createdAt: -1 }).limit(10).lean(),
  ]);

  let mrrPaise = 0;
  for (const sub of activeSubscriptionsList) {
    const plan = sub.pricingPlanId as unknown as {
      pricePaise?: number;
      billingInterval?: "monthly" | "yearly" | "one_time";
    } | null;
    if (plan && typeof plan.pricePaise === "number" && plan.billingInterval) {
      mrrPaise += calculatePlanMrrPaise(plan.pricePaise, plan.billingInterval);
    }
  }

  return {
    /** Total billed on non-draft invoices in range (Invoiced Revenue) */
    invoicedRevenuePaise: invoicedAgg?.sum ?? 0,
    /** Actual cash collected from succeeded payments in range */
    collectedCashPaise: collectedAgg?.sum ?? 0,
    /** Normalized Monthly Recurring Revenue from currently active subscriptions */
    mrrPaise,
    /** Total unpaid balance across all non-draft invoices */
    outstandingBalancePaise: outstandingAgg?.sum ?? 0,
    activeSubscriptions: activeSubscriptionsList.length,
    cancelledSubscriptions,
    totalCustomers,
    totalInvoices,
    pendingInvoices,
    overdueInvoices,
    upcomingRenewals,
    recentPayments,
    recentActivity,
  };
}

export async function getRevenueTrends(range?: DateRangeFilter) {
  const invoiceMatch: Record<string, unknown> = { status: { $ne: "draft" } };
  const paymentMatch: Record<string, unknown> = { status: "succeeded" };

  if (range?.from || range?.to) {
    const issueFilter: Record<string, string> = {};
    const payFilter: Record<string, string> = {};
    if (range.from) {
      issueFilter.$gte = range.from;
      payFilter.$gte = range.from;
    }
    if (range.to) {
      issueFilter.$lte = range.to;
      payFilter.$lte = range.to;
    }
    invoiceMatch.issueDate = issueFilter;
    paymentMatch.paymentDate = payFilter;
  }

  const [invoicedByMonth, collectedByMonth, paymentStats] = await Promise.all([
    InvoiceModel.aggregate<{ _id: string; invoicedPaise: number; count: number }>([
      { $match: invoiceMatch },
      {
        $group: {
          _id: { $substrBytes: ["$issueDate", 0, 7] },
          invoicedPaise: { $sum: "$totalPaise" },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    PaymentModel.aggregate<{ _id: string; collectedPaise: number; count: number }>([
      { $match: paymentMatch },
      {
        $group: {
          _id: { $substrBytes: ["$paymentDate", 0, 7] },
          collectedPaise: { $sum: "$amountPaise" },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    PaymentModel.aggregate<{ _id: PaymentStatusKey; count: number; amountPaise: number }>([
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
          amountPaise: { $sum: "$amountPaise" },
        },
      },
    ]),
  ]);

  type PaymentStatusKey = "succeeded" | "failed" | "pending";

  const monthMap = new Map<
    string,
    { month: string; invoicedPaise: number; collectedPaise: number; invoiceCount: number }
  >();

  for (const row of invoicedByMonth) {
    monthMap.set(row._id, {
      month: row._id,
      invoicedPaise: row.invoicedPaise,
      collectedPaise: 0,
      invoiceCount: row.count,
    });
  }
  for (const row of collectedByMonth) {
    const existing = monthMap.get(row._id) ?? {
      month: row._id,
      invoicedPaise: 0,
      collectedPaise: 0,
      invoiceCount: 0,
    };
    existing.collectedPaise = row.collectedPaise;
    monthMap.set(row._id, existing);
  }

  const monthlySeries = Array.from(monthMap.values()).sort((a, b) =>
    a.month.localeCompare(b.month),
  );

  return { monthlySeries, paymentStats };
}

export async function getSubscriptionAnalytics() {
  const [statusDistribution, growthByMonth] = await Promise.all([
    SubscriptionModel.aggregate<{ _id: SubscriptionStatus; count: number }>([
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    SubscriptionModel.aggregate<{ _id: string; count: number }>([
      {
        $group: {
          _id: { $substrBytes: ["$startDate", 0, 7] },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const counts: Record<SubscriptionStatus, number> = {
    active: 0,
    paused: 0,
    cancelled: 0,
    past_due: 0,
  };
  for (const row of statusDistribution) {
    if (row._id in counts) {
      counts[row._id] = row.count;
    }
  }

  return {
    statusDistribution: [
      { status: "Active", key: "active", count: counts.active },
      { status: "Paused", key: "paused", count: counts.paused },
      { status: "Past Due", key: "past_due", count: counts.past_due },
      { status: "Cancelled", key: "cancelled", count: counts.cancelled },
    ],
    growthByMonth: growthByMonth.map((g) => ({ month: g._id, newSubscriptions: g.count })),
  };
}
