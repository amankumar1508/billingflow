import { connectDb } from "@/lib/db/mongodb";
import { CustomerModel } from "@/models";
import { listInvoices } from "@/services/invoice.service";
import { InvoicesClient } from "@/components/invoices/invoices-client";

export default async function InvoicesPage() {
  await connectDb();
  const [invoiceData, customers] = await Promise.all([
    listInvoices({ limit: 50 }),
    CustomerModel.find({ isArchived: false }).sort({ name: 1 }).lean(),
  ]);

  return (
    <InvoicesClient
      initialInvoices={JSON.parse(JSON.stringify(invoiceData.items))}
      customers={JSON.parse(JSON.stringify(customers))}
    />
  );
}

