import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import {
  bearerToken,
  holderEmail,
  mapHolderAssets,
  mapHolderParking,
  tokenMatches,
  type HolderAsset,
  type HolderParking,
} from "@/lib/holder-read";
import { getSupabaseUrl } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ASSET_SELECT = "allocated_at, assets!inner ( uid, brand, model, serial_number, asset_types ( name ) )";
const PARKING_SELECT = "allocated_at, vehicle_numbers, parking_spots!inner ( parking_type, slot_number )";

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function GET(request: Request) {
  const expected = process.env.ASSET_DESK_READ_TOKEN?.trim() ?? "";
  const token = bearerToken(request.headers.get("authorization"));
  if (!tokenMatches(token, expected)) {
    return json({ error: "Unauthorized" }, 401);
  }

  const email = holderEmail(new URL(request.url).searchParams.get("email"));
  if (!email) {
    return json({ error: "Email is required." }, 400);
  }

  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!key) {
    return json({ error: "Asset read is not configured." }, 503);
  }

  let supabase: ReturnType<typeof createClient>;
  try {
    supabase = createClient(getSupabaseUrl(), key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  } catch {
    return json({ error: "Asset read is not configured." }, 503);
  }

  const [assetResult, parkingResult] = await Promise.all([
    supabase.from("allocations").select(ASSET_SELECT).eq("is_current", true).eq("employee_email", email).limit(200),
    supabase
      .from("parking_allocations")
      .select(PARKING_SELECT)
      .eq("is_current", true)
      .eq("employee_email", email)
      .limit(200),
  ]);

  if (assetResult.error || parkingResult.error) {
    console.error(
      "Holder allocation read failed:",
      assetResult.error?.message ?? parkingResult.error?.message,
    );
    return json({ error: "Allocations could not be read." }, 500);
  }

  const assets: HolderAsset[] = mapHolderAssets(assetResult.data ?? []);
  const parking: HolderParking[] = mapHolderParking(parkingResult.data ?? []);
  return json({ assets, parking });
}
