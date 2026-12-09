import { Model, Schema, Types, model, models } from "mongoose";
import type { SubscriptionStatus } from "@/lib/domain/transitions";

export interface ISubscriptionHistoryEntry {
  action:
    | "created"
    | "upgraded"
    | "downgraded"
    | "paused"
    | "resumed"
    | "cancelled"
    | "renewed"
    | "marked_past_due";
  fromPlanId?: Types.ObjectId;
  toPlanId?: Types.ObjectId;
  fromStatus?: SubscriptionStatus;
  toStatus?: SubscriptionStatus;
  note?: string;
  timestamp: Date;
}

export interface ISubscription {
  customerId: Types.ObjectId;
  productId: Types.ObjectId;
  pricingPlanId: Types.ObjectId;
  status: SubscriptionStatus;
  startDate: string;
  currentPeriodStart: string;
  nextBillingDate: string | null;
  anchorDay: number;
  pausedAt?: Date | null;
  cancelledAt?: Date | null;
  history: ISubscriptionHistoryEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const historyEntrySchema = new Schema<ISubscriptionHistoryEntry>(
  {
    action: {
      type: String,
      enum: [
        "created",
        "upgraded",
        "downgraded",
        "paused",
        "resumed",
        "cancelled",
        "renewed",
        "marked_past_due",
      ],
      required: true,
    },
    fromPlanId: { type: Schema.Types.ObjectId, ref: "PricingPlan" },
    toPlanId: { type: Schema.Types.ObjectId, ref: "PricingPlan" },
    fromStatus: { type: String, enum: ["active", "paused", "cancelled", "past_due"] },
    toStatus: { type: String, enum: ["active", "paused", "cancelled", "past_due"] },
    note: { type: String, trim: true, maxlength: 300 },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false },
);

const subscriptionSchema = new Schema<ISubscription>(
  {
    customerId: { type: Schema.Types.ObjectId, ref: "Customer", required: true, index: true },
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    pricingPlanId: { type: Schema.Types.ObjectId, ref: "PricingPlan", required: true, index: true },
    status: {
      type: String,
      enum: ["active", "paused", "cancelled", "past_due"],
      default: "active",
      index: true,
    },
    startDate: { type: String, required: true, trim: true },
    currentPeriodStart: { type: String, required: true, trim: true },
    nextBillingDate: { type: String, default: null, index: true },
    anchorDay: { type: Number, required: true, min: 1, max: 31 },
    pausedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    history: { type: [historyEntrySchema], default: [] },
  },
  { timestamps: true },
);

export const SubscriptionModel =
  (models.Subscription as Model<ISubscription>) ??
  model<ISubscription>("Subscription", subscriptionSchema);
