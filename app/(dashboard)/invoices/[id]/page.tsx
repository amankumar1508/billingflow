import { notFound } from "next/navigation";
import { connectDb } from "@/lib/db/mongodb";
import { isValidObjectId } from "@/lib/utils/api";
import { getInvoiceById } from "@/services/invoice.service";
import { InvoiceDetailClient } from "@/components/invoices/invoice-detail-client";

export default async function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!isValidObjectId(id)) notFound();

  await connectDb();
  let data;
  try {
    data = await getInvoiceById(id);
  } catch {
    notFound();
  }

  return (
    <InvoiceDetailClient
      initialInvoice={JSON.parse(JSON.stringify(data.invoice))}
      initialPayments={JSON.parse(JSON.stringify(data.payments))}
    />
  );
}

