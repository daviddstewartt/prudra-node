/**
 * Typed HTTP client for the Prudra API.
 * Wraps fetch with authentication, error mapping, and timeout.
 */

import type { ResolvedPrudraConfig } from './config.js';
import type { Problem } from './types/api.js';
import {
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
  PrudraNotImplementedError,
} from './errors.js';

export interface RequestOptions {
  /** Override auth for vault access tokens (read-only operations). */
  accessToken?: string;
  /** Additional headers to merge into the request. */
  headers?: Record<string, string>;
}

export class PrudraClient {
  private readonly config: ResolvedPrudraConfig;

  constructor(config: ResolvedPrudraConfig) {
    this.config = config;
  }

  /**
   * Makes an authenticated GET request.
   * @param path - API path, e.g. "/wallets/me"
   * @param options - Optional auth override or headers
   * @returns Parsed JSON response body
   */
  async get<T>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>('GET', path, undefined, options);
  }

  /**
   * Makes an authenticated POST request.
   * @param path - API path, e.g. "/wallets"
   * @param body - Request body (will be JSON-serialised)
   * @param options - Optional auth override or headers
   * @returns Parsed JSON response body
   */
  async post<T>(
    path: string,
    body?: unknown,
    options?: RequestOptions,
  ): Promise<T> {
    return this.request<T>('POST', path, body, options);
  }

  /**
   * Makes an authenticated PATCH request.
   * @param path - API path, e.g. "/webhooks/abc123"
   * @param body - Request body (will be JSON-serialised)
   * @param options - Optional auth override or headers
   * @returns Parsed JSON response body
   */
  async patch<T>(
    path: string,
    body?: unknown,
    options?: RequestOptions,
  ): Promise<T> {
    return this.request<T>('PATCH', path, body, options);
  }

  /**
   * Makes an authenticated DELETE request.
   * @param path - API path, e.g. "/api-keys/abc123"
   * @param options - Optional auth override or headers
   * @returns Parsed JSON response body
   */
  async delete<T>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>('DELETE', path, undefined, options);
  }

  /**
   * Central request method. All HTTP methods route through here.
   * Handles auth, serialisation, timeout, and error mapping.
   */
  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
    options?: RequestOptions,
  ): Promise<T> {
    const url = `${this.config.baseUrl}${path}`;
    const headers = this.buildHeaders(method, options);
    const controller = new AbortController();
    const timeoutId = setTimeout(
      () => controller.abort(),
      this.config.timeout,
    );

    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : null,
        signal: controller.signal,
      });
    } catch (error: unknown) {
      clearTimeout(timeoutId);
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new PrudraNetworkError(
          `Request timed out after ${this.config.timeout}ms`,
        );
      }
      const message =
        error instanceof Error ? error.message : 'Unknown network error';
      throw new PrudraNetworkError(message);
    } finally {
      clearTimeout(timeoutId);
    }

    return this.handleResponse<T>(response);
  }

  /** Builds the request headers for a given method and options. */
  private buildHeaders(
    method: string,
    options?: RequestOptions,
  ): Record<string, string> {
    const authToken = options?.accessToken ?? this.config.apiKey;
    const headers: Record<string, string> = {
      Authorization: `Bearer ${authToken}`,
      'User-Agent': this.config.userAgent,
      Accept: 'application/json',
      ...options?.headers,
    };

    if (method === 'POST' || method === 'PATCH') {
      headers['Content-Type'] = 'application/json';
    }

    return headers;
  }

  /** Parses the response and maps errors to typed exceptions. */
  private async handleResponse<T>(response: Response): Promise<T> {
    if (response.ok) {
      return this.parseResponseBody<T>(response);
    }

    const problemBody = await this.tryParseProblem(response);
    throw this.createError(response, problemBody);
  }

  /** Attempts to parse the response body as JSON. */
  private async parseResponseBody<T>(response: Response): Promise<T> {
    const text = await response.text();

    // Handle empty responses (e.g. 204 No Content)
    if (text.length === 0) {
      return undefined as T;
    }

    try {
      return JSON.parse(text) as T;
    } catch {
      throw new PrudraParseError(
        `Failed to parse response body as JSON: ${text.slice(0, 200)}`,
      );
    }
  }

  /** Tries to parse the error response body as an RFC 9457 Problem. */
  private async tryParseProblem(response: Response): Promise<Problem | null> {
    try {
      const text = await response.text();
      return JSON.parse(text) as Problem;
    } catch {
      return null;
    }
  }

  /**
   * Maps an HTTP response + RFC 9457 body to the correct PrudraError subclass.
   * Maps by status code first, then refines by type URI.
   */
  private createError(
    response: Response,
    problem: Problem | null,
  ): PrudraError {
    const type = problem?.type ?? 'about:blank';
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
        const retryAfterHeader = response.headers.get('Retry-After');
        const retryAfter = retryAfterHeader
          ? parseInt(retryAfterHeader, 10)
          : undefined;
        return new PrudraRateLimitError(type, detail, retryAfter);
      }
      case 501:
        return new PrudraNotImplementedError(detail);
      default:
        return new PrudraError(
          detail ?? `HTTP ${status}`,
          type,
          status,
          detail,
        );
    }
  }
}
