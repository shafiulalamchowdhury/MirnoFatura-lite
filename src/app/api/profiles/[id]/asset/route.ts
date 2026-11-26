import { NextResponse } from "next/server";
import { getProfileById, updateProfileAsset } from "@/lib/db/profiles";
import { saveAssetFile, type AssetKind } from "@/lib/storage";

export const dynamic = "force-dynamic";

function parseKind(value: string | null): AssetKind | null {
  if (value === "logo" || value === "logos") return "logos";
  if (value === "stamp" || value === "stamps") return "stamps";
  return null;
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const existing = getProfileById(id);
    if (!existing) {
      return NextResponse.json({ error: "Profile not found" }, { status: 404 });
    }

    const formData = await request.formData();
    const kindValue = formData.get("kind");
    const kind = parseKind(typeof kindValue === "string" ? kindValue : null);
    if (!kind) {
      return NextResponse.json(
        { error: "Asset kind must be 'logo' or 'stamp'." },
        { status: 400 }
      );
    }

    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Image file is required." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const relativePath = saveAssetFile(kind, buffer, file.type);
    const profile = updateProfileAsset(id, kind, relativePath);

    return NextResponse.json({ profile, assetPath: relativePath });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to upload asset";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const url = new URL(request.url);
  const kind = parseKind(url.searchParams.get("kind"));

  if (!kind) {
    return NextResponse.json(
      { error: "Query parameter ?kind=logo or ?kind=stamp is required." },
      { status: 400 }
    );
  }

  const profile = updateProfileAsset(id, kind, null);
  if (!profile) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }

  return NextResponse.json({ profile });
}
