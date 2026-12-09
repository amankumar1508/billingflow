import { connectDb } from "@/lib/db/mongodb";
import { listCustomers } from "@/services/customer.service";
import { CustomersClient } from "@/components/customers/customers-client";

export default async function CustomersPage() {
  await connectDb();
  const initialData = await listCustomers({ page: 1, limit: 15 });

  return <CustomersClient initialData={JSON.parse(JSON.stringify(initialData))} />;
}
