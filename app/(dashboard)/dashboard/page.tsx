import { connectDb } from "@/lib/db/mongodb";
import {
  getAnalyticsOverview,
  getRevenueTrends,
  getSubscriptionAnalytics,
} from "@/services/analytics.service";
import { DashboardClient } from "@/components/dashboard/dashboard-client";

export default async function DashboardPage() {
  await connectDb();
  const [overview, revenue, subAnalytics] = await Promise.all([
    getAnalyticsOverview(),
    getRevenueTrends(),
    getSubscriptionAnalytics(),
  ]);

  // Serialize Mongoose ObjectIds/Dates cleanly for Client Component props
  return (
    <DashboardClient
      initialOverview={JSON.parse(JSON.stringify(overview))}
      initialRevenue={JSON.parse(JSON.stringify(revenue))}
      initialSubAnalytics={JSON.parse(JSON.stringify(subAnalytics))}
    />
  );
}
