import { NextResponse } from "next/server";
import { duplicateInvoice } from "@/lib/db/invoices";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const duplicated = duplicateInvoice(id);
    if (!duplicated) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }
    return NextResponse.json(duplicated, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to duplicate invoice";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
