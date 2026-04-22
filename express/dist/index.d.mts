import { Vault } from '@prudra/vault';
import { Request, Response, NextFunction } from 'express';

/**
 * Express request augmentation for Prudra middleware.
 */

interface NormalisedWallet {
    id: string;
    address: string;
    network: string;
    chain: string;
    coin: string;
}
interface PrudraPaymentContext {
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

interface WalletMiddlewareOptions {
    walletId?: string;
}
declare function walletMiddleware(options?: WalletMiddlewareOptions): (req: Request, res: Response, next: NextFunction) => Promise<void>;

/**
 * Express payment middleware — dual-challenge generation and
 * payment verification via the Prudra API.
 *
 * The SDK never verifies payments itself — it delegates to
 * POST /payments/verify on the API server, which has access
 * to the x402 verifier, Tempo RPC, and the database.
 */

interface PayMiddlewareOptions {
    price: string;
    description?: string;
    acceptX402?: boolean;
    acceptMPP?: boolean;
    acceptSessions?: boolean;
    sessionTtl?: number;
    disableSnapshot?: boolean;
    currency?: string;
}
/**
 * Express middleware that enforces payment for a route.
 * Generates atomic dual challenges for unauthenticated requests.
 */
declare function payMiddleware(options: PayMiddlewareOptions): (req: Request, res: Response, next: NextFunction) => Promise<void>;

/**
 * Express middleware — creates or resumes a vault after payment verification.
 */

interface VaultMiddlewareOptions {
    ttl?: string;
    description?: string | ((req: Request) => string);
}
/**
 * Express middleware that creates a Vault after payment, attaching it to req.vault.
 * Must be placed after payMiddleware().
 */
declare function vaultMiddleware(options?: VaultMiddlewareOptions): (req: Request, res: Response, next: NextFunction) => Promise<void>;

export { type PayMiddlewareOptions, type PrudraPaymentContext, type VaultMiddlewareOptions, type WalletMiddlewareOptions, payMiddleware, vaultMiddleware, walletMiddleware };
