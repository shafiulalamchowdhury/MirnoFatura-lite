import { NextResponse } from "next/server";
import { restoreBackupBundle } from "@/lib/backup";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const result = restoreBackupBundle(body);
    return NextResponse.json({ ok: true, ...result }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to restore backup";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
