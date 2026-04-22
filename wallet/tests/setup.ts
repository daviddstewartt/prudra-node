/**
 * Test setup for @prudra/wallet.
 * Starts msw server, resets between tests, and cleans up config.
 */

import { afterAll, afterEach, beforeAll } from 'vitest';
import { setupServer } from 'msw/node';
import { resetConfig } from '@prudra/core';

export const mswServer = setupServer();

beforeAll(() => {
  mswServer.listen({ onUnhandledRequest: 'error' });
});

afterEach(() => {
  mswServer.resetHandlers();
  resetConfig();
});

afterAll(() => {
  mswServer.close();
});
