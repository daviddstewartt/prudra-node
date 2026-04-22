/**
 * Wallet service — typed HTTP client wrapper over Prudra wallet API endpoints.
 * Contains no business logic — all logic lives in the API server.
 */

import {
  getConfig,
  PrudraClient,
  PrudraNotFoundError,
} from '@prudra/core';
import type {
  Wallet,
  WalletBalance,
  PaymentRecord,
  WithdrawalResult,
  PaginatedResponse,
  WalletCoin,
} from '@prudra/core';

/**
 * Retrieves the wallet registered for this API key's organisation.
 * Returns the wallet if it exists.
 *
 * @returns The organisation's wallet
 * @throws {PrudraNotFoundError} if no wallet has been provisioned yet
 * @throws {PrudraNotInitialisedError} if initialise() was not called
 * @throws {PrudraAuthError} on 401
 */
export async function getWallet(): Promise<Wallet> {
  const client = new PrudraClient(getConfig());
  return client.get<Wallet>('/wallets/me');
}

/**
 * Provisions a wallet for this API key's organisation if one does not
 * already exist. Idempotent — safe to call on every server start.
 *
 * Flow:
 *   1. Call GET /wallets/me
 *   2. If wallet exists: return it (no-op)
 *   3. If 404: call POST /wallets to create one, then return it
 *
 * This is the function walletMiddleware() (in @prudra/express) calls
 * internally. Exposed here so developers can call it directly outside
 * of Express if needed (e.g. in a Next.js initialisation file).
 *
 * @returns The existing or newly created wallet
 * @throws {PrudraNotInitialisedError} if initialise() was not called
 * @throws {PrudraAuthError} on 401
 */
export async function provisionWallet(): Promise<Wallet> {
  const client = new PrudraClient(getConfig());

  try {
    return await client.get<Wallet>('/wallets/me');
  } catch (error: unknown) {
    if (error instanceof PrudraNotFoundError) {
      return client.post<Wallet>('/wallets');
    }
    throw error;
  }
}

/**
 * Get live stablecoin balance for this organisation's wallet.
 * Returns balance in the wallet's native coin (see wallet.coin).
 *
 * @returns The wallet balance including coin type
 * @throws {PrudraNotInitialisedError} if initialise() was not called
 * @throws {PrudraAuthError} on 401
 */
export async function getBalance(): Promise<WalletBalance> {
  const client = new PrudraClient(getConfig());
  return client.get<WalletBalance>('/wallets/me/balance');
}

/**
 * Paginated payment history for this organisation.
 *
 * @param options.limit  Number of records (default 20, max 100)
 * @param options.offset Pagination offset (default 0)
 * @returns Paginated list of payment records
 * @throws {PrudraNotInitialisedError} if initialise() was not called
 * @throws {PrudraAuthError} on 401
 */
export async function getHistory(options?: {
  limit?: number;
  offset?: number;
}): Promise<PaginatedResponse<PaymentRecord>> {
  const client = new PrudraClient(getConfig());
  const limit = options?.limit ?? 20;
  const offset = options?.offset ?? 0;
  const queryString = `?limit=${limit}&offset=${offset}`;

  return client.get<PaginatedResponse<PaymentRecord>>(
    `/wallets/me/history${queryString}`,
  );
}

/**
 * Withdraw stablecoins to a Tempo address.
 * Uses the wallet's current coin type by default.
 *
 * @param params.to     Destination Tempo address
 * @param params.amount USD decimal string, e.g. "50.00"
 * @param params.coin   Override coin type (default: wallet's coin)
 * @returns Withdrawal result with txHash and fee
 * @throws {PrudraNotInitialisedError} if initialise() was not called
 * @throws {PrudraValidationError} when amount is invalid
 * @throws {PrudraAuthError} on 401
 */
export async function withdraw(params: {
  to: string;
  amount: string;
  coin?: WalletCoin;
}): Promise<WithdrawalResult> {
  const client = new PrudraClient(getConfig());
  return client.post<WithdrawalResult>('/wallets/withdraw', params);
}
