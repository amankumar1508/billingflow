import { Model, Schema, model, models } from "mongoose";

export interface ICustomer {
  name: string;
  email: string;
  phone?: string;
  billingAddress?: string;
  companyName?: string;
  notes?: string;
  isArchived: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const customerSchema = new Schema<ICustomer>(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    email: { type: String, required: true, trim: true, lowercase: true, unique: true },
    phone: { type: String, trim: true, maxlength: 30, default: "" },
    billingAddress: { type: String, trim: true, maxlength: 300, default: "" },
    companyName: { type: String, trim: true, maxlength: 120, default: "" },
    notes: { type: String, trim: true, maxlength: 1000, default: "" },
    isArchived: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);

customerSchema.index({ name: 1, email: 1 });

export const CustomerModel =
  (models.Customer as Model<ICustomer>) ?? model<ICustomer>("Customer", customerSchema);
