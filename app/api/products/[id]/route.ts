import { NextRequest } from "next/server";
import { connectDb } from "@/lib/db/mongodb";
import { assertObjectId, handleApiError, jsonSuccess } from "@/lib/utils/api";
import { updateProductSchema } from "@/lib/validations/product";
import {
  deleteOrArchiveProduct,
  getProductById,
  updateProduct,
} from "@/services/product.service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await connectDb();
    const { id } = await context.params;
    assertObjectId(id, "product ID");
    const product = await getProductById(id);
    return jsonSuccess(product);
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
    assertObjectId(id, "product ID");
    const body = await req.json();
    const input = updateProductSchema.parse(body);
    const updated = await updateProduct(id, input);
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
    assertObjectId(id, "product ID");
    const result = await deleteOrArchiveProduct(id);
    return jsonSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}
