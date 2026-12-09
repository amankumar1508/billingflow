import type { BillingInterval } from "./billing-dates";

export type SubscriptionStatus = "active" | "paused" | "cancelled" | "past_due";

const ALLOWED_TRANSITIONS: Record<SubscriptionStatus, ReadonlyArray<SubscriptionStatus>> = {
  active: ["paused", "cancelled", "past_due"],
  paused: ["active", "cancelled"],
  past_due: ["active", "paused", "cancelled"],
  cancelled: [],
};

/** Validate whether a subscription can transition from `from` to `to`. */
export function canTransitionSubscription(from: SubscriptionStatus, to: SubscriptionStatus): boolean {
  if (from === to) return false;
  return ALLOWED_TRANSITIONS[from].includes(to);
}

/** Return allowed next statuses from the current status. */
export function getAllowedSubscriptionTransitions(status: SubscriptionStatus): ReadonlyArray<SubscriptionStatus> {
  return ALLOWED_TRANSITIONS[status];
}

/**
 * Normalize a pricing plan's price into Monthly Recurring Revenue (MRR) in integer paise.
 * - monthly -> pricePaise
 * - yearly -> Math.round(pricePaise / 12)
 * - one_time -> 0 (not recurring)
 */
export function calculatePlanMrrPaise(pricePaise: number, interval: BillingInterval): number {
  if (!Number.isSafeInteger(pricePaise) || pricePaise < 0) {
    throw new RangeError("Price must be a non-negative integer in paise");
  }
  if (interval === "monthly") return pricePaise;
  if (interval === "yearly") return Math.round(pricePaise / 12);
  return 0;
}
