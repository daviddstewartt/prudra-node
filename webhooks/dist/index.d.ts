import { Buffer } from 'node:buffer';
import { PaginatedResponse, WebhookDelivery, Webhook } from '@prudra/core';

/**
 * HMAC signature verification for incoming Prudra webhook payloads.
 * Pure functions — no HTTP calls, no @prudra/core client.
 * Works without initialise().
 */

interface VerifyWebhookOptions {
    payload: Buffer | string;
    signature: string;
    timestamp: string;
    secret: string;
    tolerance?: number;
}
interface VerifyWebhookResult {
    valid: boolean;
    event?: WebhookEvent;
    error?: string;
}
interface WebhookEvent {
    id: string;
    type: string;
    createdAt: string;
    data: Record<string, unknown>;
}
/**
 * Compute the HMAC-SHA256 signature for a webhook payload.
 * Format: HMAC(secret, timestamp + "." + rawBody)
 */
declare function computeSignature(secret: string, timestamp: string, payload: Buffer | string): string;
/**
 * Verify an incoming Prudra webhook payload.
 *
 * Never throws — all errors return { valid: false, error: '...' }.
 */
declare function verifyWebhook(options: VerifyWebhookOptions): VerifyWebhookResult;

/**
 * Webhook subscription management — registration, listing, updates,
 * delivery inspection, and replay.
 */

/**
 * Register a new webhook subscription for this organisation.
 */
declare function registerWebhook(options: {
    url: string;
    events: string[];
}): Promise<Webhook>;
/**
 * List all webhook subscriptions for this organisation.
 */
declare function listWebhooks(): Promise<Webhook[]>;
/**
 * Update a webhook subscription.
 */
declare function updateWebhook(webhookId: string, options: {
    url?: string;
    events?: string[];
}): Promise<Webhook>;
/**
 * Delete a webhook subscription.
 */
declare function deleteWebhook(webhookId: string): Promise<void>;
/**
 * List delivery attempts for a webhook, newest first.
 */
declare function listDeliveries(webhookId: string, options?: {
    status?: 'success' | 'failed' | 'pending';
    limit?: number;
    offset?: number;
}): Promise<PaginatedResponse<WebhookDelivery>>;
/**
 * Replay a specific webhook delivery attempt.
 */
declare function replayDelivery(webhookId: string, deliveryId: string): Promise<void>;

export { type VerifyWebhookOptions, type VerifyWebhookResult, type WebhookEvent, computeSignature, deleteWebhook, listDeliveries, listWebhooks, registerWebhook, replayDelivery, updateWebhook, verifyWebhook };
