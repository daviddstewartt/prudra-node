import type { Request, Response, NextFunction } from 'express';
import { getConfig, PrudraClient, PrudraError, PrudraAuthError } from '@prudra/core';
import type { BYOWallet } from '@prudra/core';

export interface WalletMiddlewareOptions {
  walletId?: string;
}

export function walletMiddleware(options?: WalletMiddlewareOptions): (
  req: Request,
  res: Response,
  next: NextFunction,
) => Promise<void> {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (options?.walletId) {
        const wallet = await fetchBYOWallet(options.walletId);
        req.wallet = normaliseBYOWallet(wallet);
      } else {
        const defaultWallet = await getDefaultBYOWallet();
        if (!defaultWallet) {
          return next(new PrudraError(
            'No wallet configured. Register a BYO wallet to get started.',
            'https://api.prudra.dev/problems/wallet-not-configured',
            402,
            'No wallet configured.',
          ));
        }
        req.wallet = normaliseBYOWallet(defaultWallet);
      }
      next();
    } catch (error: unknown) {
      if (error instanceof PrudraError) {
        next(error);
      } else {
        next(new PrudraError(
          'Wallet lookup failed',
          'https://api.prudra.dev/problems/internal-error',
          500,
          error instanceof Error ? error.message : 'Unknown error',
        ));
      }
    }
  };
}

async function fetchBYOWallet(walletId: string): Promise<BYOWallet> {
  const client = new PrudraClient(getConfig());
  return client.get<BYOWallet>(`/wallet-infra/byo-wallets/${walletId}`);
}

async function getDefaultBYOWallet(): Promise<BYOWallet | null> {
  const client = new PrudraClient(getConfig());
  const wallets = await client.get<BYOWallet[]>('/wallet-infra/byo-wallets');
  const active = wallets.filter(w => w.isActive);
  return active.length > 0 ? active[0]! : null;
}

function normaliseBYOWallet(wallet: BYOWallet): { id: string; address: string; network: string; chain: string; coin: string } {
  return {
    id: wallet.id,
    address: wallet.address,
    network: wallet.network,
    chain: wallet.chain,
    coin: 'USDC',
  };
}

export function _resetWalletCache(): void {
  // No-op — BYO wallets are fetched fresh each time
}
