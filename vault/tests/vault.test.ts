import { describe, it, expect } from 'vitest';
import { vaultMiddleware } from '../src/middleware.js';

describe('vaultMiddleware()', () => {
  it('throws mentioning @prudra/express', () => {
    expect(() => vaultMiddleware()).toThrow('@prudra/express');
  });
});
