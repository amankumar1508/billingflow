import { NextRequest } from "next/server";
import { connectDb } from "@/lib/db/mongodb";
import { assertObjectId, handleApiError, jsonSuccess } from "@/lib/utils/api";
import { updatePricingPlanSchema } from "@/lib/validations/product";
import { deletePricingPlan, updatePricingPlan } from "@/services/product.service";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await connectDb();
    const { id } = await context.params;
    assertObjectId(id, "pricing plan ID");
    const body = await req.json();
    const input = updatePricingPlanSchema.parse(body);
    const updated = await updatePricingPlan(id, input);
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
    assertObjectId(id, "pricing plan ID");
    const result = await deletePricingPlan(id);
    return jsonSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}
