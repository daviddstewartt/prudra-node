/**
 * Webhook domain types.
 * Webhooks deliver vault and payment events to external URLs.
 */

export interface Webhook {
  id: string;
  url: string;
  events: string[];
  createdAt: string;
  updatedAt: string;
}

export interface WebhookDelivery {
  id: string;
  webhookId: string;
  eventType: string;
  status: 'success' | 'failed' | 'pending';
  responseCode: number | null;
  attempts: number;
  lastAttemptAt: string | null;
  createdAt: string;
}
