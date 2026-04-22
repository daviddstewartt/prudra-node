/**
 * SDK configuration module.
 * Call initialise() once at app startup. All packages read from getConfig().
 */
interface PrudraConfig {
    apiKey: string;
    baseUrl?: string;
    timeout?: number;
    userAgent?: string;
}
type ResolvedPrudraConfig = Required<PrudraConfig>;
/**
 * Initialise the Prudra SDK with an API key and optional overrides.
 * Must be called once before any other SDK function.
 *
 * @param config - SDK configuration including apiKey
 */
declare function initialise(config: PrudraConfig): void;
/**
 * Returns the current SDK configuration.
 * Throws PrudraNotInitialisedError if initialise() has not been called.
 *
 * @returns The resolved configuration with all defaults applied
 * @throws {PrudraNotInitialisedError} if initialise() was never called
 */
declare function getConfig(): ResolvedPrudraConfig;
/**
 * Clears the current configuration.
 * Only for test use — allows tests to verify uninitialised behaviour.
 */
declare function resetConfig(): void;
/**
 * Returns the active config, or default connection settings when `initialise()`
 * was not called. Used for read-only vault access via access token only
 * (`Vault.open`) — no API key required.
 */
declare function getConfigForRequests(): ResolvedPrudraConfig;

/**
 * Typed HTTP client for the Prudra API.
 * Wraps fetch with authentication, error mapping, and timeout.
 */

interface RequestOptions {
    /** Override auth for vault access tokens (read-only operations). */
    accessToken?: string;
    /** Additional headers to merge into the request. */
    headers?: Record<string, string>;
}
declare class PrudraClient {
    private readonly config;
    constructor(config: ResolvedPrudraConfig);
    /**
     * Makes an authenticated GET request.
     * @param path - API path, e.g. "/wallets/me"
     * @param options - Optional auth override or headers
     * @returns Parsed JSON response body
     */
    get<T>(path: string, options?: RequestOptions): Promise<T>;
    /**
     * Makes an authenticated POST request.
     * @param path - API path, e.g. "/wallets"
     * @param body - Request body (will be JSON-serialised)
     * @param options - Optional auth override or headers
     * @returns Parsed JSON response body
     */
    post<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T>;
    /**
     * Makes an authenticated PATCH request.
     * @param path - API path, e.g. "/webhooks/abc123"
     * @param body - Request body (will be JSON-serialised)
     * @param options - Optional auth override or headers
     * @returns Parsed JSON response body
     */
    patch<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T>;
    /**
     * Makes an authenticated DELETE request.
     * @param path - API path, e.g. "/api-keys/abc123"
     * @param options - Optional auth override or headers
     * @returns Parsed JSON response body
     */
    delete<T>(path: string, options?: RequestOptions): Promise<T>;
    /**
     * Central request method. All HTTP methods route through here.
     * Handles auth, serialisation, timeout, and error mapping.
     */
    private request;
    /** Builds the request headers for a given method and options. */
    private buildHeaders;
    /** Parses the response and maps errors to typed exceptions. */
    private handleResponse;
    /** Attempts to parse the response body as JSON. */
    private parseResponseBody;
    /** Tries to parse the error response body as an RFC 9457 Problem. */
    private tryParseProblem;
    /**
     * Maps an HTTP response + RFC 9457 body to the correct PrudraError subclass.
     * Maps by status code first, then refines by type URI.
     */
    private createError;
}

/**
 * Typed error hierarchy for the Prudra SDK.
 * Each class maps to a specific HTTP status / RFC 9457 problem type.
 * Developers catch specific subclasses using instanceof.
 */
/** Base error class for all Prudra SDK errors. */
declare class PrudraError extends Error {
    readonly type: string;
    readonly status: number;
    readonly detail: string | undefined;
    constructor(message: string, type: string, status: number, detail?: string);
}
/** 401 — Missing or invalid API key or access token. */
declare class PrudraAuthError extends PrudraError {
    constructor(type: string, detail?: string);
}
/** 404 — Vault, payment, webhook, or wallet not found. */
declare class PrudraNotFoundError extends PrudraError {
    constructor(type: string, detail?: string);
}
/** 400 — Invalid request body or query parameters. */
declare class PrudraValidationError extends PrudraError {
    readonly fields: Record<string, string> | undefined;
    constructor(type: string, detail?: string, fields?: Record<string, string>);
}
/** 402 — Payment required (the 402 challenge). */
declare class PrudraPaymentRequiredError extends PrudraError {
    constructor(type: string, detail?: string);
}
/** 409 — Conflict, e.g. writing to a sealed vault. */
declare class PrudraConflictError extends PrudraError {
    constructor(type: string, detail?: string);
}
/** 410 — Resource gone, e.g. vault expired. */
declare class PrudraGoneError extends PrudraError {
    constructor(type: string, detail?: string);
}
/** 429 — Rate limit exceeded. */
declare class PrudraRateLimitError extends PrudraError {
    /** Seconds until the rate limit resets, from Retry-After header. */
    readonly retryAfter: number | undefined;
    constructor(type: string, detail?: string, retryAfter?: number);
}
/** Network-level failure — fetch() threw (DNS, connection refused, etc). */
declare class PrudraNetworkError extends PrudraError {
    constructor(detail?: string);
}
/** Response body could not be parsed as JSON. */
declare class PrudraParseError extends PrudraError {
    constructor(detail?: string);
}
/** getConfig() called before initialise(). */
declare class PrudraNotInitialisedError extends PrudraError {
    constructor();
}
/** 501 — Endpoint exists but is not yet implemented. */
declare class PrudraNotImplementedError extends PrudraError {
    constructor(detail?: string);
}

/**
 * Shared API types used across all Prudra packages.
 */
/** Paginated response wrapper returned by all list endpoints. */
interface PaginatedResponse<T> {
    data: T[];
    total: number;
    limit: number;
    offset: number;
}
/** RFC 9457 Problem Details shape returned by the Prudra API on errors. */
interface Problem {
    type: string;
    title: string;
    status: number;
    detail?: string;
}

/**
 * Organisation, account, and subscription types.
 * All resources in Prudra are scoped to an Organisation.
 */
type OrganisationType = 'personal' | 'company';
type OrganisationRole = 'owner' | 'admin' | 'member';
type SubscriptionPlan = 'hobby' | 'pro' | 'enterprise';
type SubscriptionStatus = 'active' | 'past_due' | 'cancelled';
interface Account {
    id: string;
    email: string;
    name: string | null;
    createdAt: string;
}
interface Organisation {
    id: string;
    name: string;
    type: OrganisationType;
    /** Account.id of the organisation owner */
    ownerId: string;
    /** Set when a Stripe subscription is created */
    stripeCustomerId: string | null;
    createdAt: string;
}
interface OrganisationMember {
    accountId: string;
    organisationId: string;
    role: OrganisationRole;
    joinedAt: string;
}
interface Subscription {
    id: string;
    organisationId: string;
    plan: SubscriptionPlan;
    status: SubscriptionStatus;
    stripeSubscriptionId: string | null;
    stripeCustomerId: string | null;
    currentPeriodStart: string;
    currentPeriodEnd: string;
    cancelAtPeriodEnd: boolean;
}
interface OrganisationWithSubscription extends Organisation {
    subscription: Subscription;
    memberCount: number;
    /** Current active + persisted vault count */
    activeVaultCount: number;
    /** Bytes across all persisted vaults */
    storageBytesUsed: number;
}

/**
 * Billing and usage metric types.
 * Used by the account/usage endpoints to display storage and vault metrics.
 */
interface UsageMetrics {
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

/**
 * Wallet domain types.
 * A wallet is a custodial Tempo stablecoin wallet provisioned per organisation.
 */
/**
 * Supported stablecoin types. Extensible as new chains are added.
 * USDC_E is USDC bridged to Tempo (the current default).
 */
type WalletCoin = 'USDC_E' | 'USDC' | 'USDT';
type WalletProvisionStatus = 'provisioning' | 'active' | 'rotating' | 'suspended';
interface Wallet {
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
interface WalletBalance {
    /** Which stablecoin the balance is denominated in */
    coin: WalletCoin;
    /** Human-readable decimal, e.g. "142.50" */
    amount: string;
    /** Raw token units, e.g. "142500000" */
    raw: string;
}
interface PaymentRecord {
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
interface WithdrawalResult {
    txHash: string;
    settledAt: string;
    fee: string;
    /** Which coin was withdrawn */
    coin: WalletCoin;
}
interface BYOWallet {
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
interface WalletTokenBalance {
    tokenSymbol: string;
    tokenAddress: string | null;
    formattedBalance: string;
    rawBalance: string;
    decimals: number;
    chain: string;
    updatedAt: string;
}
interface WalletInfraTransaction {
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

/**
 * Route registry — capture, normalisation, and catalogue types.
 */
interface NormalisedHeader {
    /** Lowercased header name, e.g. "authorization" */
    name: string;
    /** Human-readable descriptor of the value format, e.g. "Bearer <string>" */
    valueType: string;
}
interface NormalisedParam {
    name: string;
    /** "string" | "number" | "boolean" | "object" | "array" | "null" */
    valueType: string;
}
/** Raw data captured from an Express/Node request before normalisation. */
interface RawRequestCapture {
    url: string;
    method: string;
    headers: Record<string, string | string[]>;
    routePattern: string;
    body: Record<string, unknown>;
    bodyContentType: string | null;
    amount: string;
    protocol: 'x402' | 'mpp';
    /** When present, links this snapshot to a PaymentLog row server-side */
    paymentLogId?: string;
}
interface RouteSnapshot {
    host: string;
    method: string;
    routePattern: string;
    headers: NormalisedHeader[];
    queryParams: NormalisedParam[];
    bodyParams: NormalisedParam[];
    bodyContentType: string | null;
    amount: string;
    protocol: 'x402' | 'mpp';
}
interface RouteEntry {
    id: string;
    organisationId: string;
    host: string;
    routePattern: string;
    method: string;
    description: string | null;
    price: string;
    protocols: ('x402' | 'mpp')[];
    observedHeaders: NormalisedHeader[];
    observedQueryParams: NormalisedParam[];
    observedBodyParams: NormalisedParam[];
    callCount: number;
    firstSeenAt: string;
    lastCalledAt: string;
}

/**
 * Payment domain types.
 * Covers payment receipts, verification, and payment logs.
 */

interface PaymentReceipt {
    paymentId: string;
    protocol: 'x402' | 'mpp';
    amount: string;
    txHash: string;
    /** Prudra-signed receipt string */
    receipt: string;
    network: string;
    vaultId: string | null;
    settledAt: string;
}
interface VerifyReceiptResult {
    valid: boolean;
    reason?: string;
}
/** Recorded for every paid API call through payMiddleware. */
interface PaymentLog {
    id: string;
    organisationId: string;
    /** Which account's API key triggered the payment */
    accountId: string;
    apiKeyId: string;
    /** The protected route path, e.g. "/analyse" */
    routePath: string;
    protocol: 'x402' | 'mpp';
    /** USD decimal string */
    amount: string;
    currency: string;
    txHash: string;
    paymentId: string;
    vaultId: string | null;
    createdAt: string;
    /** Present when requested via withSnapshot on list */
    snapshot: RouteSnapshot | null;
}
/** Aggregated payment stats per route. */
interface PaymentLogSummary {
    routePath: string;
    /** Sum as USD decimal string */
    totalAmount: string;
    count: number;
    lastPaymentAt: string;
}
/** MPP session-vault binding for session-based payments. */
interface PaymentSession {
    sessionId: string;
    vaultId: string;
    organisationId: string;
    createdAt: string;
    expiresAt: string;
}

/**
 * Vault domain types.
 * A vault is a persistent async workspace for files, documents, and events.
 */
type VaultStatus = 'active' | 'sealed' | 'persisted' | 'expired';
interface Vault {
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
interface VaultManifest extends Vault {
    documents: VaultDocument[];
    files: VaultFile[];
    events: VaultEvent[];
}
interface VaultDocument {
    id: string;
    name: string;
    addedAt: string;
    /** Always https://assets.prudra.dev/... — never a direct GCS URL */
    url: string;
}
interface VaultFile {
    id: string;
    name: string;
    mimeType: string;
    size: number;
    addedAt: string;
    /** Always https://assets.prudra.dev/... — never a direct GCS URL */
    url: string;
}
interface VaultEvent {
    event: string;
    payload: Record<string, unknown>;
    timestamp: string;
}
interface VaultQuotaStatus {
    organisationId: string;
    activeVaultCount: number;
    /** null means unlimited (pro tier) */
    maxActiveVaults: number | null;
    atLimit: boolean;
    plan: 'hobby' | 'pro' | 'enterprise';
}

/**
 * Webhook domain types.
 * Webhooks deliver vault and payment events to external URLs.
 */
interface Webhook {
    id: string;
    url: string;
    events: string[];
    createdAt: string;
    updatedAt: string;
}
interface WebhookDelivery {
    id: string;
    webhookId: string;
    eventType: string;
    status: 'success' | 'failed' | 'pending';
    responseCode: number | null;
    attempts: number;
    lastAttemptAt: string | null;
    createdAt: string;
}

/**
 * Stable RFC 9457 problem type URIs for programmatic error handling.
 * The server is the source of truth for quotas; these strings do not change with plan limits.
 */
declare const PROBLEM_TYPES: {
    readonly VAULT_QUOTA_EXCEEDED: "https://api.prudra.dev/problems/vault-quota-exceeded";
    readonly VAULT_SEALED: "https://api.prudra.dev/problems/vault-sealed";
    readonly VAULT_EXPIRED: "https://api.prudra.dev/problems/vault-expired";
    readonly VAULT_NOT_FOUND: "https://api.prudra.dev/problems/vault-not-found";
    readonly PAYMENT_REQUIRED: "https://api.prudra.dev/problems/payment-required";
    readonly PAYMENT_EXPIRED: "https://api.prudra.dev/problems/payment-expired";
    readonly INVALID_CHALLENGE: "https://api.prudra.dev/problems/invalid-challenge";
    readonly REPLAY_DETECTED: "https://api.prudra.dev/problems/replay-detected";
    readonly WALLET_SUSPENDED: "https://api.prudra.dev/problems/wallet-suspended";
    readonly WALLET_PROVISIONING: "https://api.prudra.dev/problems/wallet-provisioning";
    readonly VERIFICATION_FAILED: "https://api.prudra.dev/problems/verification-failed";
    readonly MALFORMED_CREDENTIAL: "https://api.prudra.dev/problems/malformed-credential";
};
type ProblemType = (typeof PROBLEM_TYPES)[keyof typeof PROBLEM_TYPES];

export { type Account, type BYOWallet, type NormalisedHeader, type NormalisedParam, type Organisation, type OrganisationMember, type OrganisationRole, type OrganisationType, type OrganisationWithSubscription, PROBLEM_TYPES, type PaginatedResponse, type PaymentLog, type PaymentLogSummary, type PaymentReceipt, type PaymentRecord, type PaymentSession, type Problem, type ProblemType, PrudraAuthError, PrudraClient, type PrudraConfig, PrudraConflictError, PrudraError, PrudraGoneError, PrudraNetworkError, PrudraNotFoundError, PrudraNotImplementedError, PrudraNotInitialisedError, PrudraParseError, PrudraPaymentRequiredError, PrudraRateLimitError, PrudraValidationError, type RawRequestCapture, type RequestOptions, type ResolvedPrudraConfig, type RouteEntry, type RouteSnapshot, type Subscription, type SubscriptionPlan, type SubscriptionStatus, type UsageMetrics, type Vault, type VaultDocument, type VaultEvent, type VaultFile, type VaultManifest, type VaultQuotaStatus, type VaultStatus, type VerifyReceiptResult, type Wallet, type WalletBalance, type WalletCoin, type WalletInfraTransaction, type WalletProvisionStatus, type WalletTokenBalance, type Webhook, type WebhookDelivery, type WithdrawalResult, getConfig, getConfigForRequests, initialise, resetConfig };
