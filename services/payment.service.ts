import { randomUUID } from "node:crypto";
import { CounterModel, InvoiceModel, PaymentModel, type PaymentStatus } from "@/models";
import { withOptionalTransaction } from "@/lib/db/transaction";
import { todayIST } from "@/lib/domain/billing-dates";
import { BusinessRuleError, ConflictError, NotFoundError } from "@/lib/errors";
import type { CreatePaymentInput } from "@/lib/validations/payment";
import { logActivity } from "./activity.service";

export async function listPayments(params?: {
  status?: PaymentStatus | "all";
  customerId?: string;
  invoiceId?: string;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, params?.page ?? 1);
  const limit = Math.min(100, Math.max(1, params?.limit ?? 20));
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {};
  if (params?.status && params.status !== "all") filter.status = params.status;
  if (params?.customerId) filter.customerId = params.customerId;
  if (params?.invoiceId) filter.invoiceId = params.invoiceId;

  const [items, total] = await Promise.all([
    PaymentModel.find(filter)
      .populate("invoiceId", "invoiceNumber totalPaise balanceDuePaise status")
      .populate("customerId", "name email companyName")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    PaymentModel.countDocuments(filter),
  ]);

  return { items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

export async function recordPayment(input: CreatePaymentInput) {
  const idempotencyKey = input.idempotencyKey ?? randomUUID();

  const existingByKey = await PaymentModel.findOne({ idempotencyKey }).lean();
  if (existingByKey) {
    throw new ConflictError("Duplicate payment request (idempotency key already used)");
  }

  const counter = await CounterModel.findOneAndUpdate(
    { _id: "payment" },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: "after" },
  );
  const paymentReference = `PAY-${String(counter!.seq).padStart(5, "0")}`;
  const paymentDate = input.paymentDate ?? todayIST();

  const result = await withOptionalTransaction(async (session) => {
    const invoice = await InvoiceModel.findById(input.invoiceId).session(session);
    if (!invoice) throw new NotFoundError("Invoice not found");

    if (invoice.status === "draft") {
      throw new BusinessRuleError("Cannot record payment against a draft invoice");
    }

    if (input.status === "succeeded") {
      if (invoice.balanceDuePaise <= 0 || invoice.status === "paid") {
        throw new BusinessRuleError("Invoice is already fully paid");
      }
      if (input.amountPaise > invoice.balanceDuePaise) {
        throw new BusinessRuleError("Payment amount exceeds the outstanding balance");
      }

      const newPaid = invoice.paidPaise + input.amountPaise;
      const newBalance = invoice.balanceDuePaise - input.amountPaise;
      const newStatus = newBalance === 0 ? "paid" : invoice.dueDate < todayIST() ? "overdue" : "pending";

      const updatedInvoice = await InvoiceModel.findOneAndUpdate(
        { _id: invoice._id, balanceDuePaise: { $gte: input.amountPaise } },
        {
          $inc: { paidPaise: input.amountPaise, balanceDuePaise: -input.amountPaise },
          $set: { status: newStatus },
        },
        { session, returnDocument: "after" },
      );

      if (!updatedInvoice) {
        throw new BusinessRuleError("Concurrent payment conflict or insufficient balance due");
      }

      const [payment] = await PaymentModel.create(
        [
          {
            paymentReference,
            idempotencyKey,
            invoiceId: invoice._id,
            customerId: invoice.customerId,
            amountPaise: input.amountPaise,
            paymentMethod: input.paymentMethod,
            paymentDate,
            status: "succeeded",
            notes: input.notes ?? "",
          },
        ],
        { session },
      );

      return { payment: payment.toObject(), invoice: updatedInvoice.toObject(), newPaid };
    }

    // For failed or pending simulated payments, record the attempt without altering invoice balance
    const [payment] = await PaymentModel.create(
      [
        {
          paymentReference,
          idempotencyKey,
          invoiceId: invoice._id,
          customerId: invoice.customerId,
          amountPaise: input.amountPaise,
          paymentMethod: input.paymentMethod,
          paymentDate,
          status: input.status,
          failureReason:
            input.status === "failed"
              ? input.failureReason || "Simulated payment failure"
              : "",
          notes: input.notes ?? "",
        },
      ],
      { session },
    );

    return { payment: payment.toObject(), invoice: invoice.toObject(), newPaid: invoice.paidPaise };
  });

  await logActivity({
    entityType: "payment",
    entityId: String(result.payment._id),
    action: input.status,
    summary: `Payment ${paymentReference} (${input.status}) recorded for invoice ${result.invoice.invoiceNumber}`,
  });

  return result;
}
