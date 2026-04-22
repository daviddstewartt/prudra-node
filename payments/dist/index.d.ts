import { PaymentLog, PaymentLogSummary, PaymentReceipt, PaginatedResponse, VerifyReceiptResult, RawRequestCapture, RouteSnapshot } from '@prudra/core';

/**
 * Payment receipts, verification, and payment log queries.
 */

/**
 * Retrieve a payment receipt by its ID.
 *
 * @param paymentId  The pay_* ID from req.payment.paymentId
 * @throws {PrudraNotFoundError} if paymentId does not exist
 * @throws {PrudraAuthError} on invalid API key
 */
declare function getReceipt(paymentId: string): Promise<PaymentReceipt>;
/**
 * Verify a stored Prudra-signed receipt is authentic and has not been tampered with.
 *
 * @param receipt  The receipt string from req.payment.receipt
 */
declare function verifyReceipt(receipt: string): Promise<VerifyReceiptResult>;
/**
 * Retrieve a single payment log entry by ID.
 *
 * @param paymentLogId  The log entry ID
 */
declare function getPaymentLog(paymentLogId: string): Promise<PaymentLog>;
/**
 * Paginated list of payment logs for this organisation.
 */
declare function listPaymentLogs(options?: {
    routePath?: string;
    from?: string;
    to?: string;
    limit?: number;
    offset?: number;
    withSnapshot?: boolean;
}): Promise<PaginatedResponse<PaymentLog>>;
/**
 * Aggregate summary of payment logs grouped by route pattern.
 */
declare function getPaymentSummary(options?: {
    from?: string;
    to?: string;
}): Promise<PaymentLogSummary[]>;

/**
 * Pure parsers for dual 402 challenge responses — no HTTP, no @prudra/core client.
 */
interface X402Requirement {
    price: string;
    currency: string;
    network: string;
    description: string | null;
    raw: string;
}
interface MPPChallenge {
    id: string;
    realm: string;
    method: string;
    intent: 'charge' | 'session';
    request: MPPChallengeRequest;
    raw: string;
}
interface MPPChallengeRequest {
    amount: string;
    currency: string;
    recipient: string;
    chainId: number;
}
interface DualChallenge {
    x402: X402Requirement | null;
    mpp: MPPChallenge | null;
    hasChallenge: boolean;
}
/**
 * Parses an MPP `WWW-Authenticate: Payment ...` value.
 * @returns Parsed challenge or null on any failure.
 */
declare function parseMPPChallenge(headerValue: string): MPPChallenge | null;
/**
 * Parses an x402 `X-PAYMENT-REQUIREMENTS` header (base64 JSON).
 * @returns Parsed requirement or null on any failure.
 */
declare function parseX402Requirement(headerValue: string | null | undefined): X402Requirement | null;
/**
 * Parses both x402 and MPP challenge headers from a response.
 */
declare function parseChallenge(headers: Headers | Record<string, string | string[] | undefined>): DualChallenge;

/**
 * Route registry snapshot normalisation and fire-and-forget submission.
 */

/**
 * Normalise a RawRequestCapture into a RouteSnapshot.
 * Pure — no HTTP, no side effects.
 */
declare function normaliseSnapshot(capture: RawRequestCapture): RouteSnapshot;
/**
 * Submits a normalised route snapshot to the registry (fire-and-forget).
 * Swallows all errors except 401 auth (misconfiguration).
 */
declare function submitRouteSnapshot(snapshot: RawRequestCapture): Promise<void>;

/**
 * @stub
 * payMiddleware() issues a dual 402 challenge (x402 + MPP),
 * verifies payment, attaches req.payment, creates a PaymentLog,
 * and submits a RouteSnapshot to the registry.
 *
 * Implemented in @prudra/express.
 * Import from: import { payMiddleware } from '@prudra/express'
 *
 * For parsing 402 challenge responses on the calling agent side,
 * use parseChallenge() from @prudra/payments — no middleware needed.
 *
 * TODO(step-4): remove stub once @prudra/express is published
 */
declare function payMiddleware(): never;

export { type DualChallenge, type MPPChallenge, type MPPChallengeRequest, type X402Requirement, getPaymentLog, getPaymentSummary, getReceipt, listPaymentLogs, normaliseSnapshot, parseChallenge, parseMPPChallenge, parseX402Requirement, payMiddleware, submitRouteSnapshot, verifyReceipt };
