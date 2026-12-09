import { NextRequest } from "next/server";
import { connectDb } from "@/lib/db/mongodb";
import { handleApiError, jsonSuccess } from "@/lib/utils/api";
import { createProductSchema } from "@/lib/validations/product";
import type { ProductStatus } from "@/models";
import { createProduct, listProductsWithPlans } from "@/services/product.service";

export async function GET(req: NextRequest) {
  try {
    await connectDb();
    const sp = req.nextUrl.searchParams;
    const status = (sp.get("status") as ProductStatus | "all" | null) ?? undefined;
    const q = sp.get("q") ?? undefined;
    const products = await listProductsWithPlans({ status, q });
    return jsonSuccess(products);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectDb();
    const body = await req.json();
    const input = createProductSchema.parse(body);
    const product = await createProduct(input);
    return jsonSuccess(product, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
