import { addMonths, addYears, getDaysInMonth } from "date-fns";

export type BillingInterval = "monthly" | "yearly" | "one_time";

/** Return current date in YYYY-MM-DD format for Asia/Kolkata timezone. */
export function todayIST(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

/** Parse a YYYY-MM-DD string into a UTC Date at midnight to avoid timezone drift. */
export function parseISODateUTC(isoDate: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) {
    throw new Error(`Invalid ISO date: ${isoDate}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month || date.getUTCDate() !== day) {
    throw new Error(`Calendar date does not exist: ${isoDate}`);
  }
  return date;
}

/** Format a UTC Date back to YYYY-MM-DD. */
export function formatISODateUTC(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Calculate the next billing date preserving the original anchor day-of-month
 * across month-end boundaries and leap years (e.g., Jan 31 -> Feb 28/29 -> Mar 31).
 * Returns null for one_time plans.
 */
export function calculateNextBillingDate(
  currentPeriodStartISO: string,
  interval: BillingInterval,
  anchorDay?: number,
): string | null {
  if (interval === "one_time") {
    return null;
  }

  const start = parseISODateUTC(currentPeriodStartISO);
  const targetDay = anchorDay ?? start.getUTCDate();

  if (interval === "monthly") {
    const nextMonthFirst = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
    const maxDay = getDaysInMonth(nextMonthFirst);
    const clampedDay = Math.min(targetDay, maxDay);
    return formatISODateUTC(
      new Date(Date.UTC(nextMonthFirst.getUTCFullYear(), nextMonthFirst.getUTCMonth(), clampedDay)),
    );
  }

  if (interval === "yearly") {
    const nextYearMonthFirst = new Date(Date.UTC(start.getUTCFullYear() + 1, start.getUTCMonth(), 1));
    const maxDay = getDaysInMonth(nextYearMonthFirst);
    const clampedDay = Math.min(targetDay, maxDay);
    return formatISODateUTC(
      new Date(Date.UTC(nextYearMonthFirst.getUTCFullYear(), nextYearMonthFirst.getUTCMonth(), clampedDay)),
    );
  }

  // Exhaustive guard
  const shifted = interval === "monthly" ? addMonths(start, 1) : addYears(start, 1);
  return formatISODateUTC(shifted);
}
