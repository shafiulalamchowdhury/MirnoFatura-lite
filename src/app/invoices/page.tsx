import { listInvoices } from "@/lib/db/invoices";
import { listProfiles } from "@/lib/db/profiles";
import { getActiveProfileId } from "@/lib/active-profile";
import { InvoicesArchive } from "@/components/InvoicesArchive";

export const dynamic = "force-dynamic";

export default async function InvoicesPage() {
  const profiles = listProfiles();
  const activeProfileId = await getActiveProfileId(profiles);
  const invoices = listInvoices({
    profileId: activeProfileId === "all" ? undefined : activeProfileId,
  });

  return (
    <InvoicesArchive
      key={activeProfileId}
      initialInvoices={invoices}
      profiles={profiles}
      initialProfileId={activeProfileId}
    />
  );
}
