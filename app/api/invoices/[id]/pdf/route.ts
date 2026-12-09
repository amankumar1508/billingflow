import { NextRequest, NextResponse } from "next/server";
import { connectDb } from "@/lib/db/mongodb";
import { generateInvoicePdfBuffer } from "@/lib/pdf/invoice-pdf";
import { assertObjectId, handleApiError } from "@/lib/utils/api";
import { getInvoiceById } from "@/services/invoice.service";

export const runtime = "nodejs";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await connectDb();
    const { id } = await context.params;
    assertObjectId(id, "invoice ID");
    const { invoice } = await getInvoiceById(id);
    const pdfBuffer = await generateInvoicePdfBuffer(invoice);
    const download = req.nextUrl.searchParams.get("download") === "true";

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${invoice.invoiceNumber}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
