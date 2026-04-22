"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.ts
var index_exports = {};
__export(index_exports, {
  PROBLEM_TYPES: () => PROBLEM_TYPES,
  PrudraAuthError: () => PrudraAuthError,
  PrudraClient: () => PrudraClient,
  PrudraConflictError: () => PrudraConflictError,
  PrudraError: () => PrudraError,
  PrudraGoneError: () => PrudraGoneError,
  PrudraNetworkError: () => PrudraNetworkError,
  PrudraNotFoundError: () => PrudraNotFoundError,
  PrudraNotImplementedError: () => PrudraNotImplementedError,
  PrudraNotInitialisedError: () => PrudraNotInitialisedError,
  PrudraParseError: () => PrudraParseError,
  PrudraPaymentRequiredError: () => PrudraPaymentRequiredError,
  PrudraRateLimitError: () => PrudraRateLimitError,
  PrudraValidationError: () => PrudraValidationError,
  getConfig: () => getConfig,
  getConfigForRequests: () => getConfigForRequests,
  initialise: () => initialise,
  resetConfig: () => resetConfig
});
module.exports = __toCommonJS(index_exports);

// src/errors.ts
var PrudraError = class extends Error {
  type;
  status;
  detail;
  constructor(message, type, status, detail) {
    super(message);
    this.name = this.constructor.name;
    this.type = type;
    this.status = status;
    this.detail = detail;
  }
};
var PrudraAuthError = class extends PrudraError {
  constructor(type, detail) {
    super(detail ?? "Authentication failed", type, 401, detail);
  }
};
var PrudraNotFoundError = class extends PrudraError {
  constructor(type, detail) {
    super(detail ?? "Resource not found", type, 404, detail);
  }
};
var PrudraValidationError = class extends PrudraError {
  fields;
  constructor(type, detail, fields) {
    super(detail ?? "Validation failed", type, 400, detail);
    this.fields = fields;
  }
};
var PrudraPaymentRequiredError = class extends PrudraError {
  constructor(type, detail) {
    super(detail ?? "Payment required", type, 402, detail);
  }
};
var PrudraConflictError = class extends PrudraError {
  constructor(type, detail) {
    super(detail ?? "Conflict", type, 409, detail);
  }
};
var PrudraGoneError = class extends PrudraError {
  constructor(type, detail) {
    super(detail ?? "Resource gone", type, 410, detail);
  }
};
var PrudraRateLimitError = class extends PrudraError {
  /** Seconds until the rate limit resets, from Retry-After header. */
  retryAfter;
  constructor(type, detail, retryAfter) {
    super(detail ?? "Rate limit exceeded", type, 429, detail);
    this.retryAfter = retryAfter;
  }
};
var PrudraNetworkError = class extends PrudraError {
  constructor(detail) {
    super(
      detail ?? "Network error",
      "https://api.prudra.dev/problems/network-error",
      0,
      detail
    );
  }
};
var PrudraParseError = class extends PrudraError {
  constructor(detail) {
    super(
      detail ?? "Failed to parse response",
      "https://api.prudra.dev/problems/parse-error",
      0,
      detail
    );
  }
};
var PrudraNotInitialisedError = class extends PrudraError {
  constructor() {
    super(
      "Prudra SDK not initialised. Call initialise() before using any SDK functions.",
      "https://api.prudra.dev/problems/not-initialised",
      0
    );
  }
};
var PrudraNotImplementedError = class extends PrudraError {
  constructor(detail) {
    super(
      detail ?? "Not implemented",
      "https://api.prudra.dev/problems/not-implemented",
      501,
      detail
    );
  }
};

// src/config.ts
var DEFAULT_BASE_URL = "https://helping-supremacy-wincing.ngrok-free.dev";
var DEFAULT_TIMEOUT_MS = 3e4;
var DEFAULT_USER_AGENT = "prudra-sdk/0.1.0";
var currentConfig = null;
function initialise(config) {
  currentConfig = {
    apiKey: config.apiKey,
    baseUrl: config.baseUrl ?? DEFAULT_BASE_URL,
    timeout: config.timeout ?? DEFAULT_TIMEOUT_MS,
    userAgent: config.userAgent ?? DEFAULT_USER_AGENT
  };
}
function getConfig() {
  if (currentConfig === null) {
    throw new PrudraNotInitialisedError();
  }
  return currentConfig;
}
function resetConfig() {
  currentConfig = null;
}
function getConfigForRequests() {
  if (currentConfig !== null) {
    return currentConfig;
  }
  return {
    apiKey: "",
    baseUrl: DEFAULT_BASE_URL,
    timeout: DEFAULT_TIMEOUT_MS,
    userAgent: DEFAULT_USER_AGENT
  };
}

// src/client.ts
var PrudraClient = class {
  config;
  constructor(config) {
    this.config = config;
  }
  /**
   * Makes an authenticated GET request.
   * @param path - API path, e.g. "/wallets/me"
   * @param options - Optional auth override or headers
   * @returns Parsed JSON response body
   */
  async get(path, options) {
    return this.request("GET", path, void 0, options);
  }
  /**
   * Makes an authenticated POST request.
   * @param path - API path, e.g. "/wallets"
   * @param body - Request body (will be JSON-serialised)
   * @param options - Optional auth override or headers
   * @returns Parsed JSON response body
   */
  async post(path, body, options) {
    return this.request("POST", path, body, options);
  }
  /**
   * Makes an authenticated PATCH request.
   * @param path - API path, e.g. "/webhooks/abc123"
   * @param body - Request body (will be JSON-serialised)
   * @param options - Optional auth override or headers
   * @returns Parsed JSON response body
   */
  async patch(path, body, options) {
    return this.request("PATCH", path, body, options);
  }
  /**
   * Makes an authenticated DELETE request.
   * @param path - API path, e.g. "/api-keys/abc123"
   * @param options - Optional auth override or headers
   * @returns Parsed JSON response body
   */
  async delete(path, options) {
    return this.request("DELETE", path, void 0, options);
  }
  /**
   * Central request method. All HTTP methods route through here.
   * Handles auth, serialisation, timeout, and error mapping.
   */
  async request(method, path, body, options) {
    const url = `${this.config.baseUrl}${path}`;
    const headers = this.buildHeaders(method, options);
    const controller = new AbortController();
    const timeoutId = setTimeout(
      () => controller.abort(),
      this.config.timeout
    );
    let response;
    try {
      response = await fetch(url, {
        method,
        headers,
        body: body !== void 0 ? JSON.stringify(body) : null,
        signal: controller.signal
      });
    } catch (error) {
      clearTimeout(timeoutId);
      if (error instanceof DOMException && error.name === "AbortError") {
        throw new PrudraNetworkError(
          `Request timed out after ${this.config.timeout}ms`
        );
      }
      const message = error instanceof Error ? error.message : "Unknown network error";
      throw new PrudraNetworkError(message);
    } finally {
      clearTimeout(timeoutId);
    }
    return this.handleResponse(response);
  }
  /** Builds the request headers for a given method and options. */
  buildHeaders(method, options) {
    const authToken = options?.accessToken ?? this.config.apiKey;
    const headers = {
      Authorization: `Bearer ${authToken}`,
      "User-Agent": this.config.userAgent,
      Accept: "application/json",
      ...options?.headers
    };
    if (method === "POST" || method === "PATCH") {
      headers["Content-Type"] = "application/json";
    }
    return headers;
  }
  /** Parses the response and maps errors to typed exceptions. */
  async handleResponse(response) {
    if (response.ok) {
      return this.parseResponseBody(response);
    }
    const problemBody = await this.tryParseProblem(response);
    throw this.createError(response, problemBody);
  }
  /** Attempts to parse the response body as JSON. */
  async parseResponseBody(response) {
    const text = await response.text();
    if (text.length === 0) {
      return void 0;
    }
    try {
      return JSON.parse(text);
    } catch {
      throw new PrudraParseError(
        `Failed to parse response body as JSON: ${text.slice(0, 200)}`
      );
    }
  }
  /** Tries to parse the error response body as an RFC 9457 Problem. */
  async tryParseProblem(response) {
    try {
      const text = await response.text();
      return JSON.parse(text);
    } catch {
      return null;
    }
  }
  /**
   * Maps an HTTP response + RFC 9457 body to the correct PrudraError subclass.
   * Maps by status code first, then refines by type URI.
   */
  createError(response, problem) {
    const type = problem?.type ?? "about:blank";
    const detail = problem?.detail ?? response.statusText;
    const status = response.status;
    switch (status) {
      case 400:
        return new PrudraValidationError(type, detail);
      case 401:
        return new PrudraAuthError(type, detail);
      case 402:
        return new PrudraPaymentRequiredError(type, detail);
      case 404:
        return new PrudraNotFoundError(type, detail);
      case 409:
        return new PrudraConflictError(type, detail);
      case 410:
        return new PrudraGoneError(type, detail);
      case 429: {
        const retryAfterHeader = response.headers.get("Retry-After");
        const retryAfter = retryAfterHeader ? parseInt(retryAfterHeader, 10) : void 0;
        return new PrudraRateLimitError(type, detail, retryAfter);
      }
      case 501:
        return new PrudraNotImplementedError(detail);
      default:
        return new PrudraError(
          detail ?? `HTTP ${status}`,
          type,
          status,
          detail
        );
    }
  }
};

// src/constants.ts
var PROBLEM_TYPES = {
  VAULT_QUOTA_EXCEEDED: "https://api.prudra.dev/problems/vault-quota-exceeded",
  VAULT_SEALED: "https://api.prudra.dev/problems/vault-sealed",
  VAULT_EXPIRED: "https://api.prudra.dev/problems/vault-expired",
  VAULT_NOT_FOUND: "https://api.prudra.dev/problems/vault-not-found",
  PAYMENT_REQUIRED: "https://api.prudra.dev/problems/payment-required",
  PAYMENT_EXPIRED: "https://api.prudra.dev/problems/payment-expired",
  INVALID_CHALLENGE: "https://api.prudra.dev/problems/invalid-challenge",
  REPLAY_DETECTED: "https://api.prudra.dev/problems/replay-detected",
  WALLET_SUSPENDED: "https://api.prudra.dev/problems/wallet-suspended",
  WALLET_PROVISIONING: "https://api.prudra.dev/problems/wallet-provisioning",
  VERIFICATION_FAILED: "https://api.prudra.dev/problems/verification-failed",
  MALFORMED_CREDENTIAL: "https://api.prudra.dev/problems/malformed-credential"
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  PROBLEM_TYPES,
  PrudraAuthError,
  PrudraClient,
  PrudraConflictError,
  PrudraError,
  PrudraGoneError,
  PrudraNetworkError,
  PrudraNotFoundError,
  PrudraNotImplementedError,
  PrudraNotInitialisedError,
  PrudraParseError,
  PrudraPaymentRequiredError,
  PrudraRateLimitError,
  PrudraValidationError,
  getConfig,
  getConfigForRequests,
  initialise,
  resetConfig
});
