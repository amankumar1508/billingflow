import { Model, Schema, Types, model, models } from "mongoose";

export type PaymentMethod = "upi" | "bank_transfer" | "card_simulated" | "cash";
export type PaymentStatus = "pending" | "succeeded" | "failed";

export interface IPayment {
  paymentReference: string;
  idempotencyKey: string;
  invoiceId: Types.ObjectId;
  customerId: Types.ObjectId;
  amountPaise: number;
  paymentMethod: PaymentMethod;
  paymentDate: string;
  status: PaymentStatus;
  failureReason?: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    paymentReference: { type: String, required: true, trim: true, unique: true },
    idempotencyKey: { type: String, required: true, trim: true, unique: true },
    invoiceId: { type: Schema.Types.ObjectId, ref: "Invoice", required: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: "Customer", required: true, index: true },
    amountPaise: {
      type: Number,
      required: true,
      min: 1,
      validate: { validator: Number.isInteger, message: "Amount must be an integer in paise" },
    },
    paymentMethod: {
      type: String,
      enum: ["upi", "bank_transfer", "card_simulated", "cash"],
      required: true,
    },
    paymentDate: { type: String, required: true, trim: true, index: true },
    status: {
      type: String,
      enum: ["pending", "succeeded", "failed"],
      default: "succeeded",
      index: true,
    },
    failureReason: { type: String, trim: true, maxlength: 250, default: "" },
    notes: { type: String, trim: true, maxlength: 300, default: "" },
  },
  { timestamps: true },
);

export const PaymentModel =
  (models.Payment as Model<IPayment>) ?? model<IPayment>("Payment", paymentSchema);
