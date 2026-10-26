import assert from "node:assert/strict";
import { test } from "node:test";
import { apiErrorMessage, readApiJson } from "./api-json";

test("readApiJson explains a plain-text payload-too-large response", async () => {
  const response = new Response("Request Entity Too Large", { status: 413, statusText: "Payload Too Large" });
  await assert.rejects(() => readApiJson(response), /photos are too large/i);
});

test("readApiJson returns parsed error payloads", async () => {
  const response = new Response(JSON.stringify({ error: "This QR code / UID is already in inventory." }), { status: 400 });
  const data = await readApiJson(response);
  assert.equal(apiErrorMessage(data, "fallback"), "This QR code / UID is already in inventory.");
});
