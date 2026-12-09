import { Model, Schema, model, models } from "mongoose";

export type ActivityEntityType =
  | "customer"
  | "product"
  | "pricing_plan"
  | "subscription"
  | "invoice"
  | "payment";

export interface IActivityLog {
  entityType: ActivityEntityType;
  entityId: string;
  action: string;
  summary: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const activityLogSchema = new Schema<IActivityLog>(
  {
    entityType: {
      type: String,
      enum: ["customer", "product", "pricing_plan", "subscription", "invoice", "payment"],
      required: true,
      index: true,
    },
    entityId: { type: String, required: true, index: true },
    action: { type: String, required: true, trim: true },
    summary: { type: String, required: true, trim: true, maxlength: 300 },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

activityLogSchema.index({ createdAt: -1 });

export const ActivityLogModel =
  (models.ActivityLog as Model<IActivityLog>) ??
  model<IActivityLog>("ActivityLog", activityLogSchema);
