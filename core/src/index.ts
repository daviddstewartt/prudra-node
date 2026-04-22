/**
 * @prudra/core — Prudra SDK core package.
 * Provides initialisation, HTTP client, types, and errors.
 *
 * Re-exports only. No logic lives here.
 */

// Configuration
export {
  initialise,
  getConfig,
  resetConfig,
  getConfigForRequests,
} from './config.js';
export type { PrudraConfig, ResolvedPrudraConfig } from './config.js';

// HTTP client
export { PrudraClient } from './client.js';
export type { RequestOptions } from './client.js';

// Errors
export {
  PrudraError,
  PrudraAuthError,
  PrudraNotFoundError,
  PrudraValidationError,
  PrudraPaymentRequiredError,
  PrudraConflictError,
  PrudraGoneError,
  PrudraRateLimitError,
  PrudraNetworkError,
  PrudraParseError,
  PrudraNotInitialisedError,
  PrudraNotImplementedError,
} from './errors.js';

// Types — API
export type { PaginatedResponse, Problem } from './types/api.js';

// Types — Organisation & Billing
export type {
  OrganisationType,
  OrganisationRole,
  SubscriptionPlan,
  SubscriptionStatus,
  Account,
  Organisation,
  OrganisationMember,
  Subscription,
  OrganisationWithSubscription,
} from './types/organisation.js';
export type { UsageMetrics } from './types/billing.js';

// Types — Wallet
export type {
  WalletCoin,
  Wallet,
  WalletProvisionStatus,
  WalletBalance,
  PaymentRecord,
  WithdrawalResult,
  BYOWallet,
  WalletTokenBalance,
  WalletInfraTransaction,
} from './types/wallet.js';

// Types — Payment
export type {
  PaymentReceipt,
  VerifyReceiptResult,
  PaymentLog,
  PaymentLogSummary,
  PaymentSession,
} from './types/payment.js';

// Types — Vault
export type {
  VaultStatus,
  Vault,
  VaultManifest,
  VaultDocument,
  VaultFile,
  VaultEvent,
  VaultQuotaStatus,
} from './types/vault.js';

// Types — Webhook
export type { Webhook, WebhookDelivery } from './types/webhook.js';

// Types — Registry
export type {
  NormalisedHeader,
  NormalisedParam,
  RawRequestCapture,
  RouteSnapshot,
  RouteEntry,
} from './types/registry.js';

// Problem type constants
export { PROBLEM_TYPES } from './constants.js';
export type { ProblemType } from './constants.js';
