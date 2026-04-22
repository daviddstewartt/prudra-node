import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { Request, Response, NextFunction } from 'express';
import { initialise, resetConfig } from '@prudra/core';

import { walletMiddleware, _resetWalletCache } from '../src/wallet.middleware.js';

const MOCK_BASE_URL = 'https://api.prudra.dev';
const MOCK_API_KEY = 'prv_live_sk_test123';

let fetchSpy: ReturnType<typeof vi.fn>;

const MOCK_BYO_WALLET = {
  id: 'byo_1',
  organisationId: 'org_1',
  name: 'My Wallet',
  address: '0xabc',
  network: 'ethereum',
  chain: 'ethereum',
  chainId: 1,
  isActive: true,
  amlStatus: 'clear' as const,
  metadata: {},
  createdAt: '2026-01-01',
  balances: [],
};

const NORMALISED_WALLET = {
  id: 'byo_1',
  address: '0xabc',
  network: 'ethereum',
  chain: 'ethereum',
  coin: 'USDC',
};

function createMockReq(): Partial<Request> {
  return { wallet: undefined };
}

function createMockRes(): Partial<Response> {
  return {};
}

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

beforeEach(() => {
  initialise({ apiKey: MOCK_API_KEY, baseUrl: MOCK_BASE_URL });
  fetchSpy = vi.fn();
  vi.stubGlobal('fetch', fetchSpy);
});

afterEach(() => {
  _resetWalletCache();
  resetConfig();
  vi.restoreAllMocks();
});

describe('walletMiddleware() — default (no options)', () => {
  it('fetches active BYO wallets and attaches the first to req.wallet', async () => {
    mockFetch(200, [MOCK_BYO_WALLET]);
    const req = createMockReq();
    const next = vi.fn();
    const mw = walletMiddleware();
    await mw(req as Request, createMockRes() as Response, next);

    expect(fetchSpy).toHaveBeenCalledOnce();
    expect(fetchSpy.mock.calls[0][0]).toBe(`${MOCK_BASE_URL}/wallet-infra/byo-wallets`);
    expect(req.wallet).toEqual(NORMALISED_WALLET);
    expect(next).toHaveBeenCalledWith();
  });

  it('returns 402 when no BYO wallets are registered', async () => {
    mockFetch(200, []);
    const next = vi.fn();
    const mw = walletMiddleware();
    await mw(createMockReq() as Request, createMockRes() as Response, next);

    const err = next.mock.calls[0][0];
    expect(err).toBeDefined();
    expect(err.status).toBe(402);
  });

  it('returns 402 when all BYO wallets are inactive', async () => {
    mockFetch(200, [{ ...MOCK_BYO_WALLET, isActive: false }]);
    const next = vi.fn();
    const mw = walletMiddleware();
    await mw(createMockReq() as Request, createMockRes() as Response, next);

    const err = next.mock.calls[0][0];
    expect(err).toBeDefined();
    expect(err.status).toBe(402);
  });
});

describe('walletMiddleware({ walletId }) — specific wallet', () => {
  it('fetches the specific BYO wallet by ID', async () => {
    mockFetch(200, MOCK_BYO_WALLET);
    const req = createMockReq();
    const next = vi.fn();
    const mw = walletMiddleware({ walletId: 'byo_1' });
    await mw(req as Request, createMockRes() as Response, next);

    expect(fetchSpy).toHaveBeenCalledOnce();
    expect(fetchSpy.mock.calls[0][0]).toBe(`${MOCK_BASE_URL}/wallet-infra/byo-wallets/byo_1`);
    expect(req.wallet).toEqual(NORMALISED_WALLET);
    expect(next).toHaveBeenCalledWith();
  });

  it('forwards API errors as PrudraError', async () => {
    mockFetch(404, { type: 'not-found', detail: 'Wallet not found' });
    const next = vi.fn();
    const mw = walletMiddleware({ walletId: 'byo_missing' });
    await mw(createMockReq() as Request, createMockRes() as Response, next);

    const err = next.mock.calls[0][0];
    expect(err).toBeDefined();
    expect(err.status).toBe(404);
  });
});

describe('walletMiddleware() — error handling', () => {
  it('forwards PrudraError subclasses (e.g. network errors) directly', async () => {
    fetchSpy.mockRejectedValueOnce(new Error('network fail'));
    const next = vi.fn();
    const mw = walletMiddleware();
    await mw(createMockReq() as Request, createMockRes() as Response, next);

    const err = next.mock.calls[0][0];
    expect(err).toBeDefined();
    expect(err.name).toBe('PrudraNetworkError');
  });

  it('wraps unexpected errors as PrudraError with 500 status', async () => {
    vi.spyOn(await import('@prudra/core'), 'getConfig').mockImplementationOnce(() => {
      throw 'unexpected';
    });
    const next = vi.fn();
    const mw = walletMiddleware({ walletId: 'byo_1' });
    await mw(createMockReq() as Request, createMockRes() as Response, next);

    const err = next.mock.calls[0][0];
    expect(err).toBeDefined();
    expect(err.status).toBe(500);
  });

  it('calls next() on success', async () => {
    mockFetch(200, [MOCK_BYO_WALLET]);
    const next = vi.fn();
    const mw = walletMiddleware();
    await mw(createMockReq() as Request, createMockRes() as Response, next);
    expect(next).toHaveBeenCalledWith();
  });

  it('works as route-level middleware, not just app.use()', () => {
    const mw = walletMiddleware();
    expect(typeof mw).toBe('function');
    expect(mw.length).toBe(3);
  });
});
