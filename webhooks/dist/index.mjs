// src/verify.ts
import { createHmac, timingSafeEqual } from "crypto";
import { Buffer } from "buffer";
var DEFAULT_TOLERANCE = 300;
function computeSignature(secret, timestamp, payload) {
  const body = typeof payload === "string" ? payload : payload.toString("utf8");
  return createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
}
function verifyWebhook(options) {
  const { payload, signature, timestamp, secret, tolerance } = options;
  if (!signature || signature.length === 0) {
    return { valid: false, error: "Signature header is empty" };
  }
  const ts = parseInt(timestamp, 10);
  if (isNaN(ts)) {
    return { valid: false, error: "Invalid timestamp" };
  }
  const now = Math.floor(Date.now() / 1e3);
  if (Math.abs(now - ts) > (tolerance ?? DEFAULT_TOLERANCE)) {
    return { valid: false, error: "Payload timestamp too old" };
  }
  const expected = computeSignature(secret, timestamp, payload);
  let sigBuf;
  let expBuf;
  try {
    sigBuf = Buffer.from(signature, "hex");
    expBuf = Buffer.from(expected, "hex");
  } catch {
    return { valid: false, error: "Signature mismatch" };
  }
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return { valid: false, error: "Signature mismatch" };
  }
  const bodyStr = typeof payload === "string" ? payload : payload.toString("utf8");
  let parsed;
  try {
    parsed = JSON.parse(bodyStr);
  } catch {
    return { valid: false, error: "Invalid JSON" };
  }
  const event = parsed;
  return { valid: true, event };
}

// src/webhook.service.ts
import { getConfig, PrudraClient } from "@prudra/core";
async function registerWebhook(options) {
  const client = new PrudraClient(getConfig());
  return client.post("/webhooks", options);
}
async function listWebhooks() {
  const client = new PrudraClient(getConfig());
  return client.get("/webhooks");
}
async function updateWebhook(webhookId, options) {
  const client = new PrudraClient(getConfig());
  return client.patch(`/webhooks/${webhookId}`, options);
}
async function deleteWebhook(webhookId) {
  const client = new PrudraClient(getConfig());
  await client.delete(`/webhooks/${webhookId}`);
}
async function listDeliveries(webhookId, options) {
  const client = new PrudraClient(getConfig());
  const params = new URLSearchParams();
  if (options?.status) params.set("status", options.status);
  if (options?.limit !== void 0) params.set("limit", String(options.limit));
  if (options?.offset !== void 0) params.set("offset", String(options.offset));
  const qs = params.toString();
  const path = `/webhooks/${webhookId}/deliveries${qs ? `?${qs}` : ""}`;
  return client.get(path);
}
async function replayDelivery(webhookId, deliveryId) {
  const client = new PrudraClient(getConfig());
  await client.post(`/webhooks/${webhookId}/replay/${deliveryId}`);
}
export {
  computeSignature,
  deleteWebhook,
  listDeliveries,
  listWebhooks,
  registerWebhook,
  replayDelivery,
  updateWebhook,
  verifyWebhook
};
