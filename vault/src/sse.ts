/**
 * SSE client with reconnection — no vault domain logic.
 */

import EventSourceImpl from 'eventsource';

export type SSEHandler = (payload: Record<string, unknown>) => void;

export type SSEEvent = {
  type: string;
  payload: Record<string, unknown>;
};

function buildUrl(base: string, fromTs: number | null): string {
  if (fromTs === null) return base;
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}from=${encodeURIComponent(String(fromTs))}`;
}

export class VaultSSE {
  private es: InstanceType<typeof EventSourceImpl> | null = null;

  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  private closed = false;

  private reconnectAttempt = 0;

  private lastEventTs: number | null = null;

  private wakeStream: (() => void) | null = null;

  private readonly handlers = new Map<string, Set<SSEHandler>>();

  constructor(
    private readonly eventsUrl: string,
    private readonly accessToken: string,
  ) {}

  private clearReconnect(): void {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private scheduleReconnect(): void {
    if (this.closed) return;
    this.clearReconnect();
    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempt), 30_000);
    this.reconnectAttempt += 1;
    this.reconnectTimer = setTimeout(() => this.connect(), delay);
  }

  private dispatch(eventName: string, payload: Record<string, unknown>): void {
    const run = (h: SSEHandler) => {
      try {
        h(payload);
      } catch {
        /* never throw from handlers */
      }
    };
    this.handlers.get('*')?.forEach(run);
    this.handlers.get(eventName)?.forEach(run);
  }

  private handleIncoming(raw: string): void {
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return;
    }
    const ts = parsed['timestamp'];
    if (typeof ts === 'string') {
      const n = Date.parse(ts);
      if (!Number.isNaN(n)) this.lastEventTs = n;
    }
    const evName =
      typeof parsed['event'] === 'string'
        ? parsed['event']
        : typeof parsed['type'] === 'string'
          ? (parsed['type'] as string)
          : 'message';
    const inner =
      typeof parsed['payload'] === 'object' &&
      parsed['payload'] !== null &&
      !Array.isArray(parsed['payload'])
        ? (parsed['payload'] as Record<string, unknown>)
        : parsed;
    const enriched = { ...inner, event: evName };
    this.dispatch(evName, enriched);
  }

  private connect(): void {
    if (this.closed) return;
    this.es?.close();
    const url = buildUrl(this.eventsUrl, this.lastEventTs);
    this.es = new EventSourceImpl(url, {
      headers: { Authorization: `Bearer ${this.accessToken}` },
    } as Record<string, unknown>);

    this.es.onmessage = (ev: MessageEvent) => {
      this.handleIncoming(String(ev.data));
    };

    this.es.onerror = () => {
      this.es?.close();
      this.es = null;
      this.scheduleReconnect();
    };
  }

  on(event: string | '*', handler: SSEHandler): () => void {
    let set = this.handlers.get(event);
    if (!set) {
      set = new Set();
      this.handlers.set(event, set);
    }
    set.add(handler);
    if (!this.es && !this.closed) this.connect();
    return () => {
      set?.delete(handler);
    };
  }

  async *stream(): AsyncIterable<SSEEvent> {
    const queue: SSEEvent[] = [];
    let notify: (() => void) | null = null;
    const unsub = this.on('*', (payload) => {
      const t =
        typeof payload['event'] === 'string'
          ? (payload['event'] as string)
          : 'message';
      const { event: _e, ...rest } = payload;
      queue.push({ type: t, payload: rest });
      notify?.();
      notify = null;
    });
    try {
      while (!this.closed) {
        while (queue.length > 0) {
          yield queue.shift()!;
        }
        if (this.closed) break;
        await new Promise<void>((r) => {
          notify = r;
          this.wakeStream = r;
        });
      }
    } finally {
      this.wakeStream = null;
      unsub();
    }
  }

  close(): void {
    this.closed = true;
    this.wakeStream?.();
    this.wakeStream = null;
    this.clearReconnect();
    this.es?.close();
    this.es = null;
  }
}
