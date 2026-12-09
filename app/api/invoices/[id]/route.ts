import { NextRequest } from "next/server";
import { connectDb } from "@/lib/db/mongodb";
import { assertObjectId, handleApiError, jsonSuccess } from "@/lib/utils/api";
import { updateInvoiceSchema } from "@/lib/validations/invoice";
import { getInvoiceById, updateInvoice } from "@/services/invoice.service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await connectDb();
    const { id } = await context.params;
    assertObjectId(id, "invoice ID");
    const data = await getInvoiceById(id);
    return jsonSuccess(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await connectDb();
    const { id } = await context.params;
    assertObjectId(id, "invoice ID");
    const body = await req.json();
    const input = updateInvoiceSchema.parse(body);
    const updated = await updateInvoice(id, input);
    return jsonSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
