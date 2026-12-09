import { notFound } from "next/navigation";
import { connectDb } from "@/lib/db/mongodb";
import { isValidObjectId } from "@/lib/utils/api";
import { listPricingPlans } from "@/services/product.service";
import { getSubscriptionById } from "@/services/subscription.service";
import { SubscriptionDetailClient } from "@/components/subscriptions/subscription-detail-client";

export default async function SubscriptionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!isValidObjectId(id)) notFound();

  await connectDb();
  let sub;
  try {
    sub = await getSubscriptionById(id);
  } catch {
    notFound();
  }

  const allPlans = await listPricingPlans({ status: "active" });
  const activePlans = allPlans.filter((p) => {
    const prod = p.productId as unknown as { status?: string } | null;
    return prod?.status === "active";
  });

  return (
    <SubscriptionDetailClient
      subscription={JSON.parse(JSON.stringify(sub))}
      plans={JSON.parse(JSON.stringify(activePlans))}
    />
  );
}
