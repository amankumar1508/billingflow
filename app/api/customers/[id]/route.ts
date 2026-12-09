import { NextRequest } from "next/server";
import { connectDb } from "@/lib/db/mongodb";
import { assertObjectId, handleApiError, jsonSuccess } from "@/lib/utils/api";
import { updateCustomerSchema } from "@/lib/validations/customer";
import {
  deleteCustomerSafely,
  getCustomerProfile,
  updateCustomer,
} from "@/services/customer.service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await connectDb();
    const { id } = await context.params;
    assertObjectId(id, "customer ID");
    const profile = await getCustomerProfile(id);
    return jsonSuccess(profile);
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
    assertObjectId(id, "customer ID");
    const body = await req.json();
    const input = updateCustomerSchema.parse(body);
    const updated = await updateCustomer(id, input);
    return jsonSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await connectDb();
    const { id } = await context.params;
    assertObjectId(id, "customer ID");
    const result = await deleteCustomerSafely(id);
    return jsonSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}
