/**
 * Pure parsers for dual 402 challenge responses — no HTTP, no @prudra/core client.
 */

import { Buffer } from 'node:buffer';

export interface X402Requirement {
  price: string;
  currency: string;
  network: string;
  description: string | null;
  raw: string;
}

export interface MPPChallenge {
  id: string;
  realm: string;
  method: string;
  intent: 'charge' | 'session';
  request: MPPChallengeRequest;
  raw: string;
}

export interface MPPChallengeRequest {
  amount: string;
  currency: string;
  recipient: string;
  chainId: number;
}

export interface DualChallenge {
  x402: X402Requirement | null;
  mpp: MPPChallenge | null;
  hasChallenge: boolean;
}

function padBase64(s: string): string {
  const pad = s.length % 4;
  if (pad === 0) return s;
  return s + '='.repeat(4 - pad);
}

function decodeBase64Url(s: string): string {
  const b64 = padBase64(s.replace(/-/g, '+').replace(/_/g, '/'));
  try {
    return Buffer.from(b64, 'base64').toString('utf8');
  } catch {
    throw new Error('decode');
  }
}

function parseQuotedParams(input: string): Record<string, string> {
  const out: Record<string, string> = {};
  const cleaned = input.replace(/\s+/g, ' ').trim();
  const re = /(\w+)="([^"]*)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(cleaned)) !== null) {
    const key = m[1];
    if (key !== undefined) {
      out[key] = m[2] ?? '';
    }
  }
  return out;
}

/**
 * Parses an MPP `WWW-Authenticate: Payment ...` value.
 * @returns Parsed challenge or null on any failure.
 */
export function parseMPPChallenge(headerValue: string): MPPChallenge | null {
  if (!headerValue || typeof headerValue !== 'string') return null;
  const trimmed = headerValue.trim();
  const schemeMatch = /^Payment\s+/i.exec(trimmed);
  if (!schemeMatch) return null;

  const afterScheme = trimmed.slice(schemeMatch[0].length);
  const params = parseQuotedParams(afterScheme);
  const { id, realm, method, intent, request } = params;
  if (!id || !realm || !method || !intent || !request) return null;
  if (intent !== 'charge' && intent !== 'session') return null;

  let decoded: string;
  try {
    decoded = decodeBase64Url(request);
  } catch {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(decoded);
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return null;
  }

  const o = parsed as Record<string, unknown>;
  const amount = o['amount'];
  const currency = o['currency'];
  const recipient = o['recipient'];
  const chainId = o['chainId'];

  if (
    typeof amount !== 'string' ||
    typeof currency !== 'string' ||
    typeof recipient !== 'string' ||
    typeof chainId !== 'number' ||
    !Number.isFinite(chainId)
  ) {
    return null;
  }

  return {
    id,
    realm,
    method,
    intent,
    request: { amount, currency, recipient, chainId },
    raw: headerValue,
  };
}

/**
 * Parses an x402 `X-PAYMENT-REQUIREMENTS` header (base64 JSON).
 * @returns Parsed requirement or null on any failure.
 */
export function parseX402Requirement(
  headerValue: string | null | undefined,
): X402Requirement | null {
  if (headerValue === null || headerValue === undefined) return null;
  if (typeof headerValue !== 'string' || headerValue.length === 0) return null;

  let json: string;
  try {
    json = Buffer.from(headerValue, 'base64').toString('utf8');
  } catch {
    return null;
  }

  let o: unknown;
  try {
    o = JSON.parse(json);
  } catch {
    return null;
  }

  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const rec = o as Record<string, unknown>;
  const price = rec['price'];
  const currency = rec['currency'];
  const network = rec['network'];
  if (
    typeof price !== 'string' ||
    typeof currency !== 'string' ||
    typeof network !== 'string'
  ) {
    return null;
  }

  const desc = rec['description'];
  return {
    price,
    currency,
    network,
    description: typeof desc === 'string' ? desc : null,
    raw: headerValue,
  };
}

function getHeader(
  headers: Headers | Record<string, string | string[] | undefined>,
  name: string,
): string | undefined {
  if (headers instanceof Headers) {
    return headers.get(name) ?? undefined;
  }
  const lower = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === lower) {
      if (Array.isArray(v)) return v.join(', ');
      return v;
    }
  }
  return undefined;
}

/**
 * Parses both x402 and MPP challenge headers from a response.
 */
export function parseChallenge(
  headers: Headers | Record<string, string | string[] | undefined>,
): DualChallenge {
  const wwwRaw = getHeader(headers, 'www-authenticate');
  let mpp: MPPChallenge | null = null;
  if (wwwRaw) {
    const idx = wwwRaw.search(/\bPayment\s+/i);
    if (idx >= 0) {
      mpp = parseMPPChallenge(wwwRaw.slice(idx).trim());
    }
  }

  const x402Raw = getHeader(headers, 'x-payment-requirements');
  const x402 = parseX402Requirement(x402Raw ?? null);

  return {
    x402,
    mpp,
    hasChallenge: x402 !== null || mpp !== null,
  };
}
