import { WalletBalance, PaginatedResponse, PaymentRecord, Wallet, WalletCoin, WithdrawalResult } from '@prudra/core';

/**
 * Wallet service — typed HTTP client wrapper over Prudra wallet API endpoints.
 * Contains no business logic — all logic lives in the API server.
 */

/**
 * Retrieves the wallet registered for this API key's organisation.
 * Returns the wallet if it exists.
 *
 * @returns The organisation's wallet
 * @throws {PrudraNotFoundError} if no wallet has been provisioned yet
 * @throws {PrudraNotInitialisedError} if initialise() was not called
 * @throws {PrudraAuthError} on 401
 */
declare function getWallet(): Promise<Wallet>;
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
declare function provisionWallet(): Promise<Wallet>;
/**
 * Get live stablecoin balance for this organisation's wallet.
 * Returns balance in the wallet's native coin (see wallet.coin).
 *
 * @returns The wallet balance including coin type
 * @throws {PrudraNotInitialisedError} if initialise() was not called
 * @throws {PrudraAuthError} on 401
 */
declare function getBalance(): Promise<WalletBalance>;
/**
 * Paginated payment history for this organisation.
 *
 * @param options.limit  Number of records (default 20, max 100)
 * @param options.offset Pagination offset (default 0)
 * @returns Paginated list of payment records
 * @throws {PrudraNotInitialisedError} if initialise() was not called
 * @throws {PrudraAuthError} on 401
 */
declare function getHistory(options?: {
    limit?: number;
    offset?: number;
}): Promise<PaginatedResponse<PaymentRecord>>;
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
declare function withdraw(params: {
    to: string;
    amount: string;
    coin?: WalletCoin;
}): Promise<WithdrawalResult>;

/**
 * @stub
 * walletMiddleware() provisions the organisation's wallet (if one
 * does not already exist) and attaches it to req.wallet on each
 * request. It calls provisionWallet() internally, which is idempotent.
 *
 * This function is implemented in @prudra/express.
 * Import from there: import { walletMiddleware } from '@prudra/express'
 *
 * If you need to provision a wallet outside of Express middleware
 * (e.g. in Next.js app initialisation), use provisionWallet() from
 * this package directly.
 *
 * TODO(step-4): remove stub once @prudra/express is published
 */
declare function walletMiddleware(): never;

export { getBalance, getHistory, getWallet, provisionWallet, walletMiddleware, withdraw };
