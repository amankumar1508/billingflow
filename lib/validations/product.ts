import { z } from "zod";

export const createProductSchema = z.object({
  name: z.string().trim().min(2, "Product name must be at least 2 characters").max(120),
  description: z.string().trim().max(1000).optional().default(""),
  category: z.string().trim().min(2, "Category is required").max(60),
  status: z.enum(["active", "inactive", "archived"]).optional().default("active"),
});

export const updateProductSchema = createProductSchema.partial();

export const createPricingPlanSchema = z.object({
  productId: z.string().regex(/^[a-f\d]{24}$/i, "Valid product ID is required"),
  name: z.string().trim().min(2, "Plan name must be at least 2 characters").max(100),
  pricePaise: z.number().int("Price must be an integer in paise").min(0, "Price cannot be negative"),
  billingInterval: z.enum(["monthly", "yearly", "one_time"]),
  currency: z.literal("INR").optional().default("INR"),
  status: z.enum(["active", "inactive"]).optional().default("active"),
});

export const updatePricingPlanSchema = createPricingPlanSchema
  .omit({ productId: true })
  .partial();

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type CreatePricingPlanInput = z.infer<typeof createPricingPlanSchema>;
export type UpdatePricingPlanInput = z.infer<typeof updatePricingPlanSchema>;
