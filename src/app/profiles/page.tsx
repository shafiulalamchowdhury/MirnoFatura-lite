import { listProfiles } from "@/lib/db/profiles";
import { ProfilesManager } from "@/components/ProfilesManager";

export const dynamic = "force-dynamic";

export default function ProfilesPage() {
  const profiles = listProfiles(true);
  return <ProfilesManager initialProfiles={profiles} />;
}
