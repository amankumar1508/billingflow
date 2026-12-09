import {
  PricingPlanModel,
  ProductModel,
  SubscriptionModel,
  type ProductStatus,
} from "@/models";
import { ConflictError, NotFoundError } from "@/lib/errors";
import type {
  CreatePricingPlanInput,
  CreateProductInput,
  UpdatePricingPlanInput,
  UpdateProductInput,
} from "@/lib/validations/product";
import { logActivity } from "./activity.service";

export async function listProductsWithPlans(params?: {
  status?: ProductStatus | "all";
  q?: string;
}) {
  const filter: Record<string, unknown> = {};
  if (params?.status && params.status !== "all") {
    filter.status = params.status;
  } else if (!params?.status) {
    filter.status = { $ne: "archived" };
  }

  if (params?.q?.trim()) {
    const escaped = params.q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    filter.$or = [{ name: regex }, { category: regex }, { description: regex }];
  }

  const [products, plans] = await Promise.all([
    ProductModel.find(filter).sort({ createdAt: -1 }).lean(),
    PricingPlanModel.find().sort({ pricePaise: 1 }).lean(),
  ]);

  const plansByProduct = new Map<string, typeof plans>();
  for (const plan of plans) {
    const key = String(plan.productId);
    const list = plansByProduct.get(key) ?? [];
    list.push(plan);
    plansByProduct.set(key, list);
  }

  return products.map((product) => ({
    ...product,
    pricingPlans: plansByProduct.get(String(product._id)) ?? [],
  }));
}

export async function getProductById(id: string) {
  const product = await ProductModel.findById(id).lean();
  if (!product) throw new NotFoundError("Product not found");
  const pricingPlans = await PricingPlanModel.find({ productId: id })
    .sort({ pricePaise: 1 })
    .lean();
  return { ...product, pricingPlans };
}

export async function createProduct(input: CreateProductInput) {
  const existing = await ProductModel.findOne({ name: input.name }).lean();
  if (existing) throw new ConflictError("A product with this name already exists");

  const product = await ProductModel.create(input);
  await logActivity({
    entityType: "product",
    entityId: String(product._id),
    action: "created",
    summary: `Product ${product.name} was created`,
  });
  return product.toObject();
}

export async function updateProduct(id: string, input: UpdateProductInput) {
  if (input.name) {
    const duplicate = await ProductModel.findOne({ name: input.name, _id: { $ne: id } }).lean();
    if (duplicate) throw new ConflictError("Another product already uses this name");
  }

  const updated = await ProductModel.findByIdAndUpdate(
    id,
    { $set: input },
    { returnDocument: "after", runValidators: true },
  ).lean();

  if (!updated) throw new NotFoundError("Product not found");

  await logActivity({
    entityType: "product",
    entityId: id,
    action: "updated",
    summary: `Product ${updated.name} was updated`,
  });
  return updated;
}

export async function deleteOrArchiveProduct(id: string) {
  const product = await ProductModel.findById(id);
  if (!product) throw new NotFoundError("Product not found");

  const hasSubscriptions = await SubscriptionModel.exists({ productId: id });
  if (hasSubscriptions) {
    product.status = "archived";
    await product.save();
    await PricingPlanModel.updateMany({ productId: id }, { $set: { status: "inactive" } });
    await logActivity({
      entityType: "product",
      entityId: id,
      action: "archived",
      summary: `Product ${product.name} was archived (linked to subscriptions)`,
    });
    return { archived: true, deleted: false, product: product.toObject() };
  }

  await PricingPlanModel.deleteMany({ productId: id });
  await ProductModel.deleteOne({ _id: id });
  await logActivity({
    entityType: "product",
    entityId: id,
    action: "deleted",
    summary: `Product ${product.name} was deleted`,
  });
  return { archived: false, deleted: true };
}

export async function listPricingPlans(params?: { productId?: string; status?: "active" | "inactive" }) {
  const filter: Record<string, unknown> = {};
  if (params?.productId) filter.productId = params.productId;
  if (params?.status) filter.status = params.status;
  return PricingPlanModel.find(filter)
    .populate("productId", "name status category")
    .sort({ createdAt: -1 })
    .lean();
}

export async function createPricingPlan(input: CreatePricingPlanInput) {
  const product = await ProductModel.findById(input.productId).lean();
  if (!product) throw new NotFoundError("Product not found");

  const plan = await PricingPlanModel.create(input);
  await logActivity({
    entityType: "pricing_plan",
    entityId: String(plan._id),
    action: "created",
    summary: `Pricing plan ${plan.name} added to ${product.name}`,
  });
  return plan.toObject();
}

export async function updatePricingPlan(id: string, input: UpdatePricingPlanInput) {
  const updated = await PricingPlanModel.findByIdAndUpdate(
    id,
    { $set: input },
    { returnDocument: "after", runValidators: true },
  ).lean();

  if (!updated) throw new NotFoundError("Pricing plan not found");

  await logActivity({
    entityType: "pricing_plan",
    entityId: id,
    action: "updated",
    summary: `Pricing plan ${updated.name} was updated`,
  });
  return updated;
}

export async function deletePricingPlan(id: string) {
  const hasSubscriptions = await SubscriptionModel.exists({ pricingPlanId: id });
  if (hasSubscriptions) {
    const deactivated = await PricingPlanModel.findByIdAndUpdate(
      id,
      { $set: { status: "inactive" } },
      { returnDocument: "after" },
    ).lean();
    if (!deactivated) throw new NotFoundError("Pricing plan not found");
    return { deactivated: true, deleted: false, plan: deactivated };
  }

  const deleted = await PricingPlanModel.findByIdAndDelete(id).lean();
  if (!deleted) throw new NotFoundError("Pricing plan not found");
  return { deactivated: false, deleted: true };
}
