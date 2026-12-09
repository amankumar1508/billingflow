import {
  CustomerModel,
  InvoiceModel,
  PaymentModel,
  SubscriptionModel,
} from "@/models";
import { ConflictError, NotFoundError } from "@/lib/errors";
import type { CreateCustomerInput, UpdateCustomerInput } from "@/lib/validations/customer";
import { logActivity } from "./activity.service";

export async function listCustomers(params: {
  q?: string;
  includeArchived?: boolean;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(100, Math.max(1, params.limit ?? 20));
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {};
  if (!params.includeArchived) {
    filter.isArchived = false;
  }
  if (params.q?.trim()) {
    const escaped = params.q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    filter.$or = [{ name: regex }, { email: regex }, { companyName: regex }];
  }

  const [items, total] = await Promise.all([
    CustomerModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    CustomerModel.countDocuments(filter),
  ]);

  return {
    items,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function getCustomerById(id: string) {
  const customer = await CustomerModel.findById(id).lean();
  if (!customer) throw new NotFoundError("Customer not found");
  return customer;
}

export async function getCustomerProfile(id: string) {
  const customer = await getCustomerById(id);
  const [subscriptions, invoices, payments] = await Promise.all([
    SubscriptionModel.find({ customerId: id })
      .populate("productId", "name category")
      .populate("pricingPlanId", "name pricePaise billingInterval")
      .sort({ createdAt: -1 })
      .lean(),
    InvoiceModel.find({ customerId: id }).sort({ createdAt: -1 }).lean(),
    PaymentModel.find({ customerId: id })
      .populate("invoiceId", "invoiceNumber")
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  return { customer, subscriptions, invoices, payments };
}

export async function createCustomer(input: CreateCustomerInput) {
  const existing = await CustomerModel.findOne({ email: input.email.toLowerCase() }).lean();
  if (existing) {
    throw new ConflictError("A customer with this email already exists");
  }

  const created = await CustomerModel.create({
    ...input,
    email: input.email.toLowerCase(),
  });

  await logActivity({
    entityType: "customer",
    entityId: String(created._id),
    action: "created",
    summary: `Customer ${created.name} was created`,
  });

  return created.toObject();
}

export async function updateCustomer(id: string, input: UpdateCustomerInput) {
  if (input.email) {
    const duplicate = await CustomerModel.findOne({
      email: input.email.toLowerCase(),
      _id: { $ne: id },
    }).lean();
    if (duplicate) {
      throw new ConflictError("Another customer already uses this email");
    }
  }

  const updated = await CustomerModel.findByIdAndUpdate(
    id,
    { $set: input },
    { returnDocument: "after", runValidators: true },
  ).lean();

  if (!updated) throw new NotFoundError("Customer not found");

  await logActivity({
    entityType: "customer",
    entityId: id,
    action: "updated",
    summary: `Customer ${updated.name} was updated`,
  });

  return updated;
}

/**
 * Safely delete a customer if they have no financial history;
 * otherwise archive them so historical invoices, subscriptions, and payments remain intact.
 */
export async function deleteCustomerSafely(id: string) {
  const customer = await CustomerModel.findById(id);
  if (!customer) throw new NotFoundError("Customer not found");

  const [hasInvoices, hasSubscriptions, hasPayments] = await Promise.all([
    InvoiceModel.exists({ customerId: id }),
    SubscriptionModel.exists({ customerId: id }),
    PaymentModel.exists({ customerId: id }),
  ]);

  if (hasInvoices || hasSubscriptions || hasPayments) {
    customer.isArchived = true;
    await customer.save();
    await logActivity({
      entityType: "customer",
      entityId: id,
      action: "archived",
      summary: `Customer ${customer.name} was archived to preserve financial history`,
    });
    return { archived: true, deleted: false, customer: customer.toObject() };
  }

  await CustomerModel.deleteOne({ _id: id });
  await logActivity({
    entityType: "customer",
    entityId: id,
    action: "deleted",
    summary: `Customer ${customer.name} was permanently deleted`,
  });
  return { archived: false, deleted: true };
}
