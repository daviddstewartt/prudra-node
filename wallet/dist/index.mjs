// src/wallet.service.ts
import {
  getConfig,
  PrudraClient,
  PrudraNotFoundError
} from "@prudra/core";
async function getWallet() {
  const client = new PrudraClient(getConfig());
  return client.get("/wallets/me");
}
async function provisionWallet() {
  const client = new PrudraClient(getConfig());
  try {
    return await client.get("/wallets/me");
  } catch (error) {
    if (error instanceof PrudraNotFoundError) {
      return client.post("/wallets");
    }
    throw error;
  }
}
async function getBalance() {
  const client = new PrudraClient(getConfig());
  return client.get("/wallets/me/balance");
}
async function getHistory(options) {
  const client = new PrudraClient(getConfig());
  const limit = options?.limit ?? 20;
  const offset = options?.offset ?? 0;
  const queryString = `?limit=${limit}&offset=${offset}`;
  return client.get(
    `/wallets/me/history${queryString}`
  );
}
async function withdraw(params) {
  const client = new PrudraClient(getConfig());
  return client.post("/wallets/withdraw", params);
}

// src/middleware.ts
function walletMiddleware() {
  throw new Error(
    "walletMiddleware() must be imported from @prudra/express, not @prudra/wallet. Install @prudra/express and update your import. To provision a wallet outside of Express, use provisionWallet() from @prudra/wallet instead."
  );
}
export {
  getBalance,
  getHistory,
  getWallet,
  provisionWallet,
  walletMiddleware,
  withdraw
};
