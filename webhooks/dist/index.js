"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.ts
var index_exports = {};
__export(index_exports, {
  computeSignature: () => computeSignature,
  deleteWebhook: () => deleteWebhook,
  listDeliveries: () => listDeliveries,
  listWebhooks: () => listWebhooks,
  registerWebhook: () => registerWebhook,
  replayDelivery: () => replayDelivery,
  updateWebhook: () => updateWebhook,
  verifyWebhook: () => verifyWebhook
});
module.exports = __toCommonJS(index_exports);

// src/verify.ts
var import_node_crypto = require("crypto");
var import_node_buffer = require("buffer");
var DEFAULT_TOLERANCE = 300;
function computeSignature(secret, timestamp, payload) {
  const body = typeof payload === "string" ? payload : payload.toString("utf8");
  return (0, import_node_crypto.createHmac)("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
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
    sigBuf = import_node_buffer.Buffer.from(signature, "hex");
    expBuf = import_node_buffer.Buffer.from(expected, "hex");
  } catch {
    return { valid: false, error: "Signature mismatch" };
  }
  if (sigBuf.length !== expBuf.length || !(0, import_node_crypto.timingSafeEqual)(sigBuf, expBuf)) {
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
var import_core = require("@prudra/core");
async function registerWebhook(options) {
  const client = new import_core.PrudraClient((0, import_core.getConfig)());
  return client.post("/webhooks", options);
}
async function listWebhooks() {
  const client = new import_core.PrudraClient((0, import_core.getConfig)());
  return client.get("/webhooks");
}
async function updateWebhook(webhookId, options) {
  const client = new import_core.PrudraClient((0, import_core.getConfig)());
  return client.patch(`/webhooks/${webhookId}`, options);
}
async function deleteWebhook(webhookId) {
  const client = new import_core.PrudraClient((0, import_core.getConfig)());
  await client.delete(`/webhooks/${webhookId}`);
}
async function listDeliveries(webhookId, options) {
  const client = new import_core.PrudraClient((0, import_core.getConfig)());
  const params = new URLSearchParams();
  if (options?.status) params.set("status", options.status);
  if (options?.limit !== void 0) params.set("limit", String(options.limit));
  if (options?.offset !== void 0) params.set("offset", String(options.offset));
  const qs = params.toString();
  const path = `/webhooks/${webhookId}/deliveries${qs ? `?${qs}` : ""}`;
  return client.get(path);
}
async function replayDelivery(webhookId, deliveryId) {
  const client = new import_core.PrudraClient((0, import_core.getConfig)());
  await client.post(`/webhooks/${webhookId}/replay/${deliveryId}`);
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  computeSignature,
  deleteWebhook,
  listDeliveries,
  listWebhooks,
  registerWebhook,
  replayDelivery,
  updateWebhook,
  verifyWebhook
});
