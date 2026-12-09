import { NextRequest } from "next/server";
import { connectDb } from "@/lib/db/mongodb";
import { assertObjectId, handleApiError, jsonSuccess } from "@/lib/utils/api";
import { subscriptionActionSchema } from "@/lib/validations/subscription";
import { transitionSubscription } from "@/services/subscription.service";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await connectDb();
    const { id } = await context.params;
    assertObjectId(id, "subscription ID");
    const raw = await req.text();
    const body = raw ? subscriptionActionSchema.parse(JSON.parse(raw)) : {};
    const updated = await transitionSubscription(id, "cancelled", body.note);
    return jsonSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
