import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Valid record ID is required");

export const invoiceLineItemSchema = z.object({
  description: z.string().trim().min(1, "Description is required").max(200),
  quantity: z.number().int("Quantity must be a whole number").min(1).max(10000),
  unitPricePaise: z.number().int("Unit price must be an integer in paise").min(0),
});

export const createInvoiceSchema = z.object({
  customerId: objectId,
  subscriptionId: objectId.optional().nullable(),
  issueDate: z.iso.date("Valid issue date is required").optional(),
  dueDate: z.iso.date("Valid due date is required"),
  lineItems: z.array(invoiceLineItemSchema).min(1, "Add at least one line item"),
  discountPaise: z.number().int("Discount must be an integer in paise").min(0).default(0),
  taxBps: z.number().int("Tax basis points must be an integer").min(0).max(10000).default(1800),
  status: z.enum(["draft", "pending"]).optional().default("pending"),
  notes: z.string().trim().max(500).optional().default(""),
});

export const updateInvoiceSchema = z.object({
  status: z.enum(["draft", "pending", "overdue"]).optional(),
  dueDate: z.iso.date("Valid due date is required").optional(),
  notes: z.string().trim().max(500).optional(),
});

export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;
export type UpdateInvoiceInput = z.infer<typeof updateInvoiceSchema>;
