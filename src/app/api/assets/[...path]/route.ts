import fs from "node:fs";
import { NextResponse } from "next/server";
import { getMimeTypeForPath, resolveAssetFilePath } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path: segments } = await context.params;
  if (!segments || segments.length === 0) {
    return NextResponse.json({ error: "Asset path required" }, { status: 400 });
  }

  const relativePath = segments.join("/");
  const filePath = resolveAssetFilePath(relativePath);
  if (!filePath) {
    return NextResponse.json({ error: "Asset not found" }, { status: 404 });
  }

  const buffer = fs.readFileSync(filePath);
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": getMimeTypeForPath(filePath),
      "Cache-Control": "private, max-age=3600",
    },
  });
}
