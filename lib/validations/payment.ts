import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Valid record ID is required");

export const createPaymentSchema = z.object({
  invoiceId: objectId,
  amountPaise: z.number().int("Amount must be an integer in paise").min(1, "Amount must be above zero"),
  paymentMethod: z.enum(["upi", "bank_transfer", "card_simulated", "cash"]),
  paymentDate: z.iso.date("Valid payment date is required").optional(),
  status: z.enum(["pending", "succeeded", "failed"]).optional().default("succeeded"),
  idempotencyKey: z.string().trim().min(8).max(100).optional(),
  failureReason: z.string().trim().max(250).optional().default(""),
  notes: z.string().trim().max(300).optional().default(""),
});

export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;
