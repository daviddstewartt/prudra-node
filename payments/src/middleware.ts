/**
 * @stub
 * payMiddleware() issues a dual 402 challenge (x402 + MPP),
 * verifies payment, attaches req.payment, creates a PaymentLog,
 * and submits a RouteSnapshot to the registry.
 *
 * Implemented in @prudra/express.
 * Import from: import { payMiddleware } from '@prudra/express'
 *
 * For parsing 402 challenge responses on the calling agent side,
 * use parseChallenge() from @prudra/payments — no middleware needed.
 *
 * TODO(step-4): remove stub once @prudra/express is published
 */
export function payMiddleware(): never {
  throw new Error(
    'payMiddleware() must be imported from @prudra/express, ' +
      'not @prudra/payments. Install @prudra/express and update ' +
      'your import. For parsing 402 challenges, use ' +
      'parseChallenge() from @prudra/payments instead.',
  );
}
