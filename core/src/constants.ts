/**
 * Stable RFC 9457 problem type URIs for programmatic error handling.
 * The server is the source of truth for quotas; these strings do not change with plan limits.
 */
export const PROBLEM_TYPES = {
  VAULT_QUOTA_EXCEEDED:
    'https://api.prudra.dev/problems/vault-quota-exceeded',
  VAULT_SEALED: 'https://api.prudra.dev/problems/vault-sealed',
  VAULT_EXPIRED: 'https://api.prudra.dev/problems/vault-expired',
  VAULT_NOT_FOUND: 'https://api.prudra.dev/problems/vault-not-found',
  PAYMENT_REQUIRED: 'https://api.prudra.dev/problems/payment-required',
  PAYMENT_EXPIRED: 'https://api.prudra.dev/problems/payment-expired',
  INVALID_CHALLENGE: 'https://api.prudra.dev/problems/invalid-challenge',
  REPLAY_DETECTED: 'https://api.prudra.dev/problems/replay-detected',
  WALLET_SUSPENDED: 'https://api.prudra.dev/problems/wallet-suspended',
  WALLET_PROVISIONING: 'https://api.prudra.dev/problems/wallet-provisioning',
  VERIFICATION_FAILED: 'https://api.prudra.dev/problems/verification-failed',
  MALFORMED_CREDENTIAL: 'https://api.prudra.dev/problems/malformed-credential',
} as const;

export type ProblemType = (typeof PROBLEM_TYPES)[keyof typeof PROBLEM_TYPES];
