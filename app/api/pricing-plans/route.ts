import { NextRequest } from "next/server";
import { connectDb } from "@/lib/db/mongodb";
import { assertObjectId, handleApiError, jsonSuccess } from "@/lib/utils/api";
import { createPricingPlanSchema } from "@/lib/validations/product";
import { createPricingPlan, listPricingPlans } from "@/services/product.service";

export async function GET(req: NextRequest) {
  try {
    await connectDb();
    const sp = req.nextUrl.searchParams;
    const productId = sp.get("productId") ?? undefined;
    if (productId) assertObjectId(productId, "product ID");
    const status = (sp.get("status") as "active" | "inactive" | null) ?? undefined;
    const plans = await listPricingPlans({ productId, status });
    return jsonSuccess(plans);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectDb();
    const body = await req.json();
    const input = createPricingPlanSchema.parse(body);
    const plan = await createPricingPlan(input);
    return jsonSuccess(plan, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
