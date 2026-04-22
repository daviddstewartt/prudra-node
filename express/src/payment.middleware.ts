/**
 * Express payment middleware — dual-challenge generation and
 * payment verification via the Prudra API.
 *
 * The SDK never verifies payments itself — it delegates to
 * POST /payments/verify on the API server, which has access
 * to the x402 verifier, Tempo RPC, and the database.
 */

import type { Request, Response, NextFunction } from 'express';
import {
  PrudraError,
  PROBLEM_TYPES,
  getConfig,
  PrudraClient,
} from '@prudra/core';
import type { RawRequestCapture } from '@prudra/core';
import { submitRouteSnapshot } from '@prudra/payments';

export interface PayMiddlewareOptions {
  price: string;
  description?: string;
  acceptX402?: boolean;
  acceptMPP?: boolean;
  acceptSessions?: boolean;
  sessionTtl?: number;
  disableSnapshot?: boolean;
  currency?: string;
}


interface ChallengeStrings {
  mpp: string;
  x402: string;
}

interface VerifyResponse {
  valid: boolean;
  paymentId: string;
  txHash?: string;
  amount?: string;
  coin?: string;
  protocol?: string;
  settledAt?: string;
  error?: string;
  detail?: string;
}

/**
 * Express middleware that enforces payment for a route.
 * Generates atomic dual challenges for unauthenticated requests.
 */
export function payMiddleware(
  options: PayMiddlewareOptions,
): (req: Request, res: Response, next: NextFunction) => Promise<void> {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const sessionId = (req.headers['x-prudra-session-id'] as string | undefined) ||
      (req.headers['X-PRUDRA-SESSION-ID'] as string | undefined);

      // ── STEP A: Check for existing session ─────────────────────────
      if (options.acceptSessions && sessionId) {
        try {
          const client = new PrudraClient(getConfig());
          const existing = await client.get<{
            sessionId: string;
            vaultId: string;
            expiresAt: string;
            isExpired: boolean;
          }>(`/sessions/${encodeURIComponent(sessionId)}`);

          if (existing && !existing.isExpired) {
            req.sessionId = sessionId;
            req.vaultId = existing.vaultId;
            res.setHeader('X-PRUDRA-SESSION-ID', existing.sessionId);
            return next();
          }
        } catch {
          // 404 or network error — fall through to payment flow
        }
      }

      // ── STEP B: Detect payment protocol ────────────────────────────
      const protocol = detectProtocol(req);
      if (!protocol) {
        await handleUnauthenticated(req, res, options);
        return;
      }

      // ── STEP C: Verify via Prudra API ──────────────────────────────
      const passed = await callVerify(req, res, protocol, options);
      if (!passed) return;

      if (options.disableSnapshot !== true) {
        submitSnapshot(req, options, protocol);
      }

      // ── STEP D: Create session if session mode ─────────────────────
      if (options.acceptSessions && req.payment) {
        try {
          const client = new PrudraClient(getConfig());
          const newSession = await client.post<{
            sessionId: string;
            vaultId: string;
            expiresAt: string;
          }>('/sessions', {
            paymentId: req.payment.paymentId,
            expiresIn: options.sessionTtl ?? 86400,
          });

          res.setHeader('X-PRUDRA-SESSION-ID', newSession.sessionId);

          req.payment.sessionId = newSession.sessionId;
          req.sessionId = newSession.sessionId;
          req.vaultId = newSession.vaultId;
        } catch {
          // Session creation failed — continue without session
        }
      }

      next();
    } catch (error: unknown) {
      next(error);
    }
  };
}

function detectProtocol(req: Request): 'x402' | 'mpp' | null {
  const auth = req.headers['authorization'];
  if (typeof auth === 'string' && auth.startsWith('Payment ')) return 'mpp';
  if (req.headers['x-payment']) return 'x402';
  return null;
}

/**
 * Calls POST /payments/verify on the Prudra API.
 * Returns true if payment is valid, false otherwise (402 issued).
 */
async function callVerify(
  req: Request,
  res: Response,
  protocol: 'x402' | 'mpp',
  options: PayMiddlewareOptions,
): Promise<boolean> {
  if (!req.wallet) {
    throw new PrudraError(
      'walletMiddleware must be placed before payMiddleware — req.wallet is not set',
      'https://api.prudra.dev/problems/internal-error',
      500,
    );
  }

  const credential = protocol === 'x402'
    ? (req.headers['x-payment'] as string)
    : (req.headers['authorization'] as string);

  const client = new PrudraClient(getConfig());

  let result: VerifyResponse;
  try {
    result = await client.post<VerifyResponse>('/payments/verify', {
      protocol,
      credential,
      price: options.price,
      currency: options.currency ?? 'USD',
      walletId: req.wallet.id,
      resource: req.route?.path ?? req.path,
      description: options.description,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    throw new PrudraError(
      `Payment verification failed: ${message}`,
      'https://api.prudra.dev/problems/internal-error',
      500,
    );
  }

  if (!result.valid) {
    res.status(402).json({
      type:   PROBLEM_TYPES.VERIFICATION_FAILED,
      title:  'Payment Failed',
      status: 402,
      detail: result.detail ?? 'Payment verification failed. Submit a new payment.',
      error:  result.error,
    });
    return false;
  }

  req.payment = {
    protocol: result.protocol as 'x402' | 'mpp' ?? protocol,
    amount: result.amount ?? options.price,
    txHash: result.txHash ?? '',
    receipt: credential,
    sessionId: null,
    paymentId: result.paymentId,
  };

  return true;
}



async function handleUnauthenticated(
  req: Request,
  res: Response,
  options: PayMiddlewareOptions,
): Promise<void> {
  if (!req.wallet) {
    throw new PrudraError(
      'walletMiddleware must be placed before payMiddleware',
      'https://api.prudra.dev/problems/internal-error',
      500,
    );
  }

  const client = new PrudraClient(getConfig());
  const challenge = await client.post<ChallengeStrings>('/payments/challenge', {
    walletId: req.wallet.id,
    hostname: req.hostname,
    price: options.price,
    description: options.description,
    acceptX402: options.acceptX402,
    acceptMPP: options.acceptMPP,
    intent: options.acceptSessions ? 'session' : 'charge',
  });


  const headers: Record<string, string> = {
    'Cache-Control': 'no-store',
  };
  if (challenge.mpp) headers['WWW-Authenticate'] = challenge.mpp;
  if (challenge.x402) headers['X-PAYMENT-REQUIREMENTS'] = challenge.x402;

  res.set(headers);
  res.status(402).json({
    type: PROBLEM_TYPES.PAYMENT_REQUIRED,
    title: 'Payment Required',
    status: 402,
    detail:
      'Payment required. See WWW-Authenticate (MPP) or X-PAYMENT-REQUIREMENTS (x402).',
  });
}



function submitSnapshot(
  req: Request,
  options: PayMiddlewareOptions,
  protocol: 'x402' | 'mpp',
): void {
  try {
    const capture: RawRequestCapture = {
      url: `${req.protocol}://${req.get('host')}${req.originalUrl}`,
      method: req.method,
      headers: req.headers as Record<string, string>,
      routePattern: req.route?.path ?? req.path,
      body: (req.body as Record<string, unknown>) ?? {},
      bodyContentType: req.get('content-type') ?? null,
      amount: options.price,
      protocol,
    };
    submitRouteSnapshot(capture).catch(() => {});
  } catch {
    // Fire-and-forget — never block the request
  }
}


