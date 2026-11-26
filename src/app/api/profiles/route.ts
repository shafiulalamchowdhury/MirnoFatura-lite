import { NextResponse } from "next/server";
import { createProfile, listProfiles } from "@/lib/db/profiles";
import { profileInputSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const includeArchived = url.searchParams.get("includeArchived") === "true";
    const profiles = listProfiles(includeArchived);
    return NextResponse.json({ profiles });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load profiles";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = profileInputSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const profile = createProfile(parsed.data);
    return NextResponse.json({ profile }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to create profile";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
