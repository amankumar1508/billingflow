import { NextRequest } from "next/server";
import { connectDb } from "@/lib/db/mongodb";
import type { SubscriptionStatus } from "@/lib/domain/transitions";
import { assertObjectId, handleApiError, jsonSuccess, parsePagination } from "@/lib/utils/api";
import { createSubscriptionSchema } from "@/lib/validations/subscription";
import { createSubscription, listSubscriptions } from "@/services/subscription.service";

export async function GET(req: NextRequest) {
  try {
    await connectDb();
    const sp = req.nextUrl.searchParams;
    const { page, limit } = parsePagination(sp);
    const customerId = sp.get("customerId") ?? undefined;
    if (customerId) assertObjectId(customerId, "customer ID");
    const status = (sp.get("status") as SubscriptionStatus | "all" | null) ?? undefined;
    const data = await listSubscriptions({ status, customerId, page, limit });
    return jsonSuccess(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectDb();
    const body = await req.json();
    const input = createSubscriptionSchema.parse(body);
    const sub = await createSubscription(input);
    return jsonSuccess(sub, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
