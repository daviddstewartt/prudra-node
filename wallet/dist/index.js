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
  getBalance: () => getBalance,
  getHistory: () => getHistory,
  getWallet: () => getWallet,
  provisionWallet: () => provisionWallet,
  walletMiddleware: () => walletMiddleware,
  withdraw: () => withdraw
});
module.exports = __toCommonJS(index_exports);

// src/wallet.service.ts
var import_core = require("@prudra/core");
async function getWallet() {
  const client = new import_core.PrudraClient((0, import_core.getConfig)());
  return client.get("/wallets/me");
}
async function provisionWallet() {
  const client = new import_core.PrudraClient((0, import_core.getConfig)());
  try {
    return await client.get("/wallets/me");
  } catch (error) {
    if (error instanceof import_core.PrudraNotFoundError) {
      return client.post("/wallets");
    }
    throw error;
  }
}
async function getBalance() {
  const client = new import_core.PrudraClient((0, import_core.getConfig)());
  return client.get("/wallets/me/balance");
}
async function getHistory(options) {
  const client = new import_core.PrudraClient((0, import_core.getConfig)());
  const limit = options?.limit ?? 20;
  const offset = options?.offset ?? 0;
  const queryString = `?limit=${limit}&offset=${offset}`;
  return client.get(
    `/wallets/me/history${queryString}`
  );
}
async function withdraw(params) {
  const client = new import_core.PrudraClient((0, import_core.getConfig)());
  return client.post("/wallets/withdraw", params);
}

// src/middleware.ts
function walletMiddleware() {
  throw new Error(
    "walletMiddleware() must be imported from @prudra/express, not @prudra/wallet. Install @prudra/express and update your import. To provision a wallet outside of Express, use provisionWallet() from @prudra/wallet instead."
  );
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  getBalance,
  getHistory,
  getWallet,
  provisionWallet,
  walletMiddleware,
  withdraw
});
