import { Model, Schema, model, models } from "mongoose";

export type ProductStatus = "active" | "inactive" | "archived";

export interface IProduct {
  name: string;
  description: string;
  category: string;
  status: ProductStatus;
  createdAt: Date;
  updatedAt: Date;
}

const productSchema = new Schema<IProduct>(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 1000, default: "" },
    category: { type: String, required: true, trim: true, maxlength: 60 },
    status: {
      type: String,
      enum: ["active", "inactive", "archived"],
      default: "active",
      index: true,
    },
  },
  { timestamps: true },
);

productSchema.index({ name: 1 }, { unique: true });

export const ProductModel =
  (models.Product as Model<IProduct>) ?? model<IProduct>("Product", productSchema);
