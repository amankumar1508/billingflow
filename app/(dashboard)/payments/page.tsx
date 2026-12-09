import { connectDb } from "@/lib/db/mongodb";
import { InvoiceModel } from "@/models";
import { listPayments } from "@/services/payment.service";
import { PaymentsClient } from "@/components/payments/payments-client";

export default async function PaymentsPage() {
  await connectDb();
  const [paymentData, unpaidInvoices] = await Promise.all([
    listPayments({ limit: 50 }),
    InvoiceModel.find({ status: { $ne: "draft" }, balanceDuePaise: { $gt: 0 } })
      .sort({ dueDate: 1 })
      .lean(),
  ]);

  return (
    <PaymentsClient
      initialPayments={JSON.parse(JSON.stringify(paymentData.items))}
      unpaidInvoices={JSON.parse(JSON.stringify(unpaidInvoices))}
    />
  );
}

