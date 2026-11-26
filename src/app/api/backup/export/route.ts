import { NextResponse } from "next/server";
import { createBackupBundle } from "@/lib/backup";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const bundle = createBackupBundle();
    const dateStamp = new Date().toISOString().slice(0, 10);
    const json = JSON.stringify(bundle, null, 2);

    return new NextResponse(json, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="mirnofatura-lite-backup-${dateStamp}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to create backup";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
