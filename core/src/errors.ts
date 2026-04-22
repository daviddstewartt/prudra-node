/**
 * Typed error hierarchy for the Prudra SDK.
 * Each class maps to a specific HTTP status / RFC 9457 problem type.
 * Developers catch specific subclasses using instanceof.
 */

/** Base error class for all Prudra SDK errors. */
export class PrudraError extends Error {
  readonly type: string;
  readonly status: number;
  readonly detail: string | undefined;

  constructor(message: string, type: string, status: number, detail?: string) {
    super(message);
    this.name = this.constructor.name;
    this.type = type;
    this.status = status;
    this.detail = detail;
  }
}

/** 401 — Missing or invalid API key or access token. */
export class PrudraAuthError extends PrudraError {
  constructor(type: string, detail?: string) {
    super(detail ?? 'Authentication failed', type, 401, detail);
  }
}

/** 404 — Vault, payment, webhook, or wallet not found. */
export class PrudraNotFoundError extends PrudraError {
  constructor(type: string, detail?: string) {
    super(detail ?? 'Resource not found', type, 404, detail);
  }
}

/** 400 — Invalid request body or query parameters. */
export class PrudraValidationError extends PrudraError {
  readonly fields: Record<string, string> | undefined;

  constructor(type: string, detail?: string, fields?: Record<string, string>) {
    super(detail ?? 'Validation failed', type, 400, detail);
    this.fields = fields;
  }
}

/** 402 — Payment required (the 402 challenge). */
export class PrudraPaymentRequiredError extends PrudraError {
  constructor(type: string, detail?: string) {
    super(detail ?? 'Payment required', type, 402, detail);
  }
}

/** 409 — Conflict, e.g. writing to a sealed vault. */
export class PrudraConflictError extends PrudraError {
  constructor(type: string, detail?: string) {
    super(detail ?? 'Conflict', type, 409, detail);
  }
}

/** 410 — Resource gone, e.g. vault expired. */
export class PrudraGoneError extends PrudraError {
  constructor(type: string, detail?: string) {
    super(detail ?? 'Resource gone', type, 410, detail);
  }
}

/** 429 — Rate limit exceeded. */
export class PrudraRateLimitError extends PrudraError {
  /** Seconds until the rate limit resets, from Retry-After header. */
  readonly retryAfter: number | undefined;

  constructor(type: string, detail?: string, retryAfter?: number) {
    super(detail ?? 'Rate limit exceeded', type, 429, detail);
    this.retryAfter = retryAfter;
  }
}

/** Network-level failure — fetch() threw (DNS, connection refused, etc). */
export class PrudraNetworkError extends PrudraError {
  constructor(detail?: string) {
    super(
      detail ?? 'Network error',
      'https://api.prudra.dev/problems/network-error',
      0,
      detail,
    );
  }
}

/** Response body could not be parsed as JSON. */
export class PrudraParseError extends PrudraError {
  constructor(detail?: string) {
    super(
      detail ?? 'Failed to parse response',
      'https://api.prudra.dev/problems/parse-error',
      0,
      detail,
    );
  }
}

/** getConfig() called before initialise(). */
export class PrudraNotInitialisedError extends PrudraError {
  constructor() {
    super(
      'Prudra SDK not initialised. Call initialise() before using any SDK functions.',
      'https://api.prudra.dev/problems/not-initialised',
      0,
    );
  }
}

/** 501 — Endpoint exists but is not yet implemented. */
export class PrudraNotImplementedError extends PrudraError {
  constructor(detail?: string) {
    super(
      detail ?? 'Not implemented',
      'https://api.prudra.dev/problems/not-implemented',
      501,
      detail,
    );
  }
}
