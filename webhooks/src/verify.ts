/**
 * HMAC signature verification for incoming Prudra webhook payloads.
 * Pure functions — no HTTP calls, no @prudra/core client.
 * Works without initialise().
 */

import { createHmac, timingSafeEqual } from 'node:crypto';
import { Buffer } from 'node:buffer';

export interface VerifyWebhookOptions {
  payload: Buffer | string;
  signature: string;
  timestamp: string;
  secret: string;
  tolerance?: number;
}

export interface VerifyWebhookResult {
  valid: boolean;
  event?: WebhookEvent;
  error?: string;
}

export interface WebhookEvent {
  id: string;
  type: string;
  createdAt: string;
  data: Record<string, unknown>;
}

const DEFAULT_TOLERANCE = 300;

/**
 * Compute the HMAC-SHA256 signature for a webhook payload.
 * Format: HMAC(secret, timestamp + "." + rawBody)
 */
export function computeSignature(
  secret: string,
  timestamp: string,
  payload: Buffer | string,
): string {
  const body = typeof payload === 'string' ? payload : payload.toString('utf8');
  return createHmac('sha256', secret)
    .update(`${timestamp}.${body}`)
    .digest('hex');
}

/**
 * Verify an incoming Prudra webhook payload.
 *
 * Never throws — all errors return { valid: false, error: '...' }.
 */
export function verifyWebhook(options: VerifyWebhookOptions): VerifyWebhookResult {
  const { payload, signature, timestamp, secret, tolerance } = options;

  if (!signature || signature.length === 0) {
    return { valid: false, error: 'Signature header is empty' };
  }

  const ts = parseInt(timestamp, 10);
  if (isNaN(ts)) {
    return { valid: false, error: 'Invalid timestamp' };
  }

  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - ts) > (tolerance ?? DEFAULT_TOLERANCE)) {
    return { valid: false, error: 'Payload timestamp too old' };
  }

  const expected = computeSignature(secret, timestamp, payload);

  let sigBuf: Buffer;
  let expBuf: Buffer;
  try {
    sigBuf = Buffer.from(signature, 'hex');
    expBuf = Buffer.from(expected, 'hex');
  } catch {
    return { valid: false, error: 'Signature mismatch' };
  }

  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return { valid: false, error: 'Signature mismatch' };
  }

  const bodyStr = typeof payload === 'string' ? payload : payload.toString('utf8');
  let parsed: unknown;
  try {
    parsed = JSON.parse(bodyStr);
  } catch {
    return { valid: false, error: 'Invalid JSON' };
  }

  const event = parsed as WebhookEvent;
  return { valid: true, event };
}
