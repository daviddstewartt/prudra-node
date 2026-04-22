/**
 * Express middleware — creates or resumes a vault after payment verification.
 */

import type { Request, Response, NextFunction } from 'express';
import { Vault } from '@prudra/vault';
import {
  PrudraError,
  PrudraConflictError,
  PROBLEM_TYPES,
} from '@prudra/core';

export interface VaultMiddlewareOptions {
  ttl?: string;
  description?: string | ((req: Request) => string);
}

/**
 * Express middleware that creates a Vault after payment, attaching it to req.vault.
 * Must be placed after payMiddleware().
 */
export function vaultMiddleware(
  options?: VaultMiddlewareOptions,
): (req: Request, res: Response, next: NextFunction) => Promise<void> {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Session continuation — resume the existing vault
      if (req.vaultId) {
        const vault = await Vault.resume(req.vaultId);
        req.vault = vault;
        next();
        return;
      }

      if (!req.payment) {
        throw new PrudraError(
          'vaultMiddleware must be placed after payMiddleware — req.payment is not set.',
          'https://api.prudra.dev/problems/internal-error',
          500,
        );
      }

      const description =
        typeof options?.description === 'function'
          ? options.description(req)
          : options?.description ?? req.route?.path ?? req.path;

      const vault = await Vault.create({
        description,
        ttl: options?.ttl ?? '24h',
        metadata: {
          paymentId: req.payment.paymentId,
          protocol: req.payment.protocol,
          routePath: req.route?.path ?? req.path,
        },
      });

      req.vault = vault;
      next();
    } catch (error: unknown) {
      if (
        error instanceof PrudraConflictError &&
        error.type === PROBLEM_TYPES.VAULT_QUOTA_EXCEEDED
      ) {
        res.status(402).json({
          type: PROBLEM_TYPES.VAULT_QUOTA_EXCEEDED,
          title: 'Vault Quota Exceeded',
          status: 402,
          detail:
            'Your organisation has reached its active vault limit. Upgrade your plan to create more vaults.',
        });
        return;
      }
      next(error);
    }
  };
}
