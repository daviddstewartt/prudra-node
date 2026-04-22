import { describe, it, expect, beforeEach } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from './setup.js';
import {
  initialise,
  resetConfig,
  PrudraNotInitialisedError,
  PrudraNotFoundError,
  PrudraAuthError,
  PrudraValidationError,
  PROBLEM_TYPES,
} from '@prudra/core';
import {
  getWallet,
  provisionWallet,
  getBalance,
  getHistory,
  withdraw,
  walletMiddleware,
} from '../src/index.js';

const TEST_BASE_URL = 'https://test-api.prudra.dev';
const TEST_API_KEY = 'prv_test_sk_wallet123';

const MOCK_WALLET = {
  id: 'wallet_abc123',
  organisationId: 'org_xyz789',
  address: '0xabc123def456',
  network: 'tempo:4217',
  coin: 'USDC_E' as const,
  keyVersion: 'v1',
  provisionStatus: 'active' as const,
  registeredAt: '2025-01-15T10:00:00.000Z',
  paymentCount: 42,
};

const MOCK_BALANCE = {
  coin: 'USDC_E' as const,
  amount: '142.50',
  raw: '142500000',
};

function initSdk(): void {
  initialise({
    apiKey: TEST_API_KEY,
    baseUrl: TEST_BASE_URL,
    timeout: 5000,
  });
}

describe('getWallet()', () => {
  beforeEach(() => {
    resetConfig();
  });

  it('calls GET /wallets/me and returns a Wallet object', async () => {
    initSdk();
    mswServer.use(
      http.get(`${TEST_BASE_URL}/wallets/me`, () =>
        HttpResponse.json(MOCK_WALLET),
      ),
    );

    const wallet = await getWallet();
    expect(wallet.address).toBe(MOCK_WALLET.address);
    expect(wallet.network).toBe('tempo:4217');
  });

  it('returned Wallet includes organisationId field', async () => {
    initSdk();
    mswServer.use(
      http.get(`${TEST_BASE_URL}/wallets/me`, () =>
        HttpResponse.json(MOCK_WALLET),
      ),
    );

    const wallet = await getWallet();
    expect(wallet.organisationId).toBe('org_xyz789');
  });

  it('returned Wallet includes coin field of type WalletCoin', async () => {
    initSdk();
    mswServer.use(
      http.get(`${TEST_BASE_URL}/wallets/me`, () =>
        HttpResponse.json(MOCK_WALLET),
      ),
    );

    const wallet = await getWallet();
    expect(wallet.coin).toBe('USDC_E');
    expect(['USDC_E', 'USDC', 'USDT']).toContain(wallet.coin);
  });

  it('throws PrudraNotInitialisedError if initialise() not called', async () => {
    // resetConfig() already called in beforeEach — SDK is uninitialised
    await expect(getWallet()).rejects.toThrow(PrudraNotInitialisedError);
  });

  it('throws PrudraNotFoundError if no wallet provisioned', async () => {
    initSdk();
    mswServer.use(
      http.get(`${TEST_BASE_URL}/wallets/me`, () =>
        HttpResponse.json(
          {
            type: 'https://api.prudra.dev/problems/not-found',
            title: 'Not Found',
            status: 404,
            detail: 'No wallet found',
          },
          { status: 404 },
        ),
      ),
    );

    await expect(getWallet()).rejects.toThrow(PrudraNotFoundError);
  });

  it('throws PrudraAuthError on 401', async () => {
    initSdk();
    mswServer.use(
      http.get(`${TEST_BASE_URL}/wallets/me`, () =>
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

    await expect(getWallet()).rejects.toThrow(PrudraAuthError);
  });
});

describe('provisionWallet()', () => {
  beforeEach(() => {
    resetConfig();
  });

  it('calls GET /wallets/me first — always', async () => {
    initSdk();
    let getCallCount = 0;
    mswServer.use(
      http.get(`${TEST_BASE_URL}/wallets/me`, () => {
        getCallCount++;
        return HttpResponse.json(MOCK_WALLET);
      }),
    );

    await provisionWallet();
    expect(getCallCount).toBe(1);
  });

  it('returns existing wallet without calling POST when wallet exists', async () => {
    initSdk();
    let postCalled = false;
    mswServer.use(
      http.get(`${TEST_BASE_URL}/wallets/me`, () =>
        HttpResponse.json(MOCK_WALLET),
      ),
      http.post(`${TEST_BASE_URL}/wallets`, () => {
        postCalled = true;
        return HttpResponse.json(MOCK_WALLET);
      }),
    );

    const wallet = await provisionWallet();
    expect(wallet.address).toBe(MOCK_WALLET.address);
    expect(postCalled).toBe(false);
  });

  it('calls POST /wallets when GET returns 404', async () => {
    initSdk();
    let postCalled = false;
    mswServer.use(
      http.get(`${TEST_BASE_URL}/wallets/me`, () =>
        HttpResponse.json(
          {
            type: 'https://api.prudra.dev/problems/not-found',
            title: 'Not Found',
            status: 404,
            detail: 'No wallet found',
          },
          { status: 404 },
        ),
      ),
      http.post(`${TEST_BASE_URL}/wallets`, () => {
        postCalled = true;
        return HttpResponse.json(MOCK_WALLET);
      }),
    );

    const wallet = await provisionWallet();
    expect(postCalled).toBe(true);
    expect(wallet.address).toBe(MOCK_WALLET.address);
  });

  it('returns the newly created wallet after POST', async () => {
    initSdk();
    const newWallet = { ...MOCK_WALLET, id: 'wallet_new123' };
    mswServer.use(
      http.get(`${TEST_BASE_URL}/wallets/me`, () =>
        HttpResponse.json(
          {
            type: 'https://api.prudra.dev/problems/not-found',
            title: 'Not Found',
            status: 404,
          },
          { status: 404 },
        ),
      ),
      http.post(`${TEST_BASE_URL}/wallets`, () =>
        HttpResponse.json(newWallet),
      ),
    );

    const wallet = await provisionWallet();
    expect(wallet.id).toBe('wallet_new123');
  });

  it('does NOT call POST if GET /wallets/me returns 200', async () => {
    initSdk();
    let postCalled = false;
    mswServer.use(
      http.get(`${TEST_BASE_URL}/wallets/me`, () =>
        HttpResponse.json(MOCK_WALLET),
      ),
      http.post(`${TEST_BASE_URL}/wallets`, () => {
        postCalled = true;
        return HttpResponse.json(MOCK_WALLET);
      }),
    );

    await provisionWallet();
    expect(postCalled).toBe(false);
  });

  it('re-throws errors that are not 404 — does not swallow them', async () => {
    initSdk();
    mswServer.use(
      http.get(`${TEST_BASE_URL}/wallets/me`, () =>
        HttpResponse.json(
          {
            type: 'https://api.prudra.dev/problems/unauthorized',
            title: 'Unauthorized',
            status: 401,
            detail: 'Bad key',
          },
          { status: 401 },
        ),
      ),
    );

    await expect(provisionWallet()).rejects.toThrow(PrudraAuthError);
  });

  it('is safe to call twice in a row — second call returns same wallet', async () => {
    initSdk();
    let getCallCount = 0;
    mswServer.use(
      http.get(`${TEST_BASE_URL}/wallets/me`, () => {
        getCallCount++;
        return HttpResponse.json(MOCK_WALLET);
      }),
    );

    const first = await provisionWallet();
    const second = await provisionWallet();
    expect(first.address).toBe(second.address);
    expect(getCallCount).toBe(2);
  });
});

describe('getBalance()', () => {
  beforeEach(() => {
    resetConfig();
  });

  it('calls GET /wallets/me/balance and returns WalletBalance', async () => {
    initSdk();
    mswServer.use(
      http.get(`${TEST_BASE_URL}/wallets/me/balance`, () =>
        HttpResponse.json(MOCK_BALANCE),
      ),
    );

    const balance = await getBalance();
    expect(balance.amount).toBe('142.50');
  });

  it('returned balance includes coin field matching wallet coin', async () => {
    initSdk();
    mswServer.use(
      http.get(`${TEST_BASE_URL}/wallets/me/balance`, () =>
        HttpResponse.json(MOCK_BALANCE),
      ),
    );

    const balance = await getBalance();
    expect(balance.coin).toBe('USDC_E');
  });

  it('balance amount is a string, not a number', async () => {
    initSdk();
    mswServer.use(
      http.get(`${TEST_BASE_URL}/wallets/me/balance`, () =>
        HttpResponse.json(MOCK_BALANCE),
      ),
    );

    const balance = await getBalance();
    expect(typeof balance.amount).toBe('string');
  });

  it('balance raw is a string, not a number', async () => {
    initSdk();
    mswServer.use(
      http.get(`${TEST_BASE_URL}/wallets/me/balance`, () =>
        HttpResponse.json(MOCK_BALANCE),
      ),
    );

    const balance = await getBalance();
    expect(typeof balance.raw).toBe('string');
  });
});

describe('getHistory()', () => {
  beforeEach(() => {
    resetConfig();
  });

  const mockHistory = {
    data: [
      {
        paymentId: 'pay_1',
        txHash: '0xabc',
        amount: '10.00',
        currency: 'USD',
        coin: 'USDC_E' as const,
        protocol: 'x402' as const,
        vaultId: 'vault_1',
        organisationId: 'org_xyz789',
        settledAt: '2025-01-15T10:00:00.000Z',
      },
    ],
    total: 1,
    limit: 20,
    offset: 0,
  };

  it('calls GET /wallets/me/history with default limit=20 offset=0', async () => {
    initSdk();
    let capturedUrl = '';
    mswServer.use(
      http.get(`${TEST_BASE_URL}/wallets/me/history`, ({ request }) => {
        capturedUrl = request.url;
        return HttpResponse.json(mockHistory);
      }),
    );

    await getHistory();
    const url = new URL(capturedUrl);
    expect(url.searchParams.get('limit')).toBe('20');
    expect(url.searchParams.get('offset')).toBe('0');
  });

  it('passes limit and offset as query params when provided', async () => {
    initSdk();
    let capturedUrl = '';
    mswServer.use(
      http.get(`${TEST_BASE_URL}/wallets/me/history`, ({ request }) => {
        capturedUrl = request.url;
        return HttpResponse.json({ ...mockHistory, limit: 50, offset: 10 });
      }),
    );

    await getHistory({ limit: 50, offset: 10 });
    const url = new URL(capturedUrl);
    expect(url.searchParams.get('limit')).toBe('50');
    expect(url.searchParams.get('offset')).toBe('10');
  });

  it('returns PaginatedResponse<PaymentRecord>', async () => {
    initSdk();
    mswServer.use(
      http.get(`${TEST_BASE_URL}/wallets/me/history`, () =>
        HttpResponse.json(mockHistory),
      ),
    );

    const result = await getHistory();
    expect(result.data).toHaveLength(1);
    expect(result.total).toBe(1);
    expect(result.limit).toBe(20);
    expect(result.offset).toBe(0);
  });

  it('each PaymentRecord includes coin and organisationId fields', async () => {
    initSdk();
    mswServer.use(
      http.get(`${TEST_BASE_URL}/wallets/me/history`, () =>
        HttpResponse.json(mockHistory),
      ),
    );

    const result = await getHistory();
    const record = result.data[0];
    expect(record).toBeDefined();
    expect(record!.coin).toBe('USDC_E');
    expect(record!.organisationId).toBe('org_xyz789');
  });
});

describe('withdraw()', () => {
  beforeEach(() => {
    resetConfig();
  });

  const mockWithdrawal = {
    txHash: '0xdef456',
    settledAt: '2025-01-15T11:00:00.000Z',
    fee: '0.01',
    coin: 'USDC_E' as const,
  };

  it('calls POST /wallets/withdraw with to, amount, and coin in body', async () => {
    initSdk();
    let capturedBody: Record<string, unknown> | null = null;
    mswServer.use(
      http.post(`${TEST_BASE_URL}/wallets/withdraw`, async ({ request }) => {
        capturedBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(mockWithdrawal);
      }),
    );

    await withdraw({
      to: '0xdestination',
      amount: '50.00',
      coin: 'USDC_E',
    });
    expect(capturedBody).toEqual({
      to: '0xdestination',
      amount: '50.00',
      coin: 'USDC_E',
    });
  });

  it('uses wallet default coin when coin param is not provided', async () => {
    initSdk();
    let capturedBody: Record<string, unknown> | null = null;
    mswServer.use(
      http.post(`${TEST_BASE_URL}/wallets/withdraw`, async ({ request }) => {
        capturedBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(mockWithdrawal);
      }),
    );

    await withdraw({ to: '0xdestination', amount: '50.00' });
    // coin should not be in the body when not provided
    expect(capturedBody).toEqual({
      to: '0xdestination',
      amount: '50.00',
    });
  });

  it('returns WithdrawalResult with txHash, settledAt, fee, coin', async () => {
    initSdk();
    mswServer.use(
      http.post(`${TEST_BASE_URL}/wallets/withdraw`, () =>
        HttpResponse.json(mockWithdrawal),
      ),
    );

    const result = await withdraw({ to: '0xdest', amount: '50.00' });
    expect(result.txHash).toBe('0xdef456');
    expect(result.settledAt).toBe('2025-01-15T11:00:00.000Z');
    expect(result.fee).toBe('0.01');
    expect(result.coin).toBe('USDC_E');
  });

  it('throws PrudraValidationError when amount is not valid', async () => {
    initSdk();
    mswServer.use(
      http.post(`${TEST_BASE_URL}/wallets/withdraw`, () =>
        HttpResponse.json(
          {
            type: 'https://api.prudra.dev/problems/validation',
            title: 'Validation Error',
            status: 400,
            detail: 'amount must be a valid decimal string',
          },
          { status: 400 },
        ),
      ),
    );

    await expect(
      withdraw({ to: '0xdest', amount: 'not-a-number' }),
    ).rejects.toThrow(PrudraValidationError);
  });
});

describe('walletMiddleware()', () => {
  it('throws an error containing the string "@prudra/express"', () => {
    expect(() => walletMiddleware()).toThrow('@prudra/express');
  });

  it('throws an error mentioning provisionWallet() as the alternative', () => {
    expect(() => walletMiddleware()).toThrow('provisionWallet()');
  });
});

describe('PROBLEM_TYPES', () => {
  it('VAULT_QUOTA_EXCEEDED is a stable problem URI', () => {
    expect(PROBLEM_TYPES.VAULT_QUOTA_EXCEEDED).toMatch(
      /^https:\/\/api\.prudra\.dev\/problems\//,
    );
  });
});
