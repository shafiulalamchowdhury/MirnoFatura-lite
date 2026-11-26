import { cookies } from "next/headers";
import type { ProfileRow } from "@/lib/db/schema";

export const ACTIVE_PROFILE_COOKIE = "mirnofatura_profile";

export async function getActiveProfileId(
  profiles: ProfileRow[],
  queryProfileId?: string
): Promise<string> {
  if (queryProfileId === "all") return "all";
  if (queryProfileId && profiles.some((p) => p.id === queryProfileId)) {
    return queryProfileId;
  }

  const cookieStore = await cookies();
  const cookieVal = cookieStore.get(ACTIVE_PROFILE_COOKIE)?.value;
  if (cookieVal === "all") return "all";
  if (cookieVal && profiles.some((p) => p.id === cookieVal)) {
    return cookieVal;
  }

  return "all";
}
