import { createHash, timingSafeEqual } from "node:crypto";
import { normalizeEmail } from "./constants";
import { one } from "./mappers";
import { compareAssetUids } from "./uid";

const ALLOCATION_TIME_ZONE = "Asia/Kolkata";

export function bearerToken(header: string | null | undefined) {
  const value = header?.trim() ?? "";
  return /^bearer\s+/i.test(value) ? value.replace(/^bearer\s+/i, "").trim() : "";
}

export function tokenMatches(token: string, expected: string) {
  if (!token || !expected) return false;
  const left = createHash("sha256").update(token).digest();
  const right = createHash("sha256").update(expected).digest();
  return timingSafeEqual(left, right);
}

export function holderEmail(raw: string | null | undefined) {
  const email = normalizeEmail(raw);
  return email || null;
}

export function allocationDate(value: string | null | undefined) {
  if (!value?.trim()) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: ALLOCATION_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  const day = parts.find((part) => part.type === "day")?.value ?? "";
  return year && month && day ? `${year}-${month}-${day}` : null;
}

function storedText(value: string | null | undefined) {
  const text = value?.trim() ?? "";
  return text || null;
}

export type HolderAsset = {
  uid: string;
  assetType: string | null;
  brand: string | null;
  model: string | null;
  serialNumber: string | null;
  allocatedAt: string | null;
};

export type HolderParking = {
  parkingType: string | null;
  slotNumber: string | null;
  vehicleNumbers: string[];
  allocatedAt: string | null;
};

type AssetJoin = {
  uid?: string | null;
  brand?: string | null;
  model?: string | null;
  serial_number?: string | null;
  asset_types?: { name?: string | null } | { name?: string | null }[] | null;
};

type AllocationJoin = {
  allocated_at?: string | null;
  assets?: AssetJoin | AssetJoin[] | null;
};

type ParkingJoin = {
  allocated_at?: string | null;
  vehicle_numbers?: unknown;
  parking_spots?:
    | { parking_type?: string | null; slot_number?: string | null }
    | { parking_type?: string | null; slot_number?: string | null }[]
    | null;
};

export function mapHolderAssets(rows: AllocationJoin[]): HolderAsset[] {
  return rows
    .flatMap((row) => {
      const asset = one(row.assets);
      const uid = asset?.uid?.trim();
      if (!uid) return [];
      const type = one(asset?.asset_types);
      return [{
        uid,
        assetType: storedText(type?.name),
        brand: asset?.brand ?? null,
        model: asset?.model ?? null,
        serialNumber: asset?.serial_number ?? null,
        allocatedAt: allocationDate(row.allocated_at),
      }];
    })
    .sort((a, b) => compareAssetUids(a.uid, b.uid));
}

export function mapHolderParking(rows: ParkingJoin[]): HolderParking[] {
  return rows
    .map((row) => {
      const spot = one(row.parking_spots);
      const vehicles = Array.isArray(row.vehicle_numbers)
        ? row.vehicle_numbers.filter((value): value is string => typeof value === "string" && value.trim().length > 0)
        : [];
      return {
        parkingType: storedText(spot?.parking_type),
        slotNumber: spot?.slot_number ?? null,
        vehicleNumbers: vehicles,
        allocatedAt: allocationDate(row.allocated_at),
      };
    })
    .sort((a, b) => {
      const byType = (a.parkingType ?? "").localeCompare(b.parkingType ?? "");
      if (byType !== 0) return byType;
      return (a.slotNumber ?? "").localeCompare(b.slotNumber ?? "", undefined, { numeric: true });
    });
}
