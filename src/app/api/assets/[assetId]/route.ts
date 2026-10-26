import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth-helpers";
import { parseAssetActive } from "@/lib/constants";
import { collectImages, registerAssetImages, saveAssetImages } from "@/lib/media";
import { findAssetTypeById, getAssetById, updateAsset } from "@/lib/queries";

const fields = z.object({
  assetTypeId: z.string().min(1),
  brand: z.string().trim().min(1),
  model: z.string().trim().min(1),
  serialNumber: z.string().trim().min(1),
  notes: z.string().trim().optional(),
  active: z.boolean(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ assetId: string }> },
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { assetId } = await context.params;
  if (!assetId) {
    return NextResponse.json({ error: "Asset is required." }, { status: 400 });
  }

  const existing = await getAssetById(assetId);
  if (!existing) {
    return NextResponse.json({ error: "Asset was not found." }, { status: 404 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "The photos are too large to upload. Remove a few or take smaller photos, then try again." },
      { status: 413 },
    );
  }
  const parsed = fields.safeParse({
    assetTypeId: formData.get("assetTypeId"),
    brand: String(formData.get("brand") ?? ""),
    model: String(formData.get("model") ?? ""),
    serialNumber: String(formData.get("serialNumber") ?? ""),
    notes: String(formData.get("notes") ?? "") || undefined,
    active: parseAssetActive(formData.get("active"), existing.active),
  });

  if (!parsed.success) {
    return NextResponse.json({ error: "Enter brand, model, and serial number." }, { status: 400 });
  }

  const assetType = await findAssetTypeById(parsed.data.assetTypeId);
  if (!assetType) {
    return NextResponse.json({ error: "Selected asset type was not found." }, { status: 404 });
  }

  let result: Awaited<ReturnType<typeof updateAsset>>;
  try {
    result = await updateAsset(admin.supabase, assetId, parsed.data);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to update this asset.";
    const status = /not found/i.test(message) ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }

  const images = collectImages(formData);
  if (images.length) {
    try {
      const savedImages = await saveAssetImages(admin.supabase, result.id, images);
      if (savedImages.length) {
        await registerAssetImages(admin.supabase, result.id, savedImages);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to save photos.";
      const tooLarge = /entity too large|payload too large|maximum allowed size|413/i.test(message);
      return NextResponse.json(
        {
          error: tooLarge
            ? "The asset was saved, but the photos were too large to upload. Add smaller photos and try again."
            : `The asset was saved, but the photos could not be uploaded. ${message}`,
        },
        { status: 400 },
      );
    }
  }

  return NextResponse.json({
    uid: result.uid,
    assetId: result.id,
    assetType: result.assetType.name,
    status: result.status,
  });
}
