import { describe, expect, it } from "vitest";
import {
  calculatePlanMrrPaise,
  canTransitionSubscription,
} from "@/lib/domain/transitions";

describe("subscription transitions", () => {
  it("enforces valid lifecycle transitions", () => {
    expect(canTransitionSubscription("active", "paused")).toBe(true);
    expect(canTransitionSubscription("active", "cancelled")).toBe(true);
    expect(canTransitionSubscription("paused", "active")).toBe(true);
    expect(canTransitionSubscription("cancelled", "active")).toBe(false);
    expect(canTransitionSubscription("cancelled", "paused")).toBe(false);
    expect(canTransitionSubscription("active", "active")).toBe(false);
  });
});

describe("calculatePlanMrrPaise", () => {
  it("normalizes monthly, yearly, and one-time plans", () => {
    expect(calculatePlanMrrPaise(499900, "monthly")).toBe(499900);
    expect(calculatePlanMrrPaise(120000, "yearly")).toBe(10000);
    expect(calculatePlanMrrPaise(1500000, "one_time")).toBe(0);
  });
});

