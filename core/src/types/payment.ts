/**
 * Payment domain types.
 * Covers payment receipts, verification, and payment logs.
 */

import type { RouteSnapshot } from './registry.js';

export interface PaymentReceipt {
  paymentId: string;
  protocol: 'x402' | 'mpp';
  amount: string;
  txHash: string;
  /** Prudra-signed receipt string */
  receipt: string;
  network: string;
  vaultId: string | null;
  settledAt: string;
}

export interface VerifyReceiptResult {
  valid: boolean;
  reason?: string;
}

/** Recorded for every paid API call through payMiddleware. */
export interface PaymentLog {
  id: string;
  organisationId: string;
  /** Which account's API key triggered the payment */
  accountId: string;
  apiKeyId: string;
  /** The protected route path, e.g. "/analyse" */
  routePath: string;
  protocol: 'x402' | 'mpp';
  /** USD decimal string */
  amount: string;
  currency: string;
  txHash: string;
  paymentId: string;
  vaultId: string | null;
  createdAt: string;
  /** Present when requested via withSnapshot on list */
  snapshot: RouteSnapshot | null;
}

/** Aggregated payment stats per route. */
export interface PaymentLogSummary {
  routePath: string;
  /** Sum as USD decimal string */
  totalAmount: string;
  count: number;
  lastPaymentAt: string;
}

/** MPP session-vault binding for session-based payments. */
export interface PaymentSession {
  sessionId: string;
  vaultId: string;
  organisationId: string;
  createdAt: string;
  expiresAt: string;
}
