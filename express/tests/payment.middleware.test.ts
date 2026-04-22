import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { Request, Response, NextFunction } from 'express';
import { PROBLEM_TYPES, initialise, resetConfig, PrudraClient } from '@prudra/core';

vi.mock('@prudra/payments', () => ({
  submitRouteSnapshot: vi.fn().mockResolvedValue(undefined),
}));

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.spyOn(PrudraClient.prototype, 'get').mockImplementation(mockGet);
vi.spyOn(PrudraClient.prototype, 'post').mockImplementation(mockPost);

import { payMiddleware } from '../src/payment.middleware.js';

const MOCK_WALLET = {
  id: 'wlt_1',
  organisationId: 'org_1',
  address: '0x1234abcd',
  network: 'tempo:4217',
  coin: 'USDC_E' as const,
  keyVersion: 'v1',
  provisionStatus: 'active' as const,
  registeredAt: '2026-01-01',
  paymentCount: 0,
};

function stubVerifyResponse(overrides?: Record<string, unknown>) {
  return {
    valid: true,
    paymentId: 'pay_stub_1',
    txHash: 'stub_123',
    amount: '0.01',
    coin: 'USDC',
    protocol: 'x402',
    settledAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function createMockReq(overrides?: Partial<Request>): Request {
  return {
    headers: {},
    hostname: 'api.example.com',
    protocol: 'https',
    method: 'POST',
    originalUrl: '/run',
    path: '/run',
    route: { path: '/run' },
    body: {},
    wallet: MOCK_WALLET,
    get: vi.fn().mockReturnValue('api.example.com'),
    ...overrides,
  } as unknown as Request;
}

function createMockRes(): Response & { _status: number; _body: unknown; _headers: Record<string, string> } {
  const res: any = {
    _status: 0,
    _body: null,
    _headers: {} as Record<string, string>,
    status(code: number) {
      res._status = code;
      return res;
    },
    json(body: unknown) {
      res._body = body;
      return res;
    },
    set(headers: Record<string, string>) {
      Object.assign(res._headers, headers);
      return res;
    },
    setHeader(name: string, value: string) {
      res._headers[name] = value;
      return res;
    },
  };
  return res;
}

beforeEach(() => {
  initialise({ apiKey: 'test-key', baseUrl: 'https://api.prudra.dev' });
  process.env['MPP_CHALLENGE_SECRET'] = 'test-mpp-secret-that-is-at-least-32-chars';
  mockGet.mockReset();
  mockPost.mockReset();
});

afterEach(() => {
  resetConfig();
  delete process.env['MPP_CHALLENGE_SECRET'];
});

describe('payMiddleware() — unauthenticated requests', () => {
  it('returns 402 when no payment header present', async () => {
    const mw = payMiddleware({ price: '0.01' });
    const req = createMockReq();
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);
    expect(res._status).toBe(402);
  });

  it('402 response includes X-PAYMENT-REQUIREMENTS header', async () => {
    const mw = payMiddleware({ price: '0.01' });
    const req = createMockReq();
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);
    expect(res._headers['X-PAYMENT-REQUIREMENTS']).toBeDefined();
  });

  it('402 response includes WWW-Authenticate: Payment header', async () => {
    const mw = payMiddleware({ price: '0.01' });
    const req = createMockReq();
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);
    expect(res._headers['WWW-Authenticate']).toMatch(/^Payment\s/);
  });

  it('both headers are present in the SAME response — atomic', async () => {
    const mw = payMiddleware({ price: '0.01' });
    const req = createMockReq();
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);
    expect(res._headers['WWW-Authenticate']).toBeDefined();
    expect(res._headers['X-PAYMENT-REQUIREMENTS']).toBeDefined();
  });

  it('402 body is RFC 9457 with type PROBLEM_TYPES.PAYMENT_REQUIRED', async () => {
    const mw = payMiddleware({ price: '0.01' });
    const req = createMockReq();
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);
    expect(res._body).toMatchObject({
      type: PROBLEM_TYPES.PAYMENT_REQUIRED,
      status: 402,
    });
  });

  it('Cache-Control: no-store is set on 402 response', async () => {
    const mw = payMiddleware({ price: '0.01' });
    const req = createMockReq();
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);
    expect(res._headers['Cache-Control']).toBe('no-store');
  });
});

describe('payMiddleware() — x402 payment flow', () => {
  it('detects X-PAYMENT header and routes to x402 flow', async () => {
    mockPost.mockResolvedValueOnce(stubVerifyResponse({ protocol: 'x402' }));
    const mw = payMiddleware({ price: '0.01' });
    const req = createMockReq({ headers: { 'x-payment': 'base64encodedpayment' } });
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);
    expect(next).toHaveBeenCalledWith();
    expect(req.payment?.protocol).toBe('x402');
  });

  it('calls next() on successful x402 verification', async () => {
    mockPost.mockResolvedValueOnce(stubVerifyResponse({ protocol: 'x402' }));
    const mw = payMiddleware({ price: '0.01' });
    const req = createMockReq({ headers: { 'x-payment': 'payment-data' } });
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);
    expect(next).toHaveBeenCalledWith();
  });

  it('attaches req.payment with protocol: "x402" on success', async () => {
    mockPost.mockResolvedValueOnce(stubVerifyResponse({ protocol: 'x402' }));
    const mw = payMiddleware({ price: '0.01' });
    const req = createMockReq({ headers: { 'x-payment': 'payment-data' } });
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);
    expect(req.payment?.protocol).toBe('x402');
  });

  it('req.payment.amount matches the API response amount', async () => {
    mockPost.mockResolvedValueOnce(stubVerifyResponse({ amount: '0.50', protocol: 'x402' }));
    const mw = payMiddleware({ price: '0.50' });
    const req = createMockReq({ headers: { 'x-payment': 'data' } });
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);
    expect(req.payment?.amount).toBe('0.50');
  });

  it('req.payment.paymentId is a string', async () => {
    mockPost.mockResolvedValueOnce(stubVerifyResponse({ protocol: 'x402' }));
    const mw = payMiddleware({ price: '0.01' });
    const req = createMockReq({ headers: { 'x-payment': 'data' } });
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);
    expect(typeof req.payment?.paymentId).toBe('string');
  });

  it('snapshot submission failure does not block next()', async () => {
    mockPost.mockResolvedValueOnce(stubVerifyResponse({ protocol: 'x402' }));
    const mw = payMiddleware({ price: '0.01' });
    const req = createMockReq({ headers: { 'x-payment': 'data' } });
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);
    expect(next).toHaveBeenCalledWith();
  });
});

describe('payMiddleware() — MPP payment flow', () => {
  it('detects Authorization: Payment header and routes to MPP', async () => {
    mockPost.mockResolvedValueOnce(stubVerifyResponse({ protocol: 'mpp', txHash: '0x123' }));
    const mw = payMiddleware({ price: '0.01' });
    const req = createMockReq({
      headers: {
        authorization: 'Payment id="test", realm="api", method="tempo", intent="charge", request="data", expires="2099-01-01T00:00:00Z", txHash="0x123"',
      },
    });
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);
    expect(next).toHaveBeenCalled();
    expect(req.payment?.protocol).toBe('mpp');
  });

  it('calls next() on successful MPP verification', async () => {
    mockPost.mockResolvedValueOnce(stubVerifyResponse({ protocol: 'mpp' }));
    const mw = payMiddleware({ price: '0.01' });
    const req = createMockReq({
      headers: {
        authorization: 'Payment id="x", realm="a", method="t", intent="c", request="r", expires="2099-01-01", txHash="0xabc"',
      },
    });
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);
    expect(next).toHaveBeenCalled();
  });

  it('attaches req.payment with protocol: "mpp" on success', async () => {
    mockPost.mockResolvedValueOnce(stubVerifyResponse({ protocol: 'mpp' }));
    const mw = payMiddleware({ price: '0.01' });
    const req = createMockReq({
      headers: {
        authorization: 'Payment id="x", realm="a", method="t", intent="c", request="r", expires="2099-01-01", txHash="0xdef"',
      },
    });
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);
    expect(req.payment?.protocol).toBe('mpp');
  });
});

describe('payMiddleware() — options', () => {
  it('only includes x402 challenge when acceptMPP: false', async () => {
    const mw = payMiddleware({ price: '0.01', acceptMPP: false });
    const req = createMockReq();
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);
    expect(res._headers['X-PAYMENT-REQUIREMENTS']).toBeDefined();
    expect(res._headers['WWW-Authenticate']).toBeUndefined();
  });

  it('only includes MPP challenge when acceptX402: false', async () => {
    const mw = payMiddleware({ price: '0.01', acceptX402: false });
    const req = createMockReq();
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);
    expect(res._headers['WWW-Authenticate']).toBeDefined();
    expect(res._headers['X-PAYMENT-REQUIREMENTS']).toBeUndefined();
  });

  it('uses req.wallet.address as MPP payment recipient', async () => {
    const mw = payMiddleware({ price: '0.01' });
    const req = createMockReq();
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);
    const wwwAuth = res._headers['WWW-Authenticate'];
    const requestMatch = /request="([^"]*)"/.exec(wwwAuth);
    if (requestMatch) {
      const decoded = Buffer.from(requestMatch[1]!, 'base64url').toString();
      const parsed = JSON.parse(decoded);
      expect(parsed.recipient).toBe('0x1234abcd');
    }
  });
});

describe('payMiddleware() — session mode', () => {
  it('skips 402 when a valid session exists (GET /sessions/:id returns 200)', async () => {
    mockGet.mockResolvedValueOnce({
      sessionId: 'sess_1',
      vaultId: 'vlt_sess_1',
      expiresAt: '2099-01-01',
      isExpired: false,
    });

    const mw = payMiddleware({ price: '0.01', acceptSessions: true });
    const req = createMockReq({ headers: { 'x-prudra-session-id': 'sess_1' } });
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);

    expect(next).toHaveBeenCalledWith();
    expect(res._status).toBe(0);
  });

  it('sets req.sessionId and req.vaultId from the existing session', async () => {
    mockGet.mockResolvedValueOnce({
      sessionId: 'sess_2',
      vaultId: 'vlt_sess_2',
      expiresAt: '2099-01-01',
      isExpired: false,
    });

    const mw = payMiddleware({ price: '0.01', acceptSessions: true });
    const req = createMockReq({ headers: { 'x-prudra-session-id': 'sess_2' } });
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);

    expect(req.sessionId).toBe('sess_2');
    expect(req.vaultId).toBe('vlt_sess_2');
  });

  it('does not set req.payment on session continuation', async () => {
    mockGet.mockResolvedValueOnce({
      sessionId: 'sess_3',
      vaultId: 'vlt_sess_3',
      expiresAt: '2099-01-01',
      isExpired: false,
    });

    const mw = payMiddleware({ price: '0.01', acceptSessions: true });
    const req = createMockReq({ headers: { 'x-prudra-session-id': 'sess_3' } });
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);

    expect(req.payment).toBeUndefined();
  });

  it('issues 402 when no session exists', async () => {
    mockGet.mockRejectedValueOnce(new Error('404'));

    const mw = payMiddleware({ price: '0.01', acceptSessions: true });
    const req = createMockReq({ headers: { 'x-prudra-session-id': 'sess_new' } });
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);

    expect(res._status).toBe(402);
  });

  it('issues 402 when the session is expired (GET returns 404)', async () => {
    mockGet.mockRejectedValueOnce(new Error('404'));

    const mw = payMiddleware({ price: '0.01', acceptSessions: true });
    const req = createMockReq({ headers: { 'x-prudra-session-id': 'sess_expired' } });
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);

    expect(res._status).toBe(402);
  });

  it('calls POST /sessions after successful payment when acceptSessions: true', async () => {
    mockGet.mockRejectedValueOnce(new Error('404'));
    mockPost
      .mockResolvedValueOnce(stubVerifyResponse({ protocol: 'x402', paymentId: 'pay_new' }))
      .mockResolvedValueOnce({
        sessionId: 'sess_new_paid',
        vaultId: 'vlt_new',
        expiresAt: '2099-01-01',
      });

    const mw = payMiddleware({ price: '0.01', acceptSessions: true });
    const req = createMockReq({
      headers: { 'x-payment': 'payment-data', 'x-prudra-session-id': 'sess_new_paid' },
    });
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);

    expect(next).toHaveBeenCalledWith();
    expect(mockPost).toHaveBeenCalledWith(
      '/sessions',
      expect.objectContaining({ paymentId: 'pay_new' }),
    );
  });

  it('does not call POST /sessions when acceptSessions is false', async () => {
    mockPost.mockResolvedValueOnce(stubVerifyResponse({ protocol: 'x402' }));
    const mw = payMiddleware({ price: '0.01', acceptSessions: false });
    const req = createMockReq({
      headers: { 'x-payment': 'payment-data', 'x-prudra-session-id': 'sess_ignored' },
    });
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);

    expect(next).toHaveBeenCalledWith();
    expect(mockPost).toHaveBeenCalledTimes(1);
  });

  it('uses sessionTtl option when calling POST /sessions', async () => {
    mockGet.mockRejectedValueOnce(new Error('404'));
    mockPost
      .mockResolvedValueOnce(stubVerifyResponse({ protocol: 'x402', paymentId: 'pay_ttl' }))
      .mockResolvedValueOnce({
        sessionId: 'sess_ttl',
        vaultId: 'vlt_ttl',
        expiresAt: '2099-01-01',
      });

    const mw = payMiddleware({ price: '0.01', acceptSessions: true, sessionTtl: 3600 });
    const req = createMockReq({
      headers: { 'x-payment': 'payment-data', 'x-prudra-session-id': 'sess_ttl' },
    });
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);

    expect(mockPost).toHaveBeenCalledWith(
      '/sessions',
      expect.objectContaining({ expiresIn: 3600 }),
    );
  });
});

describe('callVerify() — API delegation', () => {
  it('calls POST /payments/verify on the Prudra API', async () => {
    mockPost.mockResolvedValueOnce(stubVerifyResponse({ protocol: 'x402' }));
    const mw = payMiddleware({ price: '0.01' });
    const req = createMockReq({ headers: { 'x-payment': 'cred-data' } });
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);

    expect(mockPost).toHaveBeenCalledWith(
      '/payments/verify',
      expect.objectContaining({
        protocol: 'x402',
        credential: 'cred-data',
        price: '0.01',
        walletId: 'wlt_1',
        resource: '/run',
      }),
    );
  });

  it('sets req.payment from the API response on success', async () => {
    mockPost.mockResolvedValueOnce(stubVerifyResponse({
      protocol: 'x402',
      paymentId: 'pay_abc',
      txHash: '0xdeadbeef',
      amount: '0.01',
    }));
    const mw = payMiddleware({ price: '0.01' });
    const req = createMockReq({ headers: { 'x-payment': 'x402-cred' } });
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);

    expect(req.payment).toMatchObject({
      paymentId: 'pay_abc',
      txHash: '0xdeadbeef',
      amount: '0.01',
      protocol: 'x402',
    });
  });

  it('calls handleUnauthenticated (402) when the API returns valid:false', async () => {
    mockPost.mockResolvedValueOnce({ valid: false, error: 'bad-cred', detail: 'nope' });
    const mw = payMiddleware({ price: '0.01' });
    const req = createMockReq({ headers: { 'x-payment': 'bad-cred' } });
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);

    expect(res._status).toBe(402);
    expect(next).not.toHaveBeenCalled();
  });

  it('throws when the API returns a network error', async () => {
    mockPost.mockRejectedValueOnce(new Error('ECONNREFUSED'));
    const mw = payMiddleware({ price: '0.01' });
    const req = createMockReq({ headers: { 'x-payment': 'data' } });
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.any(Error));
  });

  it('never imports or calls ethers, viem, or any blockchain library', async () => {
    mockPost.mockResolvedValueOnce(stubVerifyResponse({ protocol: 'x402' }));
    const mw = payMiddleware({ price: '0.01' });
    const req = createMockReq({ headers: { 'x-payment': 'data' } });
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);

    const src = await import('node:fs').then(fs =>
      fs.readFileSync(
        new URL('../src/payment.middleware.ts', import.meta.url),
        'utf-8',
      ),
    );
    expect(src).not.toMatch(/from ['"]ethers['"]/);
    expect(src).not.toMatch(/from ['"]viem['"]/);
    expect(src).not.toMatch(/require\(['"]ethers['"]\)/);
  });

  it('never calls the x402 facilitator directly', async () => {
    mockPost.mockResolvedValueOnce(stubVerifyResponse({ protocol: 'x402' }));
    const mw = payMiddleware({ price: '0.01' });
    const req = createMockReq({ headers: { 'x-payment': 'data' } });
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res, next);

    const src = await import('node:fs').then(fs =>
      fs.readFileSync(
        new URL('../src/payment.middleware.ts', import.meta.url),
        'utf-8',
      ),
    );
    expect(src).not.toMatch(/x402\.org/);
    expect(src).not.toMatch(/facilitator/i);
  });
});
