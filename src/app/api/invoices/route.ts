import { NextResponse } from "next/server";
import { createInvoice, listInvoices } from "@/lib/db/invoices";
import { invoiceInputSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const profileId = url.searchParams.get("profileId") ?? undefined;
    const status = url.searchParams.get("status") ?? undefined;
    const search = url.searchParams.get("search") ?? undefined;
    const dateFrom = url.searchParams.get("dateFrom") ?? undefined;
    const dateTo = url.searchParams.get("dateTo") ?? undefined;

    const invoices = listInvoices({
      profileId,
      status,
      search,
      dateFrom,
      dateTo,
    });
    return NextResponse.json({ invoices });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load invoices";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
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

    const detail = createInvoice(parsed.data);
    return NextResponse.json(detail, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to create invoice";
    const status = message.includes("UNIQUE constraint")
      ? 409
      : message.includes("ZATCA TLV")
        ? 400
        : 500;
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
