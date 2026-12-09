import { describe, expect, it } from "vitest";
import { formatPaise } from "@/lib/formatters/money";

describe("formatPaise", () => {
  it("uses Indian digit grouping", () => {
    expect(formatPaise(12345678)).toBe("₹1,23,456.78");
  });

  it("rejects fractional paise", () => {
    expect(() => formatPaise(10.5)).toThrow(RangeError);
  });
});
