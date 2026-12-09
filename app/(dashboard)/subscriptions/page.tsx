import { connectDb } from "@/lib/db/mongodb";
import { CustomerModel } from "@/models";
import { listPricingPlans } from "@/services/product.service";
import { listSubscriptions } from "@/services/subscription.service";
import { SubscriptionsClient } from "@/components/subscriptions/subscriptions-client";

export default async function SubscriptionsPage() {
  await connectDb();
  const [subData, customers, allPlans] = await Promise.all([
    listSubscriptions({ limit: 50 }),
    CustomerModel.find({ isArchived: false }).sort({ name: 1 }).lean(),
    listPricingPlans({ status: "active" }),
  ]);

  const activePlans = allPlans.filter((p) => {
    const prod = p.productId as unknown as { status?: string } | null;
    return prod?.status === "active";
  });

  return (
    <SubscriptionsClient
      initialSubscriptions={JSON.parse(JSON.stringify(subData.items))}
      customers={JSON.parse(JSON.stringify(customers))}
      plans={JSON.parse(JSON.stringify(activePlans))}
    />
  );
}
