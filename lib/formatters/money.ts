const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });

/** Formats whole paise for display: 12345678 becomes ₹1,23,456.78 */
export function formatPaise(paise: number): string {
  if (!Number.isSafeInteger(paise)) {
    throw new RangeError("Amount must be a whole number of paise");
  }
  return inr.format(paise / 100);
}
