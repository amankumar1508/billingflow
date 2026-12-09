import { expect, it } from "vitest";
import { computeTotals, parseRupees } from "@/lib/domain/money";

it("applies discount before tax", () => {
  const items = [{ description: "Plan", quantity: 2, unitPrice: 50000 }];
  expect(computeTotals(items, 10000, 1800)).toEqual({ subtotal: 100000, discount: 10000, tax: 16200, total: 106200 });
  expect(() => computeTotals(items, 100001, 0)).toThrow();
});

it("parses rupees without floating point", () => {
  expect(parseRupees("19.9")).toBe(1990);
  expect(() => parseRupees("-5")).toThrow();
});
