/**
 * Billing and usage metric types.
 * Used by the account/usage endpoints to display storage and vault metrics.
 */

export interface UsageMetrics {
  organisationId: string;
  periodStart: string;
  periodEnd: string;
  activeVaultCount: number;
  persistedVaultCount: number;
  storageBytesUsed: number;
  /** 5 GB in bytes */
  storageFreeBytes: number;
  /** max(0, used - free) */
  storageOverageBytes: number;
  /** e.g. "3.24" — always a string to avoid float issues */
  storageUsedGb: string;
  /** e.g. "5.00" */
  storageFreeGb: string;
  /** e.g. "0.00" */
  storageOverageGb: string;
}
