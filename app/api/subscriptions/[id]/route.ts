import { NextRequest } from "next/server";
import { connectDb } from "@/lib/db/mongodb";
import { assertObjectId, handleApiError, jsonSuccess } from "@/lib/utils/api";
import { updateSubscriptionPlanSchema } from "@/lib/validations/subscription";
import { changeSubscriptionPlan, getSubscriptionById } from "@/services/subscription.service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await connectDb();
    const { id } = await context.params;
    assertObjectId(id, "subscription ID");
    const sub = await getSubscriptionById(id);
    return jsonSuccess(sub);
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
    assertObjectId(id, "subscription ID");
    const body = await req.json();
    const input = updateSubscriptionPlanSchema.parse(body);
    const updated = await changeSubscriptionPlan(id, input);
    return jsonSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
