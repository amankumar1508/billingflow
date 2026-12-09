import { describe, expect, it } from "vitest";
import { calculateNextBillingDate } from "@/lib/domain/billing-dates";

describe("calculateNextBillingDate", () => {
  it("handles month-end clamping and leap years while preserving anchor day", () => {
    // 2024 is a leap year
    expect(calculateNextBillingDate("2024-01-31", "monthly", 31)).toBe("2024-02-29");
    expect(calculateNextBillingDate("2024-02-29", "monthly", 31)).toBe("2024-03-31");

    // 2025 is not a leap year
    expect(calculateNextBillingDate("2025-01-31", "monthly", 31)).toBe("2025-02-28");
    expect(calculateNextBillingDate("2025-02-28", "monthly", 31)).toBe("2025-03-31");
  });

  it("handles yearly leap-day clamping", () => {
    expect(calculateNextBillingDate("2024-02-29", "yearly", 29)).toBe("2025-02-28");
  });

  it("returns null for one_time plans", () => {
    expect(calculateNextBillingDate("2026-01-15", "one_time", 15)).toBeNull();
  });
});

