import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Valid record ID is required");

export const createSubscriptionSchema = z.object({
  customerId: objectId,
  pricingPlanId: objectId,
  startDate: z.iso.date("Valid start date (YYYY-MM-DD) is required"),
  note: z.string().trim().max(300).optional(),
});

export const updateSubscriptionPlanSchema = z.object({
  pricingPlanId: objectId,
  note: z.string().trim().max(300).optional(),
});

export const subscriptionActionSchema = z.object({
  note: z.string().trim().max(300).optional(),
});

export type CreateSubscriptionInput = z.infer<typeof createSubscriptionSchema>;
export type UpdateSubscriptionPlanInput = z.infer<typeof updateSubscriptionPlanSchema>;
