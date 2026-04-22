import { describe, it, expect, beforeEach } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from './setup.js';
import { PrudraClient } from '../src/client.js';
import { initialise, getConfig, resetConfig } from '../src/config.js';
import {
  PrudraAuthError,
  PrudraNotFoundError,
  PrudraValidationError,
  PrudraConflictError,
  PrudraGoneError,
  PrudraRateLimitError,
  PrudraNetworkError,
  PrudraNotImplementedError,
} from '../src/errors.js';

const TEST_BASE_URL = 'https://test-api.prudra.dev';
const TEST_API_KEY = 'prv_test_sk_abc123';

function createClient(): PrudraClient {
  initialise({
    apiKey: TEST_API_KEY,
    baseUrl: TEST_BASE_URL,
    timeout: 5000,
  });
  return new PrudraClient(getConfig());
}

describe('PrudraClient', () => {
  beforeEach(() => {
    resetConfig();
  });

  it('includes Authorization header with API key on every request', async () => {
    let capturedAuth = '';
    mswServer.use(
      http.get(`${TEST_BASE_URL}/test`, ({ request }) => {
        capturedAuth = request.headers.get('Authorization') ?? '';
        return HttpResponse.json({ ok: true });
      }),
    );

    const client = createClient();
    await client.get('/test');
    expect(capturedAuth).toBe(`Bearer ${TEST_API_KEY}`);
  });

  it('includes User-Agent header on every request', async () => {
    let capturedAgent = '';
    mswServer.use(
      http.get(`${TEST_BASE_URL}/test`, ({ request }) => {
        capturedAgent = request.headers.get('User-Agent') ?? '';
        return HttpResponse.json({ ok: true });
      }),
    );

    const client = createClient();
    await client.get('/test');
    expect(capturedAgent).toBe('prudra-sdk/0.1.0');
  });

  it('uses accessToken instead of apiKey when provided', async () => {
    let capturedAuth = '';
    const accessToken = 'eyJhbGciOiJIUzI1NiJ9.test';
    mswServer.use(
      http.get(`${TEST_BASE_URL}/test`, ({ request }) => {
        capturedAuth = request.headers.get('Authorization') ?? '';
        return HttpResponse.json({ ok: true });
      }),
    );

    const client = createClient();
    await client.get('/test', { accessToken });
    expect(capturedAuth).toBe(`Bearer ${accessToken}`);
  });

  it('throws PrudraAuthError on 401 response', async () => {
    mswServer.use(
      http.get(`${TEST_BASE_URL}/test`, () =>
        HttpResponse.json(
          {
            type: 'https://api.prudra.dev/problems/unauthorized',
            title: 'Unauthorized',
            status: 401,
            detail: 'Invalid API key',
          },
          { status: 401 },
        ),
      ),
    );

    const client = createClient();
    await expect(client.get('/test')).rejects.toThrow(PrudraAuthError);
  });

  it('throws PrudraNotFoundError on 404 response', async () => {
    mswServer.use(
      http.get(`${TEST_BASE_URL}/test`, () =>
        HttpResponse.json(
          {
            type: 'https://api.prudra.dev/problems/not-found',
            title: 'Not Found',
            status: 404,
            detail: 'Resource not found',
          },
          { status: 404 },
        ),
      ),
    );

    const client = createClient();
    await expect(client.get('/test')).rejects.toThrow(PrudraNotFoundError);
  });

  it('throws PrudraValidationError on 400 response', async () => {
    mswServer.use(
      http.post(`${TEST_BASE_URL}/test`, () =>
        HttpResponse.json(
          {
            type: 'https://api.prudra.dev/problems/validation',
            title: 'Validation Error',
            status: 400,
            detail: 'Missing required field',
          },
          { status: 400 },
        ),
      ),
    );

    const client = createClient();
    await expect(client.post('/test', {})).rejects.toThrow(
      PrudraValidationError,
    );
  });

  it('throws PrudraConflictError on 409 response', async () => {
    mswServer.use(
      http.post(`${TEST_BASE_URL}/test`, () =>
        HttpResponse.json(
          {
            type: 'https://api.prudra.dev/problems/conflict',
            title: 'Conflict',
            status: 409,
            detail: 'Vault is sealed',
          },
          { status: 409 },
        ),
      ),
    );

    const client = createClient();
    await expect(client.post('/test', {})).rejects.toThrow(
      PrudraConflictError,
    );
  });

  it('throws PrudraGoneError on 410 response', async () => {
    mswServer.use(
      http.get(`${TEST_BASE_URL}/test`, () =>
        HttpResponse.json(
          {
            type: 'https://api.prudra.dev/problems/gone',
            title: 'Gone',
            status: 410,
            detail: 'Vault expired',
          },
          { status: 410 },
        ),
      ),
    );

    const client = createClient();
    await expect(client.get('/test')).rejects.toThrow(PrudraGoneError);
  });

  it('throws PrudraRateLimitError on 429 and exposes retryAfter', async () => {
    mswServer.use(
      http.get(`${TEST_BASE_URL}/test`, () =>
        HttpResponse.json(
          {
            type: 'https://api.prudra.dev/problems/rate-limit',
            title: 'Too Many Requests',
            status: 429,
            detail: 'Rate limit exceeded',
          },
          {
            status: 429,
            headers: { 'Retry-After': '30' },
          },
        ),
      ),
    );

    const client = createClient();
    try {
      await client.get('/test');
      expect.fail('Should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(PrudraRateLimitError);
      expect((error as PrudraRateLimitError).retryAfter).toBe(30);
    }
  });

  it('throws PrudraNetworkError when fetch throws a network error', async () => {
    mswServer.use(
      http.get(`${TEST_BASE_URL}/test`, () => HttpResponse.error()),
    );

    const client = createClient();
    await expect(client.get('/test')).rejects.toThrow(PrudraNetworkError);
  });

  it('parses RFC 9457 body and populates error.type and error.detail', async () => {
    const problemType = 'https://api.prudra.dev/problems/not-found';
    const problemDetail = 'Wallet not found for this organisation';

    mswServer.use(
      http.get(`${TEST_BASE_URL}/test`, () =>
        HttpResponse.json(
          {
            type: problemType,
            title: 'Not Found',
            status: 404,
            detail: problemDetail,
          },
          { status: 404 },
        ),
      ),
    );

    const client = createClient();
    try {
      await client.get('/test');
      expect.fail('Should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(PrudraNotFoundError);
      const prudraError = error as PrudraNotFoundError;
      expect(prudraError.type).toBe(problemType);
      expect(prudraError.detail).toBe(problemDetail);
      expect(prudraError.status).toBe(404);
    }
  });

  it('times out after config.timeout milliseconds', async () => {
    initialise({
      apiKey: TEST_API_KEY,
      baseUrl: TEST_BASE_URL,
      timeout: 50,
    });
    const client = new PrudraClient(getConfig());

    mswServer.use(
      http.get(`${TEST_BASE_URL}/test`, async () => {
        // Delay longer than timeout
        await new Promise((resolve) => setTimeout(resolve, 200));
        return HttpResponse.json({ ok: true });
      }),
    );

    await expect(client.get('/test')).rejects.toThrow(PrudraNetworkError);
  });

  it('throws PrudraNotImplementedError on 501 response', async () => {
    mswServer.use(
      http.get(`${TEST_BASE_URL}/test`, () =>
        HttpResponse.json(
          {
            type: 'https://api.prudra.dev/problems/not-implemented',
            title: 'Not Implemented',
            status: 501,
            detail: 'SSE not yet available',
          },
          { status: 501 },
        ),
      ),
    );

    const client = createClient();
    await expect(client.get('/test')).rejects.toThrow(
      PrudraNotImplementedError,
    );
  });

  it('sends Content-Type header on POST requests', async () => {
    let capturedContentType = '';
    mswServer.use(
      http.post(`${TEST_BASE_URL}/test`, ({ request }) => {
        capturedContentType =
          request.headers.get('Content-Type') ?? '';
        return HttpResponse.json({ ok: true });
      }),
    );

    const client = createClient();
    await client.post('/test', { data: 'value' });
    expect(capturedContentType).toBe('application/json');
  });

  it('sends Content-Type header on PATCH requests', async () => {
    let capturedContentType = '';
    mswServer.use(
      http.patch(`${TEST_BASE_URL}/test`, ({ request }) => {
        capturedContentType =
          request.headers.get('Content-Type') ?? '';
        return HttpResponse.json({ ok: true });
      }),
    );

    const client = createClient();
    await client.patch('/test', { data: 'value' });
    expect(capturedContentType).toBe('application/json');
  });
});
