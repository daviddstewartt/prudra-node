/**
 * @prudra/wallet — Prudra wallet SDK.
 * Provides typed access to wallet balance, history, and withdrawals.
 *
 * Prerequisites: call initialise() from @prudra/core before using.
 */

export {
  getWallet,
  provisionWallet,
  getBalance,
  getHistory,
  withdraw,
} from './wallet.service.js';
export { walletMiddleware } from './middleware.js';
