/**
 * @stub
 * vaultMiddleware() creates a Vault instance after payMiddleware()
 * has verified payment, and attaches it to req.vault.
 *
 * Implemented in @prudra/express.
 * Import from: import { vaultMiddleware } from '@prudra/express'
 *
 * For background job usage: Vault.create() or Vault.resume()
 *
 * TODO(step-4): remove stub once @prudra/express is published
 */
export function vaultMiddleware(): never {
  throw new Error(
    'vaultMiddleware() must be imported from @prudra/express, ' +
      'not @prudra/vault. For background jobs use Vault.create() ' +
      'or Vault.resume() from @prudra/vault directly.',
  );
}
