import { NextResponse } from "next/server";
import { getInvoiceById } from "@/lib/db/invoices";
import { renderInvoiceHtml } from "@/lib/pdf/render-invoice-html";
import { htmlToPdfBuffer } from "@/lib/pdf/chromium";

export const dynamic = "force-dynamic";

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]+/g, "_");
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const detail = getInvoiceById(id);
    if (!detail) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    const html = await renderInvoiceHtml(detail);
    const pdfBuffer = await htmlToPdfBuffer(html);

    const url = new URL(request.url);
    const disposition =
      url.searchParams.get("disposition") === "inline"
        ? "inline"
        : "attachment";
    const filename = `${sanitizeFilename(detail.invoice.invoice_number)}.pdf`;

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${disposition}; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to generate PDF";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
