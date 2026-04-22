/**
 * SDK configuration module.
 * Call initialise() once at app startup. All packages read from getConfig().
 */

import { PrudraNotInitialisedError } from './errors.js';

// const DEFAULT_BASE_URL = 'https://api.prudra.dev';
const DEFAULT_BASE_URL = 'https://helping-supremacy-wincing.ngrok-free.dev';
const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_USER_AGENT = 'prudra-sdk/0.1.0';

export interface PrudraConfig {
  apiKey: string;
  baseUrl?: string;
  timeout?: number;
  userAgent?: string;
}

export type ResolvedPrudraConfig = Required<PrudraConfig>;

let currentConfig: ResolvedPrudraConfig | null = null;

/**
 * Initialise the Prudra SDK with an API key and optional overrides.
 * Must be called once before any other SDK function.
 *
 * @param config - SDK configuration including apiKey
 */
export function initialise(config: PrudraConfig): void {
  currentConfig = {
    apiKey: config.apiKey,
    baseUrl: config.baseUrl ?? DEFAULT_BASE_URL,
    timeout: config.timeout ?? DEFAULT_TIMEOUT_MS,
    userAgent: config.userAgent ?? DEFAULT_USER_AGENT,
  };
}

/**
 * Returns the current SDK configuration.
 * Throws PrudraNotInitialisedError if initialise() has not been called.
 *
 * @returns The resolved configuration with all defaults applied
 * @throws {PrudraNotInitialisedError} if initialise() was never called
 */
export function getConfig(): ResolvedPrudraConfig {
  if (currentConfig === null) {
    throw new PrudraNotInitialisedError();
  }
  return currentConfig;
}

/**
 * Clears the current configuration.
 * Only for test use — allows tests to verify uninitialised behaviour.
 */
export function resetConfig(): void {
  currentConfig = null;
}

/**
 * Returns the active config, or default connection settings when `initialise()`
 * was not called. Used for read-only vault access via access token only
 * (`Vault.open`) — no API key required.
 */
export function getConfigForRequests(): ResolvedPrudraConfig {
  if (currentConfig !== null) {
    return currentConfig;
  }
  return {
    apiKey: '',
    baseUrl: DEFAULT_BASE_URL,
    timeout: DEFAULT_TIMEOUT_MS,
    userAgent: DEFAULT_USER_AGENT,
  };
}
