import { NextResponse } from "next/server";
import { getDatabaseHealth } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const health = getDatabaseHealth();
    return NextResponse.json(health, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to initialize database";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
