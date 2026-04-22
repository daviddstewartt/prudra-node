/**
 * Payment receipts, verification, and payment log queries.
 */

import { getConfig, PrudraClient } from '@prudra/core';
import type {
  PaymentReceipt,
  VerifyReceiptResult,
  PaymentLog,
  PaymentLogSummary,
  PaginatedResponse,
} from '@prudra/core';

interface ApiPaymentReceipt {
  id: string;
  protocol: string;
  amount: string;
  txHash: string;
  receipt: string;
  settledAt: string;
  vaultId: string | null;
  network?: string;
}

/**
 * Retrieve a payment receipt by its ID.
 *
 * @param paymentId  The pay_* ID from req.payment.paymentId
 * @throws {PrudraNotFoundError} if paymentId does not exist
 * @throws {PrudraAuthError} on invalid API key
 */
export async function getReceipt(paymentId: string): Promise<PaymentReceipt> {
  const client = new PrudraClient(getConfig());
  const data = await client.get<ApiPaymentReceipt>(`/payments/${paymentId}`);
  return {
    paymentId: data.id,
    protocol: data.protocol as 'x402' | 'mpp',
    amount: data.amount,
    txHash: data.txHash,
    receipt: data.receipt,
    network: data.network ?? 'tempo:4217',
    vaultId: data.vaultId,
    settledAt: data.settledAt,
  };
}

/**
 * Verify a stored Prudra-signed receipt is authentic and has not been tampered with.
 *
 * @param receipt  The receipt string from req.payment.receipt
 */
export async function verifyReceipt(
  receipt: string,
): Promise<VerifyReceiptResult> {
  const client = new PrudraClient(getConfig());
  return client.post<VerifyReceiptResult>('/payments/verify', { receipt });
}

/**
 * Retrieve a single payment log entry by ID.
 *
 * @param paymentLogId  The log entry ID
 */
export async function getPaymentLog(
  paymentLogId: string,
): Promise<PaymentLog> {
  const client = new PrudraClient(getConfig());
  return client.get<PaymentLog>(`/account/payment-logs/${paymentLogId}`);
}

/**
 * Paginated list of payment logs for this organisation.
 */
export async function listPaymentLogs(options?: {
  routePath?: string;
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
  withSnapshot?: boolean;
}): Promise<PaginatedResponse<PaymentLog>> {
  const client = new PrudraClient(getConfig());
  const params = new URLSearchParams();
  if (options?.routePath) params.set('routePath', options.routePath);
  if (options?.from) params.set('from', options.from);
  if (options?.to) params.set('to', options.to);
  if (options?.limit !== undefined) params.set('limit', String(options.limit));
  if (options?.offset !== undefined) params.set('offset', String(options.offset));
  if (options?.withSnapshot) params.set('withSnapshot', 'true');
  const q = params.toString();
  const path = q ? `/account/payment-logs?${q}` : '/account/payment-logs';
  return client.get<PaginatedResponse<PaymentLog>>(path);
}

/**
 * Aggregate summary of payment logs grouped by route pattern.
 */
export async function getPaymentSummary(options?: {
  from?: string;
  to?: string;
}): Promise<PaymentLogSummary[]> {
  const client = new PrudraClient(getConfig());
  const params = new URLSearchParams();
  if (options?.from) params.set('from', options.from);
  if (options?.to) params.set('to', options.to);
  const q = params.toString();
  const path = q
    ? `/account/payment-logs/summary?${q}`
    : '/account/payment-logs/summary';
  return client.get<PaymentLogSummary[]>(path);
}
