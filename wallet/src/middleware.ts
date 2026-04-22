/**
 * @stub
 * walletMiddleware() provisions the organisation's wallet (if one
 * does not already exist) and attaches it to req.wallet on each
 * request. It calls provisionWallet() internally, which is idempotent.
 *
 * This function is implemented in @prudra/express.
 * Import from there: import { walletMiddleware } from '@prudra/express'
 *
 * If you need to provision a wallet outside of Express middleware
 * (e.g. in Next.js app initialisation), use provisionWallet() from
 * this package directly.
 *
 * TODO(step-4): remove stub once @prudra/express is published
 */
export function walletMiddleware(): never {
  throw new Error(
    'walletMiddleware() must be imported from @prudra/express, ' +
      'not @prudra/wallet. Install @prudra/express and update your ' +
      'import. To provision a wallet outside of Express, use ' +
      'provisionWallet() from @prudra/wallet instead.',
  );
}
