export class UserError extends Error {}

export function parseRupees(value: string): number {
  const match = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!match) throw new UserError("Enter a valid amount, such as 499 or 499.50");
  return Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}

export type LineItem = { description: string; quantity: number; unitPrice: number };

export function computeTotals(items: LineItem[], discount: number, taxBps: number) {
  const subtotal = items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);
  if (discount > subtotal) throw new UserError("Discount cannot exceed the subtotal");
  const tax = Math.round(((subtotal - discount) * taxBps) / 10000);
  const total = subtotal - discount + tax;
  if (total <= 0) throw new UserError("Invoice total must be above zero");
  return { subtotal, discount, tax, total };
}
