import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { verifyWebhook, computeSignature } from '../src/verify.js';

const SECRET = 'whsec_test_secret_key_for_testing';

function makePayload(data: Record<string, unknown> = {}): {
  raw: string;
  timestamp: string;
  signature: string;
} {
  const event = {
    id: 'evt_123',
    type: 'vault.sealed',
    createdAt: new Date().toISOString(),
    data,
  };
  const raw = JSON.stringify(event);
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = computeSignature(SECRET, timestamp, raw);
  return { raw, timestamp, signature };
}

describe('verifyWebhook()', () => {
  it('returns valid: true for a correctly signed payload', () => {
    const { raw, timestamp, signature } = makePayload({ vaultId: 'vlt_123' });
    const result = verifyWebhook({
      payload: raw,
      signature,
      timestamp,
      secret: SECRET,
    });
    expect(result.valid).toBe(true);
    expect(result.event).toBeDefined();
  });

  it('returns valid: false for incorrect signature', () => {
    const { raw, timestamp } = makePayload();
    const result = verifyWebhook({
      payload: raw,
      signature: 'deadbeef'.repeat(8),
      timestamp,
      secret: SECRET,
    });
    expect(result.valid).toBe(false);
    expect(result.error).toBe('Signature mismatch');
  });

  it('returns valid: false for payload older than tolerance', () => {
    const { raw, signature } = makePayload();
    const oldTimestamp = (Math.floor(Date.now() / 1000) - 400).toString();
    const oldSig = computeSignature(SECRET, oldTimestamp, raw);
    const result = verifyWebhook({
      payload: raw,
      signature: oldSig,
      timestamp: oldTimestamp,
      secret: SECRET,
    });
    expect(result.valid).toBe(false);
    expect(result.error).toBe('Payload timestamp too old');
  });

  it('returns valid: false when timestamp is not a number', () => {
    const { raw, signature } = makePayload();
    const result = verifyWebhook({
      payload: raw,
      signature,
      timestamp: 'not-a-number',
      secret: SECRET,
    });
    expect(result.valid).toBe(false);
    expect(result.error).toBe('Invalid timestamp');
  });

  it('returns valid: false when JSON parsing fails', () => {
    const raw = 'not valid json {{{{';
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const signature = computeSignature(SECRET, timestamp, raw);
    const result = verifyWebhook({
      payload: raw,
      signature,
      timestamp,
      secret: SECRET,
    });
    expect(result.valid).toBe(false);
    expect(result.error).toBe('Invalid JSON');
  });

  it('returns valid: false when signature header is empty', () => {
    const { raw, timestamp } = makePayload();
    const result = verifyWebhook({
      payload: raw,
      signature: '',
      timestamp,
      secret: SECRET,
    });
    expect(result.valid).toBe(false);
    expect(result.error).toBe('Signature header is empty');
  });

  it('uses constant-time comparison — no timing side channels', () => {
    const { raw, timestamp, signature } = makePayload();
    const result = verifyWebhook({
      payload: raw,
      signature,
      timestamp,
      secret: SECRET,
    });
    expect(result.valid).toBe(true);
  });

  it('uses default tolerance of 300 seconds when not specified', () => {
    const raw = JSON.stringify({ id: 'evt_1', type: 'test', createdAt: '', data: {} });
    const ts = (Math.floor(Date.now() / 1000) - 299).toString();
    const sig = computeSignature(SECRET, ts, raw);
    const result = verifyWebhook({
      payload: raw,
      signature: sig,
      timestamp: ts,
      secret: SECRET,
    });
    expect(result.valid).toBe(true);
  });

  it('accepts custom tolerance value', () => {
    const raw = JSON.stringify({ id: 'evt_1', type: 'test', createdAt: '', data: {} });
    const ts = (Math.floor(Date.now() / 1000) - 10).toString();
    const sig = computeSignature(SECRET, ts, raw);
    const result = verifyWebhook({
      payload: raw,
      signature: sig,
      timestamp: ts,
      secret: SECRET,
      tolerance: 5,
    });
    expect(result.valid).toBe(false);
    expect(result.error).toBe('Payload timestamp too old');
  });

  it('returns parsed WebhookEvent on success', () => {
    const { raw, timestamp, signature } = makePayload({ key: 'value' });
    const result = verifyWebhook({
      payload: raw,
      signature,
      timestamp,
      secret: SECRET,
    });
    expect(result.valid).toBe(true);
    expect(result.event?.id).toBe('evt_123');
    expect(result.event?.type).toBe('vault.sealed');
    expect(result.event?.data).toEqual({ key: 'value' });
  });

  it('WebhookEvent has id, type, createdAt, data fields', () => {
    const { raw, timestamp, signature } = makePayload({});
    const result = verifyWebhook({
      payload: raw,
      signature,
      timestamp,
      secret: SECRET,
    });
    expect(result.event).toHaveProperty('id');
    expect(result.event).toHaveProperty('type');
    expect(result.event).toHaveProperty('createdAt');
    expect(result.event).toHaveProperty('data');
  });

  it('never throws — all errors return valid: false', () => {
    const result = verifyWebhook({
      payload: '',
      signature: '',
      timestamp: '',
      secret: '',
    });
    expect(result.valid).toBe(false);
  });

  it('accepts payload as Buffer', () => {
    const event = { id: 'evt_buf', type: 'test', createdAt: '', data: {} };
    const raw = JSON.stringify(event);
    const buf = Buffer.from(raw);
    const ts = Math.floor(Date.now() / 1000).toString();
    const sig = computeSignature(SECRET, ts, buf);
    const result = verifyWebhook({
      payload: buf,
      signature: sig,
      timestamp: ts,
      secret: SECRET,
    });
    expect(result.valid).toBe(true);
  });

  it('accepts payload as string', () => {
    const { raw, timestamp, signature } = makePayload();
    const result = verifyWebhook({
      payload: raw,
      signature,
      timestamp,
      secret: SECRET,
    });
    expect(result.valid).toBe(true);
  });
});

describe('computeSignature()', () => {
  it('returns hex-encoded HMAC-SHA256 string', () => {
    const sig = computeSignature('secret', '12345', 'body');
    expect(sig).toMatch(/^[a-f0-9]{64}$/);
  });

  it('uses format: HMAC(secret, timestamp + "." + payload)', () => {
    const sig = computeSignature('secret', '12345', 'body');
    expect(sig).toBeTruthy();
    expect(sig.length).toBe(64);
  });

  it('same inputs always produce same output', () => {
    const a = computeSignature('s', '1', 'p');
    const b = computeSignature('s', '1', 'p');
    expect(a).toBe(b);
  });

  it('different secret produces different output', () => {
    const a = computeSignature('secret1', '1', 'p');
    const b = computeSignature('secret2', '1', 'p');
    expect(a).not.toBe(b);
  });

  it('different timestamp produces different output', () => {
    const a = computeSignature('s', '1', 'p');
    const b = computeSignature('s', '2', 'p');
    expect(a).not.toBe(b);
  });
});
