/**
 * Route registry — capture, normalisation, and catalogue types.
 */

export interface NormalisedHeader {
  /** Lowercased header name, e.g. "authorization" */
  name: string;
  /** Human-readable descriptor of the value format, e.g. "Bearer <string>" */
  valueType: string;
}

export interface NormalisedParam {
  name: string;
  /** "string" | "number" | "boolean" | "object" | "array" | "null" */
  valueType: string;
}

/** Raw data captured from an Express/Node request before normalisation. */
export interface RawRequestCapture {
  url: string;
  method: string;
  headers: Record<string, string | string[]>;
  routePattern: string;
  body: Record<string, unknown>;
  bodyContentType: string | null;
  amount: string;
  protocol: 'x402' | 'mpp';
  /** When present, links this snapshot to a PaymentLog row server-side */
  paymentLogId?: string;
}

export interface RouteSnapshot {
  host: string;
  method: string;
  routePattern: string;
  headers: NormalisedHeader[];
  queryParams: NormalisedParam[];
  bodyParams: NormalisedParam[];
  bodyContentType: string | null;
  amount: string;
  protocol: 'x402' | 'mpp';
}

export interface RouteEntry {
  id: string;
  organisationId: string;
  host: string;
  routePattern: string;
  method: string;
  description: string | null;
  price: string;
  protocols: ('x402' | 'mpp')[];
  observedHeaders: NormalisedHeader[];
  observedQueryParams: NormalisedParam[];
  observedBodyParams: NormalisedParam[];
  callCount: number;
  firstSeenAt: string;
  lastCalledAt: string;
}
