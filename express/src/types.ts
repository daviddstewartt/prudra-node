/**
 * Express request augmentation for Prudra middleware.
 */

import type { Vault } from '@prudra/vault';

export interface NormalisedWallet {
  id: string;
  address: string;
  network: string;
  chain: string;
  coin: string;
}

export interface PrudraPaymentContext {
  protocol: 'x402' | 'mpp';
  amount: string;
  txHash: string;
  receipt: string;
  sessionId: string | null;
  paymentId: string;
}

declare global {
  namespace Express {
    interface Request {
      wallet?: NormalisedWallet;
      payment?: PrudraPaymentContext;
      vault?: Vault;
      sessionId?: string;
      vaultId?: string;
    }
  }
}

export {};
