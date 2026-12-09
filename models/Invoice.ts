import { Model, Schema, Types, model, models } from "mongoose";

export type InvoiceStatus = "draft" | "pending" | "paid" | "overdue";

export interface IInvoiceLineItem {
  description: string;
  quantity: number;
  unitPricePaise: number;
  totalPaise: number;
}

export interface IInvoiceCustomerSnapshot {
  name: string;
  email: string;
  companyName?: string;
  billingAddress?: string;
}

export interface IInvoice {
  invoiceNumber: string;
  customerId: Types.ObjectId;
  subscriptionId?: Types.ObjectId | null;
  customerSnapshot: IInvoiceCustomerSnapshot;
  lineItems: IInvoiceLineItem[];
  subtotalPaise: number;
  discountPaise: number;
  taxBps: number;
  taxPaise: number;
  totalPaise: number;
  paidPaise: number;
  balanceDuePaise: number;
  issueDate: string;
  dueDate: string;
  status: InvoiceStatus;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const paiseField = {
  type: Number,
  required: true,
  min: 0,
  validate: { validator: Number.isInteger, message: "Amount must be an integer in paise" },
};

const lineItemSchema = new Schema<IInvoiceLineItem>(
  {
    description: { type: String, required: true, trim: true, maxlength: 200 },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      validate: { validator: Number.isInteger, message: "Quantity must be an integer" },
    },
    unitPricePaise: paiseField,
    totalPaise: paiseField,
  },
  { _id: false },
);

const invoiceSchema = new Schema<IInvoice>(
  {
    invoiceNumber: { type: String, required: true, trim: true, unique: true },
    customerId: { type: Schema.Types.ObjectId, ref: "Customer", required: true, index: true },
    subscriptionId: { type: Schema.Types.ObjectId, ref: "Subscription", default: null, index: true },
    customerSnapshot: {
      name: { type: String, required: true, trim: true },
      email: { type: String, required: true, trim: true },
      companyName: { type: String, trim: true, default: "" },
      billingAddress: { type: String, trim: true, default: "" },
    },
    lineItems: { type: [lineItemSchema], required: true },
    subtotalPaise: paiseField,
    discountPaise: paiseField,
    taxBps: { type: Number, required: true, min: 0, max: 10000, default: 0 },
    taxPaise: paiseField,
    totalPaise: paiseField,
    paidPaise: { ...paiseField, default: 0 },
    balanceDuePaise: paiseField,
    issueDate: { type: String, required: true, trim: true, index: true },
    dueDate: { type: String, required: true, trim: true, index: true },
    status: {
      type: String,
      enum: ["draft", "pending", "paid", "overdue"],
      default: "pending",
      index: true,
    },
    notes: { type: String, trim: true, maxlength: 500, default: "" },
  },
  { timestamps: true },
);

export const InvoiceModel =
  (models.Invoice as Model<IInvoice>) ?? model<IInvoice>("Invoice", invoiceSchema);
