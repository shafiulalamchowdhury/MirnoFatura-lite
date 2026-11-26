import { listClients } from "@/lib/db/clients";
import { listProfiles } from "@/lib/db/profiles";
import { ClientsManager } from "@/components/ClientsManager";

export const dynamic = "force-dynamic";

export default function ClientsPage() {
  const clients = listClients();
  const profiles = listProfiles();
  return <ClientsManager initialClients={clients} profiles={profiles} />;
}
