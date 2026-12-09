import { connectDb } from "@/lib/db/mongodb";
import { listProductsWithPlans } from "@/services/product.service";
import { ProductsClient } from "@/components/products/products-client";

export default async function ProductsPage() {
  await connectDb();
  const products = await listProductsWithPlans({ status: "all" });

  return <ProductsClient initialProducts={JSON.parse(JSON.stringify(products))} />;
}
