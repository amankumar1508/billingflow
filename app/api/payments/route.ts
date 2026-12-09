import { NextRequest } from "next/server";
import { connectDb } from "@/lib/db/mongodb";
import { assertObjectId, handleApiError, jsonSuccess, parsePagination } from "@/lib/utils/api";
import { createPaymentSchema } from "@/lib/validations/payment";
import type { PaymentStatus } from "@/models";
import { listPayments, recordPayment } from "@/services/payment.service";

export async function GET(req: NextRequest) {
  try {
    await connectDb();
    const sp = req.nextUrl.searchParams;
    const { page, limit } = parsePagination(sp);
    const customerId = sp.get("customerId") ?? undefined;
    const invoiceId = sp.get("invoiceId") ?? undefined;
    if (customerId) assertObjectId(customerId, "customer ID");
    if (invoiceId) assertObjectId(invoiceId, "invoice ID");
    const status = (sp.get("status") as PaymentStatus | "all" | null) ?? undefined;
    const data = await listPayments({ status, customerId, invoiceId, page, limit });
    return jsonSuccess(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectDb();
    const body = await req.json();
    const input = createPaymentSchema.parse(body);
    const result = await recordPayment(input);
    return jsonSuccess(result, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
