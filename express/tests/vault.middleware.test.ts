import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { Request, Response, NextFunction } from 'express';
import { initialise, resetConfig, PrudraConflictError, PROBLEM_TYPES } from '@prudra/core';

const mockVaultCreate = vi.fn();
const mockVaultResume = vi.fn();

vi.mock('@prudra/vault', () => ({
  Vault: {
    create: (...args: unknown[]) => mockVaultCreate(...args),
    resume: (...args: unknown[]) => mockVaultResume(...args),
  },
}));

import { vaultMiddleware } from '../src/vault.middleware.js';

const MOCK_VAULT = {
  id: 'vlt_123',
  vaultUrl: 'https://api.prudra.dev/vaults/vlt_123',
  eventsUrl: 'https://api.prudra.dev/vaults/vlt_123/events',
  status: 'active' as const,
  description: 'test vault',
  metadata: {},
  organisationId: 'org_1',
  createdAt: '2026-01-01',
  expiresAt: '2026-01-02',
  persistedAt: null,
  sealedAt: null,
  summary: null,
  storageBytes: 0,
};

function createMockReq(overrides?: Partial<Request>): Request {
  return {
    payment: {
      protocol: 'x402' as const,
      amount: '0.01',
      txHash: '0xabc',
      receipt: 'receipt',
      sessionId: null,
      paymentId: 'pay_1',
    },
    route: { path: '/run' },
    path: '/run',
    ...overrides,
  } as unknown as Request;
}

function createMockRes(): Response & { _status: number; _body: unknown } {
  const res: any = {
    _status: 0,
    _body: null,
    status(code: number) { res._status = code; return res; },
    json(body: unknown) { res._body = body; return res; },
  };
  return res;
}

beforeEach(() => {
  initialise({ apiKey: 'test-key', baseUrl: 'https://api.prudra.dev' });
  mockVaultCreate.mockReset();
  mockVaultResume.mockReset();
  mockVaultCreate.mockResolvedValue(MOCK_VAULT);
});

afterEach(() => {
  resetConfig();
});

describe('vaultMiddleware()', () => {
  it('creates a vault and attaches to req.vault', async () => {
    const mw = vaultMiddleware();
    const req = createMockReq();
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res as Response, next);
    expect(mockVaultCreate).toHaveBeenCalledOnce();
    expect(req.vault).toBeDefined();
  });

  it('vault.description uses options.description when string', async () => {
    const mw = vaultMiddleware({ description: 'custom desc' });
    const req = createMockReq();
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res as Response, next);
    expect(mockVaultCreate).toHaveBeenCalledWith(
      expect.objectContaining({ description: 'custom desc' }),
    );
  });

  it('vault.description calls options.description(req) when function', async () => {
    const descFn = vi.fn().mockReturnValue('dynamic desc');
    const mw = vaultMiddleware({ description: descFn });
    const req = createMockReq();
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res as Response, next);
    expect(descFn).toHaveBeenCalledWith(req);
    expect(mockVaultCreate).toHaveBeenCalledWith(
      expect.objectContaining({ description: 'dynamic desc' }),
    );
  });

  it('vault.description defaults to req.route.path when not set', async () => {
    const mw = vaultMiddleware();
    const req = createMockReq();
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res as Response, next);
    expect(mockVaultCreate).toHaveBeenCalledWith(
      expect.objectContaining({ description: '/run' }),
    );
  });

  it('vault.metadata includes paymentId, protocol, routePath', async () => {
    const mw = vaultMiddleware();
    const req = createMockReq();
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res as Response, next);
    expect(mockVaultCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: expect.objectContaining({
          paymentId: 'pay_1',
          protocol: 'x402',
          routePath: '/run',
        }),
      }),
    );
  });

  it('calls next() on success', async () => {
    const mw = vaultMiddleware();
    const req = createMockReq();
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res as Response, next);
    expect(next).toHaveBeenCalledWith();
  });

  it('returns 402 when VAULT_QUOTA_EXCEEDED', async () => {
    mockVaultCreate.mockRejectedValueOnce(
      new PrudraConflictError(PROBLEM_TYPES.VAULT_QUOTA_EXCEEDED, 'Quota exceeded'),
    );
    const mw = vaultMiddleware();
    const req = createMockReq();
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res as Response, next);
    expect(res._status).toBe(402);
    expect(res._body).toMatchObject({
      type: PROBLEM_TYPES.VAULT_QUOTA_EXCEEDED,
    });
  });

  it('calls next(error) for non-quota errors', async () => {
    mockVaultCreate.mockRejectedValueOnce(new Error('generic error'));
    const mw = vaultMiddleware();
    const req = createMockReq();
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res as Response, next);
    expect(next).toHaveBeenCalledWith(expect.any(Error));
  });

  it('throws clear error when req.payment is not set', async () => {
    const mw = vaultMiddleware();
    const req = createMockReq({ payment: undefined });
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res as Response, next);
    const err = next.mock.calls[0][0];
    expect(err.message).toContain('payMiddleware');
  });
});

describe('vaultMiddleware() — session resumption', () => {
  it('resumes the existing vault when req.vaultId is set', async () => {
    mockVaultResume.mockResolvedValueOnce(MOCK_VAULT);

    const mw = vaultMiddleware();
    const req = createMockReq({ vaultId: 'vlt_session_1' } as any);
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res as Response, next);

    expect(mockVaultResume).toHaveBeenCalledWith('vlt_session_1');
    expect(mockVaultCreate).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith();
  });

  it('creates a new vault when req.vaultId is not set', async () => {
    const mw = vaultMiddleware();
    const req = createMockReq();
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res as Response, next);

    expect(mockVaultCreate).toHaveBeenCalledOnce();
    expect(mockVaultResume).not.toHaveBeenCalled();
  });

  it('the resumed vault is attached to req.vault', async () => {
    const sessionVault = { ...MOCK_VAULT, id: 'vlt_session_2' };
    mockVaultResume.mockResolvedValueOnce(sessionVault);

    const mw = vaultMiddleware();
    const req = createMockReq({ vaultId: 'vlt_session_2' } as any);
    const res = createMockRes();
    const next = vi.fn();
    await mw(req, res as Response, next);

    expect(req.vault).toBe(sessionVault);
  });
});
