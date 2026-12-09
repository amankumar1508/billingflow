import { NextRequest } from "next/server";
import { connectDb } from "@/lib/db/mongodb";
import { assertObjectId, handleApiError, jsonSuccess, parsePagination } from "@/lib/utils/api";
import { createInvoiceSchema } from "@/lib/validations/invoice";
import type { InvoiceStatus } from "@/models";
import { createInvoice, listInvoices } from "@/services/invoice.service";

export async function GET(req: NextRequest) {
  try {
    await connectDb();
    const sp = req.nextUrl.searchParams;
    const { page, limit } = parsePagination(sp);
    const customerId = sp.get("customerId") ?? undefined;
    if (customerId) assertObjectId(customerId, "customer ID");
    const status = (sp.get("status") as InvoiceStatus | "all" | null) ?? undefined;
    const q = sp.get("q") ?? undefined;
    const data = await listInvoices({ status, customerId, q, page, limit });
    return jsonSuccess(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectDb();
    const body = await req.json();
    const input = createInvoiceSchema.parse(body);
    const invoice = await createInvoice(input);
    return jsonSuccess(invoice, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
