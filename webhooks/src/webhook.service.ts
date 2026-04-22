/**
 * Webhook subscription management — registration, listing, updates,
 * delivery inspection, and replay.
 */

import { getConfig, PrudraClient } from '@prudra/core';
import type {
  Webhook,
  WebhookDelivery,
  PaginatedResponse,
} from '@prudra/core';

/**
 * Register a new webhook subscription for this organisation.
 */
export async function registerWebhook(options: {
  url: string;
  events: string[];
}): Promise<Webhook> {
  const client = new PrudraClient(getConfig());
  return client.post<Webhook>('/webhooks', options);
}

/**
 * List all webhook subscriptions for this organisation.
 */
export async function listWebhooks(): Promise<Webhook[]> {
  const client = new PrudraClient(getConfig());
  return client.get<Webhook[]>('/webhooks');
}

/**
 * Update a webhook subscription.
 */
export async function updateWebhook(
  webhookId: string,
  options: {
    url?: string;
    events?: string[];
  },
): Promise<Webhook> {
  const client = new PrudraClient(getConfig());
  return client.patch<Webhook>(`/webhooks/${webhookId}`, options);
}

/**
 * Delete a webhook subscription.
 */
export async function deleteWebhook(webhookId: string): Promise<void> {
  const client = new PrudraClient(getConfig());
  await client.delete(`/webhooks/${webhookId}`);
}

/**
 * List delivery attempts for a webhook, newest first.
 */
export async function listDeliveries(
  webhookId: string,
  options?: {
    status?: 'success' | 'failed' | 'pending';
    limit?: number;
    offset?: number;
  },
): Promise<PaginatedResponse<WebhookDelivery>> {
  const client = new PrudraClient(getConfig());
  const params = new URLSearchParams();
  if (options?.status) params.set('status', options.status);
  if (options?.limit !== undefined) params.set('limit', String(options.limit));
  if (options?.offset !== undefined) params.set('offset', String(options.offset));
  const qs = params.toString();
  const path = `/webhooks/${webhookId}/deliveries${qs ? `?${qs}` : ''}`;
  return client.get<PaginatedResponse<WebhookDelivery>>(path);
}

/**
 * Replay a specific webhook delivery attempt.
 */
export async function replayDelivery(
  webhookId: string,
  deliveryId: string,
): Promise<void> {
  const client = new PrudraClient(getConfig());
  await client.post(`/webhooks/${webhookId}/replay/${deliveryId}`);
}
