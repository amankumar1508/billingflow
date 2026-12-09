import { NextRequest } from "next/server";
import { connectDb } from "@/lib/db/mongodb";
import { handleApiError, jsonSuccess } from "@/lib/utils/api";
import { getRevenueTrends } from "@/services/analytics.service";

export async function GET(req: NextRequest) {
  try {
    await connectDb();
    const sp = req.nextUrl.searchParams;
    const data = await getRevenueTrends({
      from: sp.get("from") ?? undefined,
      to: sp.get("to") ?? undefined,
    });
    return jsonSuccess(data);
  } catch (error) {
    return handleApiError(error);
  }
}
