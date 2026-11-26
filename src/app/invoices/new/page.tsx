import { listProfiles } from "@/lib/db/profiles";
import { listClients } from "@/lib/db/clients";
import { getActiveProfileId } from "@/lib/active-profile";
import { InvoiceBuilder } from "@/components/InvoiceBuilder";

export const dynamic = "force-dynamic";

export default async function NewInvoicePage({
  searchParams,
}: {
  searchParams: Promise<{ profileId?: string; clientId?: string }>;
}) {
  const { profileId, clientId } = await searchParams;
  const profiles = listProfiles();
  const clients = listClients();
  const activeProfileId = await getActiveProfileId(profiles, profileId);

  return (
    <InvoiceBuilder
      profiles={profiles}
      clients={clients}
      initialProfileId={activeProfileId === "all" ? undefined : activeProfileId}
      initialClientId={clientId}
    />
  );
}
