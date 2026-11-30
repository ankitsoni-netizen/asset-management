import assert from "node:assert/strict";
import { test } from "node:test";
import {
  bearerToken,
  holderEmail,
  mapHolderAssets,
  mapHolderParking,
  tokenMatches,
} from "./holder-read";

test("reads a bearer token and ignores other authorization schemes", () => {
  assert.equal(bearerToken("Bearer desk-token"), "desk-token");
  assert.equal(bearerToken("bearer   desk-token  "), "desk-token");
  assert.equal(bearerToken("Basic desk-token"), "");
  assert.equal(bearerToken(null), "");
});

test("compares the read token without accepting a different length or value", () => {
  assert.equal(tokenMatches("desk-token", "desk-token"), true);
  assert.equal(tokenMatches("desk-token", "other-token"), false);
  assert.equal(tokenMatches("desk-token", "desk-token-extra"), false);
  assert.equal(tokenMatches("", "desk-token"), false);
  assert.equal(tokenMatches("desk-token", ""), false);
});

test("lowercases any email and treats a missing email as absent", () => {
  assert.equal(holderEmail("  Work@Cloutflow.com "), "work@cloutflow.com");
  assert.equal(holderEmail("person@thestage.club"), "person@thestage.club");
  assert.equal(holderEmail("Work@Gmail.com"), "work@gmail.com");
  assert.equal(holderEmail("   "), null);
  assert.equal(holderEmail(""), null);
  assert.equal(holderEmail(null), null);
});

test("maps current equipment and drops rows that have no asset", () => {
  const assets = mapHolderAssets([
    {
      allocated_at: "2026-11-02T00:00:00.000Z",
      assets: {
        uid: "CF-AST-000010",
        brand: "Apple",
        model: "MacBook",
        serial_number: "SN-10",
        asset_types: [{ name: "Laptop" }],
      },
    },
    { allocated_at: "2026-11-01T00:00:00.000Z", assets: null },
    {
      allocated_at: "2026-10-01T00:00:00.000Z",
      assets: [{ uid: "CF-AST-000002", brand: null, model: null, serial_number: null, asset_types: { name: " " } }],
    },
  ]);

  assert.deepEqual(assets, [
    {
      uid: "CF-AST-000002",
      assetType: null,
      brand: null,
      model: null,
      serialNumber: null,
      allocatedAt: "2026-10-01",
    },
    {
      uid: "CF-AST-000010",
      assetType: "Laptop",
      brand: "Apple",
      model: "MacBook",
      serialNumber: "SN-10",
      allocatedAt: "2026-11-02",
    },
  ]);
});

test("maps current parking allocations", () => {
  const parking = mapHolderParking([
    {
      allocated_at: "2026-11-03T00:00:00.000Z",
      vehicle_numbers: ["HR26AB1234", "  ", 12],
      parking_spots: { parking_type: "basement_1", slot_number: "B1-12" },
    },
    {
      allocated_at: null,
      vehicle_numbers: null,
      parking_spots: [{ parking_type: " ", slot_number: null }],
    },
    {
      allocated_at: "2026-11-01T20:30:00.000Z",
      vehicle_numbers: ["MH01AB1234"],
      parking_spots: { parking_type: "valet", slot_number: null },
    },
  ]);

  assert.deepEqual(parking, [
    {
      parkingType: null,
      slotNumber: null,
      vehicleNumbers: [],
      allocatedAt: null,
    },
    {
      parkingType: "basement_1",
      slotNumber: "B1-12",
      vehicleNumbers: ["HR26AB1234"],
      allocatedAt: "2026-11-03",
    },
    {
      parkingType: "valet",
      slotNumber: null,
      vehicleNumbers: ["MH01AB1234"],
      allocatedAt: "2026-11-02",
    },
  ]);
});
