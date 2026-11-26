import { notFound } from "next/navigation";
import { getInvoiceById } from "@/lib/db/invoices";
import { listProfiles } from "@/lib/db/profiles";
import { listClients } from "@/lib/db/clients";
import { InvoiceBuilder } from "@/components/InvoiceBuilder";

export const dynamic = "force-dynamic";

export default async function EditInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const detail = getInvoiceById(id);

  if (!detail) {
    notFound();
  }

  const profiles = listProfiles();
  const clients = listClients();

  return (
    <InvoiceBuilder
      profiles={profiles}
      clients={clients}
      existingInvoice={detail.invoice}
      existingItems={detail.items}
    />
  );
}
