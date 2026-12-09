import { CounterModel, CustomerModel, InvoiceModel, PaymentModel, type InvoiceStatus } from "@/models";
import { todayIST } from "@/lib/domain/billing-dates";
import { computeTotals } from "@/lib/domain/money";
import { BusinessRuleError, NotFoundError } from "@/lib/errors";
import type { CreateInvoiceInput, UpdateInvoiceInput } from "@/lib/validations/invoice";
import { logActivity } from "./activity.service";

/** Mark any pending invoices past their due date as overdue. */
export async function syncOverdueInvoices() {
  const today = todayIST();
  await InvoiceModel.updateMany(
    { status: "pending", balanceDuePaise: { $gt: 0 }, dueDate: { $lt: today } },
    { $set: { status: "overdue" } },
  );
}

export async function listInvoices(params?: {
  status?: InvoiceStatus | "all";
  customerId?: string;
  q?: string;
  page?: number;
  limit?: number;
}) {
  await syncOverdueInvoices();

  const page = Math.max(1, params?.page ?? 1);
  const limit = Math.min(100, Math.max(1, params?.limit ?? 20));
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {};
  if (params?.status && params.status !== "all") filter.status = params.status;
  if (params?.customerId) filter.customerId = params.customerId;
  if (params?.q?.trim()) {
    const escaped = params.q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    filter.$or = [{ invoiceNumber: regex }, { "customerSnapshot.name": regex }];
  }

  const [items, total] = await Promise.all([
    InvoiceModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    InvoiceModel.countDocuments(filter),
  ]);

  return { items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

export async function getInvoiceById(id: string) {
  await syncOverdueInvoices();
  const invoice = await InvoiceModel.findById(id).lean();
  if (!invoice) throw new NotFoundError("Invoice not found");

  const payments = await PaymentModel.find({ invoiceId: id }).sort({ createdAt: -1 }).lean();
  return { invoice, payments };
}

export async function createInvoice(input: CreateInvoiceInput) {
  const customer = await CustomerModel.findById(input.customerId).lean();
  if (!customer || customer.isArchived) {
    throw new NotFoundError("Active customer not found");
  }

  const lineItems = input.lineItems.map((item) => ({
    description: item.description,
    quantity: item.quantity,
    unitPricePaise: item.unitPricePaise,
    totalPaise: item.quantity * item.unitPricePaise,
  }));

  const totals = computeTotals(
    lineItems.map((i) => ({
      description: i.description,
      quantity: i.quantity,
      unitPrice: i.unitPricePaise,
    })),
    input.discountPaise,
    input.taxBps,
  );

  const issueDate = input.issueDate ?? todayIST();
  const today = todayIST();
  let status: InvoiceStatus = input.status ?? "pending";
  if (status === "pending" && input.dueDate < today) {
    status = "overdue";
  }

  const counter = await CounterModel.findOneAndUpdate(
    { _id: "invoice" },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: "after" },
  );
  const invoiceNumber = `INV-${String(counter!.seq).padStart(5, "0")}`;

  const created = await InvoiceModel.create({
    invoiceNumber,
    customerId: customer._id,
    subscriptionId: input.subscriptionId ?? null,
    customerSnapshot: {
      name: customer.name,
      email: customer.email,
      companyName: customer.companyName ?? "",
      billingAddress: customer.billingAddress ?? "",
    },
    lineItems,
    subtotalPaise: totals.subtotal,
    discountPaise: totals.discount,
    taxBps: input.taxBps,
    taxPaise: totals.tax,
    totalPaise: totals.total,
    paidPaise: 0,
    balanceDuePaise: totals.total,
    issueDate,
    dueDate: input.dueDate,
    status,
    notes: input.notes ?? "",
  });

  await logActivity({
    entityType: "invoice",
    entityId: String(created._id),
    action: "created",
    summary: `Invoice ${invoiceNumber} created for ${customer.name}`,
  });

  return created.toObject();
}

export async function updateInvoice(id: string, input: UpdateInvoiceInput) {
  const existing = await InvoiceModel.findById(id);
  if (!existing) throw new NotFoundError("Invoice not found");

  if (existing.status === "paid" && input.status) {
    throw new BusinessRuleError("Cannot change status of a fully paid invoice");
  }

  if (input.status !== undefined) existing.status = input.status;
  if (input.dueDate !== undefined) existing.dueDate = input.dueDate;
  if (input.notes !== undefined) existing.notes = input.notes;

  if (existing.status === "pending" && existing.dueDate < todayIST() && existing.balanceDuePaise > 0) {
    existing.status = "overdue";
  }

  await existing.save();

  await logActivity({
    entityType: "invoice",
    entityId: id,
    action: "updated",
    summary: `Invoice ${existing.invoiceNumber} was updated`,
  });

  return existing.toObject();
}
