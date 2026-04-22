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
  getPaymentLog: () => getPaymentLog,
  getPaymentSummary: () => getPaymentSummary,
  getReceipt: () => getReceipt,
  listPaymentLogs: () => listPaymentLogs,
  normaliseSnapshot: () => normaliseSnapshot,
  parseChallenge: () => parseChallenge,
  parseMPPChallenge: () => parseMPPChallenge,
  parseX402Requirement: () => parseX402Requirement,
  payMiddleware: () => payMiddleware,
  submitRouteSnapshot: () => submitRouteSnapshot,
  verifyReceipt: () => verifyReceipt
});
module.exports = __toCommonJS(index_exports);

// src/payment.service.ts
var import_core = require("@prudra/core");
async function getReceipt(paymentId) {
  const client = new import_core.PrudraClient((0, import_core.getConfig)());
  const data = await client.get(`/payments/${paymentId}`);
  return {
    paymentId: data.id,
    protocol: data.protocol,
    amount: data.amount,
    txHash: data.txHash,
    receipt: data.receipt,
    network: data.network ?? "tempo:4217",
    vaultId: data.vaultId,
    settledAt: data.settledAt
  };
}
async function verifyReceipt(receipt) {
  const client = new import_core.PrudraClient((0, import_core.getConfig)());
  return client.post("/payments/verify", { receipt });
}
async function getPaymentLog(paymentLogId) {
  const client = new import_core.PrudraClient((0, import_core.getConfig)());
  return client.get(`/account/payment-logs/${paymentLogId}`);
}
async function listPaymentLogs(options) {
  const client = new import_core.PrudraClient((0, import_core.getConfig)());
  const params = new URLSearchParams();
  if (options?.routePath) params.set("routePath", options.routePath);
  if (options?.from) params.set("from", options.from);
  if (options?.to) params.set("to", options.to);
  if (options?.limit !== void 0) params.set("limit", String(options.limit));
  if (options?.offset !== void 0) params.set("offset", String(options.offset));
  if (options?.withSnapshot) params.set("withSnapshot", "true");
  const q = params.toString();
  const path = q ? `/account/payment-logs?${q}` : "/account/payment-logs";
  return client.get(path);
}
async function getPaymentSummary(options) {
  const client = new import_core.PrudraClient((0, import_core.getConfig)());
  const params = new URLSearchParams();
  if (options?.from) params.set("from", options.from);
  if (options?.to) params.set("to", options.to);
  const q = params.toString();
  const path = q ? `/account/payment-logs/summary?${q}` : "/account/payment-logs/summary";
  return client.get(path);
}

// src/challenge.ts
var import_node_buffer = require("buffer");
function padBase64(s) {
  const pad = s.length % 4;
  if (pad === 0) return s;
  return s + "=".repeat(4 - pad);
}
function decodeBase64Url(s) {
  const b64 = padBase64(s.replace(/-/g, "+").replace(/_/g, "/"));
  try {
    return import_node_buffer.Buffer.from(b64, "base64").toString("utf8");
  } catch {
    throw new Error("decode");
  }
}
function parseQuotedParams(input) {
  const out = {};
  const cleaned = input.replace(/\s+/g, " ").trim();
  const re = /(\w+)="([^"]*)"/g;
  let m;
  while ((m = re.exec(cleaned)) !== null) {
    const key = m[1];
    if (key !== void 0) {
      out[key] = m[2] ?? "";
    }
  }
  return out;
}
function parseMPPChallenge(headerValue) {
  if (!headerValue || typeof headerValue !== "string") return null;
  const trimmed = headerValue.trim();
  const schemeMatch = /^Payment\s+/i.exec(trimmed);
  if (!schemeMatch) return null;
  const afterScheme = trimmed.slice(schemeMatch[0].length);
  const params = parseQuotedParams(afterScheme);
  const { id, realm, method, intent, request } = params;
  if (!id || !realm || !method || !intent || !request) return null;
  if (intent !== "charge" && intent !== "session") return null;
  let decoded;
  try {
    decoded = decodeBase64Url(request);
  } catch {
    return null;
  }
  let parsed;
  try {
    parsed = JSON.parse(decoded);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return null;
  }
  const o = parsed;
  const amount = o["amount"];
  const currency = o["currency"];
  const recipient = o["recipient"];
  const chainId = o["chainId"];
  if (typeof amount !== "string" || typeof currency !== "string" || typeof recipient !== "string" || typeof chainId !== "number" || !Number.isFinite(chainId)) {
    return null;
  }
  return {
    id,
    realm,
    method,
    intent,
    request: { amount, currency, recipient, chainId },
    raw: headerValue
  };
}
function parseX402Requirement(headerValue) {
  if (headerValue === null || headerValue === void 0) return null;
  if (typeof headerValue !== "string" || headerValue.length === 0) return null;
  let json;
  try {
    json = import_node_buffer.Buffer.from(headerValue, "base64").toString("utf8");
  } catch {
    return null;
  }
  let o;
  try {
    o = JSON.parse(json);
  } catch {
    return null;
  }
  if (!o || typeof o !== "object" || Array.isArray(o)) return null;
  const rec = o;
  const price = rec["price"];
  const currency = rec["currency"];
  const network = rec["network"];
  if (typeof price !== "string" || typeof currency !== "string" || typeof network !== "string") {
    return null;
  }
  const desc = rec["description"];
  return {
    price,
    currency,
    network,
    description: typeof desc === "string" ? desc : null,
    raw: headerValue
  };
}
function getHeader(headers, name) {
  if (headers instanceof Headers) {
    return headers.get(name) ?? void 0;
  }
  const lower = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === lower) {
      if (Array.isArray(v)) return v.join(", ");
      return v;
    }
  }
  return void 0;
}
function parseChallenge(headers) {
  const wwwRaw = getHeader(headers, "www-authenticate");
  let mpp = null;
  if (wwwRaw) {
    const idx = wwwRaw.search(/\bPayment\s+/i);
    if (idx >= 0) {
      mpp = parseMPPChallenge(wwwRaw.slice(idx).trim());
    }
  }
  const x402Raw = getHeader(headers, "x-payment-requirements");
  const x402 = parseX402Requirement(x402Raw ?? null);
  return {
    x402,
    mpp,
    hasChallenge: x402 !== null || mpp !== null
  };
}

// src/registry.service.ts
var import_core2 = require("@prudra/core");
function extractHost(url) {
  try {
    return new URL(url).hostname;
  } catch {
    try {
      const stripped = url.replace(/^[a-z]+:\/\//i, "");
      const slash = stripped.indexOf("/");
      const hostPort = slash >= 0 ? stripped.slice(0, slash) : stripped;
      return hostPort.split(":")[0] ?? "";
    } catch {
      return "";
    }
  }
}
function joinHeaderValue(value) {
  return Array.isArray(value) ? value.join(", ") : value;
}
function inferHeaderValueType(value) {
  const v = joinHeaderValue(value);
  if (/^Bearer\s+.+/i.test(v)) return "Bearer <string>";
  if (/^Basic\s+.+/i.test(v)) return "Basic <string>";
  if (/^Bearer$/i.test(v)) return "Bearer <string>";
  if (/^-?\d+(\.\d+)?$/.test(v)) return "<number>";
  if (v === "true" || v === "false") return "<boolean>";
  return "<string>";
}
function normaliseHeaders(headers) {
  const out = [];
  for (const [name, rawVal] of Object.entries(headers)) {
    const value = joinHeaderValue(rawVal);
    out.push({
      name: name.toLowerCase(),
      valueType: inferHeaderValueType(rawVal)
    });
  }
  return out;
}
function inferQueryValueType(value) {
  if (/^-?\d+(\.\d+)?$/.test(value)) return "number";
  if (value === "true" || value === "false") return "boolean";
  return "string";
}
function normaliseQueryParams(url) {
  try {
    const u = new URL(url);
    const out = [];
    u.searchParams.forEach((val, key) => {
      out.push({ name: key, valueType: inferQueryValueType(val) });
    });
    return out;
  } catch {
    return [];
  }
}
function inferBodyValueType(value) {
  if (value === null) return "null";
  const t = typeof value;
  if (t === "string") return "string";
  if (t === "number") return "number";
  if (t === "boolean") return "boolean";
  if (Array.isArray(value)) return "array";
  if (t === "object") return "object";
  return "string";
}
function safeBody(body) {
  if (body && typeof body === "object" && !Array.isArray(body)) {
    return body;
  }
  return {};
}
function normaliseBodyParams(body) {
  const out = [];
  for (const [name, value] of Object.entries(body)) {
    out.push({ name, valueType: inferBodyValueType(value) });
  }
  return out;
}
function normaliseSnapshot(capture) {
  const body = safeBody(capture.body);
  return {
    host: extractHost(capture.url),
    method: capture.method,
    routePattern: capture.routePattern,
    headers: normaliseHeaders(capture.headers),
    queryParams: normaliseQueryParams(capture.url),
    bodyParams: normaliseBodyParams(body),
    bodyContentType: capture.bodyContentType,
    amount: capture.amount,
    protocol: capture.protocol
  };
}
async function submitRouteSnapshot(snapshot) {
  try {
    const normalised = normaliseSnapshot(snapshot);
    const body = { ...normalised };
    if (snapshot.paymentLogId) {
      body.paymentLogId = snapshot.paymentLogId;
    }
    const client = new import_core2.PrudraClient((0, import_core2.getConfig)());
    await client.post("/registry/snapshots", body);
  } catch (error) {
    if (error instanceof import_core2.PrudraAuthError) {
      throw error;
    }
  }
}

// src/middleware.ts
function payMiddleware() {
  throw new Error(
    "payMiddleware() must be imported from @prudra/express, not @prudra/payments. Install @prudra/express and update your import. For parsing 402 challenges, use parseChallenge() from @prudra/payments instead."
  );
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  getPaymentLog,
  getPaymentSummary,
  getReceipt,
  listPaymentLogs,
  normaliseSnapshot,
  parseChallenge,
  parseMPPChallenge,
  parseX402Requirement,
  payMiddleware,
  submitRouteSnapshot,
  verifyReceipt
});
