/**
 * Vault domain types.
 * A vault is a persistent async workspace for files, documents, and events.
 */

export type VaultStatus = 'active' | 'sealed' | 'persisted' | 'expired';

export interface Vault {
  id: string;
  /** Organisation that owns this vault */
  organisationId: string;
  status: VaultStatus;
  description: string | null;
  metadata: Record<string, unknown>;
  paymentId: string | null;
  sessionId: string | null;
  createdAt: string;
  /** null if the vault is persisted (no expiry) */
  expiresAt: string | null;
  /** When the vault was persisted, null if not persisted */
  persistedAt: string | null;
  sealedAt: string | null;
  summary: string | null;
  /** Total size of all files in the vault, in bytes */
  storageBytes: number;
  vaultUrl: string;
  eventsUrl: string;
}

export interface VaultManifest extends Vault {
  documents: VaultDocument[];
  files: VaultFile[];
  events: VaultEvent[];
}

export interface VaultDocument {
  id: string;
  name: string;
  addedAt: string;
  /** Always https://assets.prudra.dev/... — never a direct GCS URL */
  url: string;
}

export interface VaultFile {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  addedAt: string;
  /** Always https://assets.prudra.dev/... — never a direct GCS URL */
  url: string;
}

export interface VaultEvent {
  event: string;
  payload: Record<string, unknown>;
  timestamp: string;
}

export interface VaultQuotaStatus {
  organisationId: string;
  activeVaultCount: number;
  /** null means unlimited (pro tier) */
  maxActiveVaults: number | null;
  atLimit: boolean;
  plan: 'hobby' | 'pro' | 'enterprise';
}
