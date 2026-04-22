/**
 * Wallet domain types.
 * A wallet is a custodial Tempo stablecoin wallet provisioned per organisation.
 */

/**
 * Supported stablecoin types. Extensible as new chains are added.
 * USDC_E is USDC bridged to Tempo (the current default).
 */
export type WalletCoin = 'USDC_E' | 'USDC' | 'USDT';

export type WalletProvisionStatus =
  | 'provisioning'
  | 'active'
  | 'rotating'
  | 'suspended';

export interface Wallet {
  /** Unique wallet identifier */
  id: string;
  /** Organisation that owns this wallet */
  organisationId: string;
  /** On-chain Tempo address */
  address: string;
  /** Network identifier, e.g. "tempo:4217" */
  network: string;
  /** Which stablecoin this wallet holds */
  coin: WalletCoin;
  /**
   * Opaque Prudra key version identifier for this wallet.
   * Used during key rotation to confirm which version is active.
   * Treat as an opaque string — do not parse or interpret.
   */
  keyVersion: string;
  provisionStatus: WalletProvisionStatus;
  /** When the wallet was provisioned */
  registeredAt: string;
  /** Total number of payments received */
  paymentCount: number;
}

export interface WalletBalance {
  /** Which stablecoin the balance is denominated in */
  coin: WalletCoin;
  /** Human-readable decimal, e.g. "142.50" */
  amount: string;
  /** Raw token units, e.g. "142500000" */
  raw: string;
}

export interface PaymentRecord {
  paymentId: string;
  txHash: string;
  amount: string;
  currency: string;
  /** Which coin was used for payment */
  coin: WalletCoin;
  protocol: 'x402' | 'mpp';
  vaultId: string | null;
  /** Organisation that received the payment */
  organisationId: string;
  settledAt: string;
}

export interface WithdrawalResult {
  txHash: string;
  settledAt: string;
  fee: string;
  /** Which coin was withdrawn */
  coin: WalletCoin;
}

export interface BYOWallet {
  id: string;
  organisationId: string;
  name: string | null;
  address: string;
  network: string;
  chain: string;
  chainId: number | null;
  isActive: boolean;
  amlStatus: 'pending' | 'clear' | 'flagged';
  metadata: Record<string, unknown>;
  createdAt: string;
  balances: WalletTokenBalance[];
}

export interface WalletTokenBalance {
  tokenSymbol: string;
  tokenAddress: string | null;
  formattedBalance: string;
  rawBalance: string;
  decimals: number;
  chain: string;
  updatedAt: string;
}

export interface WalletInfraTransaction {
  id: string;
  organisationId: string;
  walletId: string;
  walletType: 'byo' | 'master' | 'child';
  txHash: string;
  chain: string;
  direction: 'inbound' | 'outbound';
  fromAddress: string;
  toAddress: string;
  tokenSymbol: string;
  tokenAddress: string | null;
  formattedAmount: string;
  rawAmount: string;
  decimals: number;
  status: 'pending' | 'confirmed' | 'failed';
  createdAt: string;
}
