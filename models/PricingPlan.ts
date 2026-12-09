import { Model, Schema, Types, model, models } from "mongoose";
import type { BillingInterval } from "@/lib/domain/billing-dates";

export type PricingPlanStatus = "active" | "inactive";

export interface IPricingPlan {
  productId: Types.ObjectId;
  name: string;
  pricePaise: number;
  billingInterval: BillingInterval;
  currency: "INR";
  status: PricingPlanStatus;
  createdAt: Date;
  updatedAt: Date;
}

const pricingPlanSchema = new Schema<IPricingPlan>(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true, index: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    pricePaise: {
      type: Number,
      required: true,
      min: 0,
      validate: { validator: Number.isInteger, message: "Price must be an integer in paise" },
    },
    billingInterval: {
      type: String,
      enum: ["monthly", "yearly", "one_time"],
      required: true,
    },
    currency: { type: String, enum: ["INR"], default: "INR" },
    status: { type: String, enum: ["active", "inactive"], default: "active", index: true },
  },
  { timestamps: true },
);

pricingPlanSchema.index({ productId: 1, name: 1 }, { unique: true });

export const PricingPlanModel =
  (models.PricingPlan as Model<IPricingPlan>) ?? model<IPricingPlan>("PricingPlan", pricingPlanSchema);
