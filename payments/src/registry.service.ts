/**
 * Route registry snapshot normalisation and fire-and-forget submission.
 */

import { getConfig, PrudraClient, PrudraAuthError } from '@prudra/core';
import type { RawRequestCapture, RouteSnapshot, NormalisedHeader, NormalisedParam } from '@prudra/core';

function extractHost(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    try {
      const stripped = url.replace(/^[a-z]+:\/\//i, '');
      const slash = stripped.indexOf('/');
      const hostPort = slash >= 0 ? stripped.slice(0, slash) : stripped;
      return hostPort.split(':')[0] ?? '';
    } catch {
      return '';
    }
  }
}

function joinHeaderValue(value: string | string[]): string {
  return Array.isArray(value) ? value.join(', ') : value;
}

function inferHeaderValueType(value: string | string[]): string {
  const v = joinHeaderValue(value);
  if (/^Bearer\s+.+/i.test(v)) return 'Bearer <string>';
  if (/^Basic\s+.+/i.test(v)) return 'Basic <string>';
  if (/^Bearer$/i.test(v)) return 'Bearer <string>';
  if (/^-?\d+(\.\d+)?$/.test(v)) return '<number>';
  if (v === 'true' || v === 'false') return '<boolean>';
  return '<string>';
}

function normaliseHeaders(
  headers: Record<string, string | string[]>,
): NormalisedHeader[] {
  const out: NormalisedHeader[] = [];
  for (const [name, rawVal] of Object.entries(headers)) {
    const value = joinHeaderValue(rawVal);
    out.push({
      name: name.toLowerCase(),
      valueType: inferHeaderValueType(rawVal),
    });
  }
  return out;
}

function inferQueryValueType(value: string): string {
  if (/^-?\d+(\.\d+)?$/.test(value)) return 'number';
  if (value === 'true' || value === 'false') return 'boolean';
  return 'string';
}

function normaliseQueryParams(url: string): NormalisedParam[] {
  try {
    const u = new URL(url);
    const out: NormalisedParam[] = [];
    u.searchParams.forEach((val, key) => {
      out.push({ name: key, valueType: inferQueryValueType(val) });
    });
    return out;
  } catch {
    return [];
  }
}

function inferBodyValueType(value: unknown): string {
  if (value === null) return 'null';
  const t = typeof value;
  if (t === 'string') return 'string';
  if (t === 'number') return 'number';
  if (t === 'boolean') return 'boolean';
  if (Array.isArray(value)) return 'array';
  if (t === 'object') return 'object';
  return 'string';
}

function safeBody(body: unknown): Record<string, unknown> {
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    return body as Record<string, unknown>;
  }
  return {};
}

function normaliseBodyParams(body: Record<string, unknown>): NormalisedParam[] {
  const out: NormalisedParam[] = [];
  for (const [name, value] of Object.entries(body)) {
    out.push({ name, valueType: inferBodyValueType(value) });
  }
  return out;
}

/**
 * Normalise a RawRequestCapture into a RouteSnapshot.
 * Pure — no HTTP, no side effects.
 */
export function normaliseSnapshot(capture: RawRequestCapture): RouteSnapshot {
  const body = safeBody(capture.body);
  return {
    host: extractHost(capture.url),
    method: capture.method,
    routePattern: capture.routePattern,
    headers: normaliseHeaders(capture.headers),
    queryParams: normaliseQueryParams(capture.url),
    bodyParams: normaliseBodyParams(body),
    bodyContentType: capture.bodyContentType,
    amount: capture.amount,
    protocol: capture.protocol,
  };
}

type SnapshotSubmitBody = RouteSnapshot & { paymentLogId?: string };

/**
 * Submits a normalised route snapshot to the registry (fire-and-forget).
 * Swallows all errors except 401 auth (misconfiguration).
 */
export async function submitRouteSnapshot(snapshot: RawRequestCapture): Promise<void> {
  try {
    const normalised = normaliseSnapshot(snapshot);
    const body: SnapshotSubmitBody = { ...normalised };
    if (snapshot.paymentLogId) {
      body.paymentLogId = snapshot.paymentLogId;
    }
    const client = new PrudraClient(getConfig());
    await client.post('/registry/snapshots', body);
  } catch (error: unknown) {
    if (error instanceof PrudraAuthError) {
      throw error;
    }
  }
}
