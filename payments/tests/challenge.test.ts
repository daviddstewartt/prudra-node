import { describe, it, expect } from 'vitest';
import { parseChallenge } from '../src/challenge.js';

describe('parseChallenge()', () => {
  it('returns hasChallenge false when neither header present', () => {
    const r = parseChallenge({});
    expect(r.hasChallenge).toBe(false);
    expect(r.x402).toBeNull();
    expect(r.mpp).toBeNull();
  });
});
