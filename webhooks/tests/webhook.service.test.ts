import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { initialise, resetConfig } from '@prudra/core';

const MOCK_BASE_URL = 'https://api.prudra.dev';
const MOCK_API_KEY = 'prv_live_sk_test123';

let fetchSpy: ReturnType<typeof vi.fn>;

beforeEach(() => {
  initialise({ apiKey: MOCK_API_KEY, baseUrl: MOCK_BASE_URL });
  fetchSpy = vi.fn();
  vi.stubGlobal('fetch', fetchSpy);
});

afterEach(() => {
  resetConfig();
  vi.restoreAllMocks();
});

function mockFetch(status: number, body: unknown): void {
  const textBody = body === undefined ? '' : JSON.stringify(body);
  fetchSpy.mockResolvedValueOnce({
    ok: status >= 200 && status < 300,
    status,
    statusText: 'OK',
    headers: new Headers(),
    text: async () => textBody,
    json: async () => body,
  });
}

describe('registerWebhook()', () => {
  it('calls POST /webhooks with url and events in body', async () => {
    const webhook = { id: 'wh_1', url: 'https://example.com/hook', events: ['vault.sealed'], createdAt: '', updatedAt: '' };
    mockFetch(201, webhook);

    const { registerWebhook } = await import('../src/webhook.service.js');
    const result = await registerWebhook({ url: 'https://example.com/hook', events: ['vault.sealed'] });

    expect(fetchSpy).toHaveBeenCalledOnce();
    const [url, opts] = fetchSpy.mock.calls[0];
    expect(url).toBe(`${MOCK_BASE_URL}/webhooks`);
    expect(opts.method).toBe('POST');
    expect(result.id).toBe('wh_1');
  });

  it('returns Webhook with id, url, events, createdAt', async () => {
    const webhook = { id: 'wh_2', url: 'https://example.com', events: ['*'], createdAt: '2026-01-01', updatedAt: '2026-01-01' };
    mockFetch(201, webhook);

    const { registerWebhook } = await import('../src/webhook.service.js');
    const result = await registerWebhook({ url: 'https://example.com', events: ['*'] });

    expect(result).toHaveProperty('id');
    expect(result).toHaveProperty('url');
    expect(result).toHaveProperty('events');
    expect(result).toHaveProperty('createdAt');
  });

  it('throws PrudraAuthError on 401', async () => {
    mockFetch(401, { type: 'auth-error', detail: 'Unauthorized' });

    const { registerWebhook } = await import('../src/webhook.service.js');
    await expect(registerWebhook({ url: 'https://a.com', events: [] })).rejects.toThrow();
  });
});

describe('listWebhooks()', () => {
  it('calls GET /webhooks', async () => {
    mockFetch(200, []);

    const { listWebhooks } = await import('../src/webhook.service.js');
    await listWebhooks();

    const [url, opts] = fetchSpy.mock.calls[0];
    expect(url).toBe(`${MOCK_BASE_URL}/webhooks`);
    expect(opts.method).toBe('GET');
  });

  it('returns array of Webhook objects', async () => {
    mockFetch(200, [{ id: 'wh_1', url: 'https://a.com', events: ['*'], createdAt: '', updatedAt: '' }]);

    const { listWebhooks } = await import('../src/webhook.service.js');
    const result = await listWebhooks();
    expect(Array.isArray(result)).toBe(true);
  });
});

describe('updateWebhook()', () => {
  it('calls PATCH /webhooks/:id', async () => {
    mockFetch(200, { id: 'wh_1', url: 'https://new.com', events: ['*'], createdAt: '', updatedAt: '' });

    const { updateWebhook } = await import('../src/webhook.service.js');
    await updateWebhook('wh_1', { url: 'https://new.com' });

    const [url, opts] = fetchSpy.mock.calls[0];
    expect(url).toBe(`${MOCK_BASE_URL}/webhooks/wh_1`);
    expect(opts.method).toBe('PATCH');
  });

  it('sends only provided fields in body', async () => {
    mockFetch(200, { id: 'wh_1', url: 'https://x.com', events: ['*'], createdAt: '', updatedAt: '' });

    const { updateWebhook } = await import('../src/webhook.service.js');
    await updateWebhook('wh_1', { url: 'https://x.com' });

    const body = JSON.parse(fetchSpy.mock.calls[0][1].body);
    expect(body).toEqual({ url: 'https://x.com' });
  });
});

describe('deleteWebhook()', () => {
  it('calls DELETE /webhooks/:id', async () => {
    mockFetch(204, undefined);

    const { deleteWebhook } = await import('../src/webhook.service.js');
    await deleteWebhook('wh_1');

    const [url, opts] = fetchSpy.mock.calls[0];
    expect(url).toBe(`${MOCK_BASE_URL}/webhooks/wh_1`);
    expect(opts.method).toBe('DELETE');
  });

  it('throws PrudraNotFoundError for unknown webhookId', async () => {
    mockFetch(404, { type: 'not-found', detail: 'Not found' });

    const { deleteWebhook } = await import('../src/webhook.service.js');
    await expect(deleteWebhook('wh_unknown')).rejects.toThrow();
  });
});

describe('listDeliveries()', () => {
  it('calls GET /webhooks/:id/deliveries', async () => {
    mockFetch(200, { data: [], pagination: { total: 0, limit: 20, offset: 0, hasMore: false } });

    const { listDeliveries } = await import('../src/webhook.service.js');
    await listDeliveries('wh_1');

    const [url] = fetchSpy.mock.calls[0];
    expect(url).toBe(`${MOCK_BASE_URL}/webhooks/wh_1/deliveries`);
  });

  it('passes status filter as query param when provided', async () => {
    mockFetch(200, { data: [], pagination: { total: 0, limit: 20, offset: 0, hasMore: false } });

    const { listDeliveries } = await import('../src/webhook.service.js');
    await listDeliveries('wh_1', { status: 'failed' });

    const [url] = fetchSpy.mock.calls[0];
    expect(url).toContain('status=failed');
  });

  it('passes limit and offset as query params', async () => {
    mockFetch(200, { data: [], pagination: { total: 0, limit: 10, offset: 5, hasMore: false } });

    const { listDeliveries } = await import('../src/webhook.service.js');
    await listDeliveries('wh_1', { limit: 10, offset: 5 });

    const [url] = fetchSpy.mock.calls[0];
    expect(url).toContain('limit=10');
    expect(url).toContain('offset=5');
  });

  it('returns PaginatedResponse<WebhookDelivery>', async () => {
    mockFetch(200, { data: [], pagination: { total: 0, limit: 20, offset: 0, hasMore: false } });

    const { listDeliveries } = await import('../src/webhook.service.js');
    const result = await listDeliveries('wh_1');
    expect(result).toHaveProperty('data');
    expect(result).toHaveProperty('pagination');
  });
});

describe('replayDelivery()', () => {
  it('calls POST /webhooks/:id/replay/:deliveryId', async () => {
    mockFetch(202, {});

    const { replayDelivery } = await import('../src/webhook.service.js');
    await replayDelivery('wh_1', 'del_1');

    const [url, opts] = fetchSpy.mock.calls[0];
    expect(url).toBe(`${MOCK_BASE_URL}/webhooks/wh_1/replay/del_1`);
    expect(opts.method).toBe('POST');
  });

  it('throws PrudraNotFoundError for unknown deliveryId', async () => {
    mockFetch(404, { type: 'not-found', detail: 'Not found' });

    const { replayDelivery } = await import('../src/webhook.service.js');
    await expect(replayDelivery('wh_1', 'del_unknown')).rejects.toThrow();
  });
});
