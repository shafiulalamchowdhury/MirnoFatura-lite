import { NextResponse } from "next/server";
import {
  deleteInvoice,
  getInvoiceById,
  updateInvoice,
  updateInvoiceStatus,
} from "@/lib/db/invoices";
import { invoiceInputSchema } from "@/lib/validation";
import type { InvoiceStatus } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const detail = getInvoiceById(id);
  if (!detail) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }
  return NextResponse.json(detail);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();

    if (body && body.action === "update_status") {
      const allowed: InvoiceStatus[] = [
        "draft",
        "issued",
        "paid",
        "partially_paid",
        "cancelled",
      ];
      if (!allowed.includes(body.status)) {
        return NextResponse.json(
          { error: "Invalid invoice status." },
          { status: 400 }
        );
      }
      const requestedPaid =
        typeof body.amount_paid === "number" && Number.isFinite(body.amount_paid)
          ? body.amount_paid
          : undefined;
      const updated = updateInvoiceStatus(id, body.status, requestedPaid);
      if (!updated) {
        return NextResponse.json(
          { error: "Invoice not found" },
          { status: 404 }
        );
      }
      return NextResponse.json({ invoice: updated });
    }

    const parsed = invoiceInputSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const detail = updateInvoice(id, parsed.data);
    if (!detail) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    return NextResponse.json(detail);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to update invoice";
    const status = message.includes("UNIQUE constraint") ? 409 : 500;
    return NextResponse.json(
      {
        error: message.includes("UNIQUE constraint")
          ? "An invoice with this number already exists for this profile."
          : message,
      },
      { status }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const deleted = deleteInvoice(id);
  if (!deleted) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }
  return NextResponse.json({ deleted: true });
}
