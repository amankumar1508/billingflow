import {
  CustomerModel,
  PricingPlanModel,
  ProductModel,
  SubscriptionModel,
} from "@/models";
import { calculateNextBillingDate, parseISODateUTC, todayIST } from "@/lib/domain/billing-dates";
import { canTransitionSubscription, type SubscriptionStatus } from "@/lib/domain/transitions";
import { BusinessRuleError, NotFoundError } from "@/lib/errors";
import type { CreateSubscriptionInput, UpdateSubscriptionPlanInput } from "@/lib/validations/subscription";
import { logActivity } from "./activity.service";

export async function listSubscriptions(params?: {
  status?: SubscriptionStatus | "all";
  customerId?: string;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, params?.page ?? 1);
  const limit = Math.min(100, Math.max(1, params?.limit ?? 20));
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {};
  if (params?.status && params.status !== "all") filter.status = params.status;
  if (params?.customerId) filter.customerId = params.customerId;

  const [items, total] = await Promise.all([
    SubscriptionModel.find(filter)
      .populate("customerId", "name email companyName")
      .populate("productId", "name category")
      .populate("pricingPlanId", "name pricePaise billingInterval currency")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    SubscriptionModel.countDocuments(filter),
  ]);

  return { items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

export async function getSubscriptionById(id: string) {
  const sub = await SubscriptionModel.findById(id)
    .populate("customerId", "name email companyName phone")
    .populate("productId", "name category status")
    .populate("pricingPlanId", "name pricePaise billingInterval currency status")
    .populate("history.fromPlanId", "name pricePaise billingInterval")
    .populate("history.toPlanId", "name pricePaise billingInterval")
    .lean();
  if (!sub) throw new NotFoundError("Subscription not found");
  return sub;
}

export async function createSubscription(input: CreateSubscriptionInput) {
  const [customer, plan] = await Promise.all([
    CustomerModel.findById(input.customerId).lean(),
    PricingPlanModel.findById(input.pricingPlanId).lean(),
  ]);

  if (!customer || customer.isArchived) {
    throw new NotFoundError("Active customer not found");
  }
  if (!plan || plan.status !== "active") {
    throw new BusinessRuleError("Selected pricing plan is not active");
  }

  const product = await ProductModel.findById(plan.productId).lean();
  if (!product || product.status !== "active") {
    throw new BusinessRuleError("Product associated with this plan is not active");
  }

  const startUTC = parseISODateUTC(input.startDate);
  const anchorDay = startUTC.getUTCDate();
  const nextBillingDate = calculateNextBillingDate(input.startDate, plan.billingInterval, anchorDay);

  const sub = await SubscriptionModel.create({
    customerId: customer._id,
    productId: product._id,
    pricingPlanId: plan._id,
    status: "active",
    startDate: input.startDate,
    currentPeriodStart: input.startDate,
    nextBillingDate,
    anchorDay,
    history: [
      {
        action: "created",
        toPlanId: plan._id,
        toStatus: "active",
        note: input.note ?? `Started on ${plan.name}`,
        timestamp: new Date(),
      },
    ],
  });

  await logActivity({
    entityType: "subscription",
    entityId: String(sub._id),
    action: "created",
    summary: `${customer.name} subscribed to ${product.name} (${plan.name})`,
  });

  return getSubscriptionById(String(sub._id));
}

export async function changeSubscriptionPlan(id: string, input: UpdateSubscriptionPlanInput) {
  const sub = await SubscriptionModel.findById(id);
  if (!sub) throw new NotFoundError("Subscription not found");
  if (sub.status === "cancelled") {
    throw new BusinessRuleError("Cannot change plan on a cancelled subscription");
  }
  if (String(sub.pricingPlanId) === input.pricingPlanId) {
    throw new BusinessRuleError("Subscription is already on this pricing plan");
  }

  const [currentPlan, newPlan] = await Promise.all([
    PricingPlanModel.findById(sub.pricingPlanId).lean(),
    PricingPlanModel.findById(input.pricingPlanId).lean(),
  ]);

  if (!newPlan || newPlan.status !== "active") {
    throw new BusinessRuleError("Target pricing plan is not active");
  }

  const product = await ProductModel.findById(newPlan.productId).lean();
  if (!product || product.status !== "active") {
    throw new BusinessRuleError("Target product is not active");
  }

  const isUpgrade = !currentPlan || newPlan.pricePaise >= currentPlan.pricePaise;
  const action = isUpgrade ? "upgraded" : "downgraded";

  sub.history.push({
    action,
    fromPlanId: sub.pricingPlanId,
    toPlanId: newPlan._id,
    fromStatus: sub.status,
    toStatus: sub.status,
    note: input.note ?? `${action} from ${currentPlan?.name ?? "previous"} to ${newPlan.name}`,
    timestamp: new Date(),
  });

  sub.productId = product._id;
  sub.pricingPlanId = newPlan._id;
  sub.nextBillingDate = calculateNextBillingDate(
    sub.currentPeriodStart,
    newPlan.billingInterval,
    sub.anchorDay,
  );

  await sub.save();

  await logActivity({
    entityType: "subscription",
    entityId: id,
    action,
    summary: `Subscription ${action} to ${newPlan.name}`,
  });

  return getSubscriptionById(id);
}

export async function transitionSubscription(
  id: string,
  targetStatus: SubscriptionStatus,
  note?: string,
) {
  const sub = await SubscriptionModel.findById(id);
  if (!sub) throw new NotFoundError("Subscription not found");

  if (!canTransitionSubscription(sub.status, targetStatus)) {
    throw new BusinessRuleError(
      `Invalid transition from "${sub.status}" to "${targetStatus}"`,
    );
  }

  const prevStatus = sub.status;
  let action: "paused" | "resumed" | "cancelled" | "marked_past_due" = "paused";
  if (targetStatus === "paused") {
    action = "paused";
    sub.pausedAt = new Date();
  } else if (targetStatus === "active") {
    action = "resumed";
    sub.pausedAt = null;
  } else if (targetStatus === "cancelled") {
    action = "cancelled";
    sub.cancelledAt = new Date();
    sub.nextBillingDate = null;
  } else if (targetStatus === "past_due") {
    action = "marked_past_due";
  }

  sub.status = targetStatus;
  sub.history.push({
    action,
    fromStatus: prevStatus,
    toStatus: targetStatus,
    note,
    timestamp: new Date(),
  });

  await sub.save();

  await logActivity({
    entityType: "subscription",
    entityId: id,
    action,
    summary: `Subscription status changed from ${prevStatus} to ${targetStatus}`,
  });

  return getSubscriptionById(id);
}

/**
 * Simulate a subscription renewal: advances currentPeriodStart and nextBillingDate.
 * Cancelled or paused or one-time subscriptions cannot be renewed.
 */
export async function renewSubscription(id: string, note?: string) {
  const sub = await SubscriptionModel.findById(id);
  if (!sub) throw new NotFoundError("Subscription not found");

  if (sub.status === "cancelled") {
    throw new BusinessRuleError("Cancelled subscriptions cannot be renewed");
  }
  if (sub.status === "paused") {
    throw new BusinessRuleError("Resume the subscription before renewing");
  }

  const plan = await PricingPlanModel.findById(sub.pricingPlanId).lean();
  if (!plan) throw new NotFoundError("Pricing plan not found");
  if (plan.billingInterval === "one_time") {
    throw new BusinessRuleError("One-time plans do not renew");
  }

  const newPeriodStart = sub.nextBillingDate ?? todayIST();
  const nextBillingDate = calculateNextBillingDate(
    newPeriodStart,
    plan.billingInterval,
    sub.anchorDay,
  );

  const prevStatus = sub.status;
  sub.status = "active";
  sub.currentPeriodStart = newPeriodStart;
  sub.nextBillingDate = nextBillingDate;
  sub.history.push({
    action: "renewed",
    fromStatus: prevStatus,
    toStatus: "active",
    note: note ?? `Simulated renewal for period starting ${newPeriodStart}`,
    timestamp: new Date(),
  });

  await sub.save();

  await logActivity({
    entityType: "subscription",
    entityId: id,
    action: "renewed",
    summary: `Subscription renewed for period starting ${newPeriodStart}`,
  });

  return getSubscriptionById(id);
}
