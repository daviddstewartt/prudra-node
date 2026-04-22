"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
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
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.ts
var index_exports = {};
__export(index_exports, {
  Vault: () => Vault,
  VaultSSE: () => VaultSSE,
  createVault: () => createVault,
  deleteVault: () => deleteVault,
  emitEvent: () => emitEvent,
  extendVault: () => extendVault,
  fetchManifest: () => fetchManifest,
  fetchManifestWithToken: () => fetchManifestWithToken,
  fetchVault: () => fetchVault,
  fetchVaultWithToken: () => fetchVaultWithToken,
  issueToken: () => issueToken,
  persistVault: () => persistVault,
  sealVault: () => sealVault,
  storeDocument: () => storeDocument,
  uploadFile: () => uploadFile,
  vaultMiddleware: () => vaultMiddleware
});
module.exports = __toCommonJS(index_exports);

// src/vault.ts
var import_core2 = require("@prudra/core");

// src/sse.ts
var import_eventsource = __toESM(require("eventsource"));
function buildUrl(base, fromTs) {
  if (fromTs === null) return base;
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}from=${encodeURIComponent(String(fromTs))}`;
}
var VaultSSE = class {
  constructor(eventsUrl, accessToken) {
    this.eventsUrl = eventsUrl;
    this.accessToken = accessToken;
  }
  eventsUrl;
  accessToken;
  es = null;
  reconnectTimer = null;
  closed = false;
  reconnectAttempt = 0;
  lastEventTs = null;
  wakeStream = null;
  handlers = /* @__PURE__ */ new Map();
  clearReconnect() {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }
  scheduleReconnect() {
    if (this.closed) return;
    this.clearReconnect();
    const delay = Math.min(1e3 * Math.pow(2, this.reconnectAttempt), 3e4);
    this.reconnectAttempt += 1;
    this.reconnectTimer = setTimeout(() => this.connect(), delay);
  }
  dispatch(eventName, payload) {
    const run = (h) => {
      try {
        h(payload);
      } catch {
      }
    };
    this.handlers.get("*")?.forEach(run);
    this.handlers.get(eventName)?.forEach(run);
  }
  handleIncoming(raw) {
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return;
    }
    const ts = parsed["timestamp"];
    if (typeof ts === "string") {
      const n = Date.parse(ts);
      if (!Number.isNaN(n)) this.lastEventTs = n;
    }
    const evName = typeof parsed["event"] === "string" ? parsed["event"] : typeof parsed["type"] === "string" ? parsed["type"] : "message";
    const inner = typeof parsed["payload"] === "object" && parsed["payload"] !== null && !Array.isArray(parsed["payload"]) ? parsed["payload"] : parsed;
    const enriched = { ...inner, event: evName };
    this.dispatch(evName, enriched);
  }
  connect() {
    if (this.closed) return;
    this.es?.close();
    const url = buildUrl(this.eventsUrl, this.lastEventTs);
    this.es = new import_eventsource.default(url, {
      headers: { Authorization: `Bearer ${this.accessToken}` }
    });
    this.es.onmessage = (ev) => {
      this.handleIncoming(String(ev.data));
    };
    this.es.onerror = () => {
      this.es?.close();
      this.es = null;
      this.scheduleReconnect();
    };
  }
  on(event, handler) {
    let set = this.handlers.get(event);
    if (!set) {
      set = /* @__PURE__ */ new Set();
      this.handlers.set(event, set);
    }
    set.add(handler);
    if (!this.es && !this.closed) this.connect();
    return () => {
      set?.delete(handler);
    };
  }
  async *stream() {
    const queue = [];
    let notify = null;
    const unsub = this.on("*", (payload) => {
      const t = typeof payload["event"] === "string" ? payload["event"] : "message";
      const { event: _e, ...rest } = payload;
      queue.push({ type: t, payload: rest });
      notify?.();
      notify = null;
    });
    try {
      while (!this.closed) {
        while (queue.length > 0) {
          yield queue.shift();
        }
        if (this.closed) break;
        await new Promise((r) => {
          notify = r;
          this.wakeStream = r;
        });
      }
    } finally {
      this.wakeStream = null;
      unsub();
    }
  }
  close() {
    this.closed = true;
    this.wakeStream?.();
    this.wakeStream = null;
    this.clearReconnect();
    this.es?.close();
    this.es = null;
  }
};

// src/vault.service.ts
var import_core = require("@prudra/core");
function clientForApiKey() {
  return new import_core.PrudraClient((0, import_core.getConfig)());
}
function clientForToken() {
  return new import_core.PrudraClient((0, import_core.getConfigForRequests)());
}
async function createVault(options) {
  return clientForApiKey().post("/vaults", options ?? {});
}
async function fetchVault(vaultId) {
  return clientForApiKey().get(`/vaults/${vaultId}`);
}
async function fetchVaultWithToken(vaultId, accessToken) {
  return clientForToken().get(`/vaults/${vaultId}`, {
    accessToken
  });
}
async function fetchManifest(vaultId) {
  return clientForApiKey().get(`/vaults/${vaultId}`);
}
async function fetchManifestWithToken(vaultId, accessToken) {
  return clientForToken().get(`/vaults/${vaultId}`, {
    accessToken
  });
}
async function uploadFile(vaultId, buffer, name, mimeType) {
  const client = clientForApiKey();
  const created = await client.post(
    `/vaults/${vaultId}/files`,
    {
      name,
      mimeType,
      size: buffer.byteLength
    }
  );
  const body = new Uint8Array(buffer);
  await fetch(created.uploadUrl, {
    method: "PUT",
    body,
    headers: { "Content-Type": mimeType }
  });
  const url = `https://assets.prudra.dev/vaults/${vaultId}/files/${created.id}`;
  return {
    id: created.id,
    name: created.name,
    mimeType: created.mimeType,
    size: created.size,
    addedAt: created.addedAt,
    url
  };
}
function toDocumentPayload(name, data) {
  if (data !== null && typeof data === "object" && !Array.isArray(data)) {
    return { name, data };
  }
  return { name, data: { value: data } };
}
async function storeDocument(vaultId, data, name) {
  const client = clientForApiKey();
  const doc = await client.post(`/vaults/${vaultId}/documents`, toDocumentPayload(name, data));
  return {
    ...doc,
    url: `https://assets.prudra.dev/vaults/${vaultId}/documents/${doc.id}`
  };
}
async function emitEvent(vaultId, event, payload) {
  await clientForApiKey().post(`/vaults/${vaultId}/emit`, { event, payload });
}
async function sealVault(vaultId, summary) {
  return clientForApiKey().post(`/vaults/${vaultId}/seal`, {
    summary
  });
}
async function extendVault(vaultId, ttl) {
  await clientForApiKey().post(`/vaults/${vaultId}/extend`, { ttl });
  return fetchVault(vaultId);
}
async function persistVault(vaultId) {
  return clientForApiKey().post(`/vaults/${vaultId}/persist`, {});
}
async function deleteVault(vaultId) {
  await clientForApiKey().delete(`/vaults/${vaultId}`);
}
async function issueToken(vaultId, options) {
  const res = await clientForApiKey().post(
    `/vaults/${vaultId}/tokens`,
    options ?? {}
  );
  return res.accessToken;
}

// src/vault.ts
function assertWrite(readOnly) {
  if (readOnly) {
    throw new import_core2.PrudraAuthError(
      "https://api.prudra.dev/problems/vault-read-only",
      "This vault was opened with an access token; write operations require an API key."
    );
  }
}
var Vault = class _Vault {
  constructor(data, eventsAuth, readOnly) {
    this.eventsAuth = eventsAuth;
    this.readOnly = readOnly;
    this._data = { ...data };
  }
  eventsAuth;
  readOnly;
  _data;
  _sse = null;
  get id() {
    return this._data.id;
  }
  get vaultUrl() {
    return this._data.vaultUrl;
  }
  get eventsUrl() {
    return this._data.eventsUrl;
  }
  get status() {
    return this._data.status;
  }
  get description() {
    return this._data.description;
  }
  get metadata() {
    return this._data.metadata;
  }
  get organisationId() {
    return this._data.organisationId;
  }
  get createdAt() {
    return this._data.createdAt;
  }
  get expiresAt() {
    return this._data.expiresAt;
  }
  get persistedAt() {
    return this._data.persistedAt;
  }
  get sealedAt() {
    return this._data.sealedAt;
  }
  get summary() {
    return this._data.summary;
  }
  get storageBytes() {
    return this._data.storageBytes;
  }
  sse() {
    if (!this._sse) this._sse = new VaultSSE(this.eventsUrl, this.eventsAuth);
    return this._sse;
  }
  static async create(options) {
    (0, import_core2.getConfig)();
    const data = await createVault(options);
    return new _Vault(data, (0, import_core2.getConfig)().apiKey, false);
  }
  static async resume(vaultId) {
    (0, import_core2.getConfig)();
    const data = await fetchVault(vaultId);
    return new _Vault(data, (0, import_core2.getConfig)().apiKey, false);
  }
  static async open(vaultId, options) {
    const data = await fetchVaultWithToken(
      vaultId,
      options.accessToken
    );
    return new _Vault(data, options.accessToken, true);
  }
  async addFile(buffer, name, mimeType) {
    assertWrite(this.readOnly);
    return uploadFile(this.id, buffer, name, mimeType);
  }
  async addDocument(data, name) {
    assertWrite(this.readOnly);
    return storeDocument(this.id, data, name);
  }
  async emit(event, payload) {
    assertWrite(this.readOnly);
    return emitEvent(this.id, event, payload);
  }
  async seal(summary) {
    assertWrite(this.readOnly);
    const next = await sealVault(this.id, summary);
    this._data = next;
  }
  async extend(ttl) {
    assertWrite(this.readOnly);
    const next = await extendVault(this.id, ttl);
    this._data = next;
  }
  async persist() {
    assertWrite(this.readOnly);
    const next = await persistVault(this.id);
    this._data = next;
  }
  async delete() {
    assertWrite(this.readOnly);
    await deleteVault(this.id);
  }
  async issueReadToken(options) {
    assertWrite(this.readOnly);
    return issueToken(this.id, options);
  }
  async getManifest() {
    if (this.readOnly) {
      return fetchManifestWithToken(this.id, this.eventsAuth);
    }
    return fetchManifest(this.id);
  }
  on(event, handler) {
    return this.sse().on(event, handler);
  }
  async *stream() {
    const s = new VaultSSE(this.eventsUrl, this.eventsAuth);
    try {
      for await (const ev of s.stream()) {
        yield ev;
      }
    } finally {
      s.close();
    }
  }
};

// src/middleware.ts
function vaultMiddleware() {
  throw new Error(
    "vaultMiddleware() must be imported from @prudra/express, not @prudra/vault. For background jobs use Vault.create() or Vault.resume() from @prudra/vault directly."
  );
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  Vault,
  VaultSSE,
  createVault,
  deleteVault,
  emitEvent,
  extendVault,
  fetchManifest,
  fetchManifestWithToken,
  fetchVault,
  fetchVaultWithToken,
  issueToken,
  persistVault,
  sealVault,
  storeDocument,
  uploadFile,
  vaultMiddleware
});
