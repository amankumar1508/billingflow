import { connectDb } from "@/lib/db/mongodb";
import { handleApiError, jsonSuccess } from "@/lib/utils/api";
import { getSubscriptionAnalytics } from "@/services/analytics.service";

export async function GET() {
  try {
    await connectDb();
    const data = await getSubscriptionAnalytics();
    return jsonSuccess(data);
  } catch (error) {
    return handleApiError(error);
  }
}
