import { Buffer as Buffer$1 } from 'node:buffer';
import { VaultStatus, VaultFile, VaultDocument, VaultManifest, Vault as Vault$1 } from '@prudra/core';

/**
 * Primary vault API — instances only via static factory methods.
 */

declare class Vault {
    private readonly eventsAuth;
    private readonly readOnly;
    private _data;
    private _sse;
    private constructor();
    get id(): string;
    get vaultUrl(): string;
    get eventsUrl(): string;
    get status(): VaultStatus;
    get description(): string | null;
    get metadata(): Record<string, unknown>;
    get organisationId(): string;
    get createdAt(): string;
    get expiresAt(): string | null;
    get persistedAt(): string | null;
    get sealedAt(): string | null;
    get summary(): string | null;
    get storageBytes(): number;
    private sse;
    static create(options?: {
        description?: string;
        ttl?: string;
        metadata?: Record<string, unknown>;
    }): Promise<Vault>;
    static resume(vaultId: string): Promise<Vault>;
    static open(vaultId: string, options: {
        accessToken: string;
    }): Promise<Vault>;
    addFile(buffer: Buffer$1 | Uint8Array, name: string, mimeType: string): Promise<VaultFile>;
    addDocument(data: unknown, name: string): Promise<VaultDocument>;
    emit(event: string, payload: Record<string, unknown>): Promise<void>;
    seal(summary?: string): Promise<void>;
    extend(ttl: string): Promise<void>;
    persist(): Promise<void>;
    delete(): Promise<void>;
    issueReadToken(options?: {
        expiresIn?: string;
    }): Promise<string>;
    getManifest(): Promise<VaultManifest>;
    on(event: string | '*', handler: (payload: Record<string, unknown>) => void): () => void;
    stream(): AsyncIterable<{
        type: string;
        payload: Record<string, unknown>;
    }>;
}

/**
 * HTTP functions backing the Vault class — all network I/O lives here.
 */

declare function createVault(options?: {
    description?: string;
    ttl?: string;
    metadata?: Record<string, unknown>;
}): Promise<Vault$1>;
declare function fetchVault(vaultId: string): Promise<Vault$1>;
declare function fetchVaultWithToken(vaultId: string, accessToken: string): Promise<Vault$1>;
declare function fetchManifest(vaultId: string): Promise<VaultManifest>;
declare function fetchManifestWithToken(vaultId: string, accessToken: string): Promise<VaultManifest>;
/**
 * Two-step file upload: POST for pre-signed URL, then PUT without Authorization.
 */
declare function uploadFile(vaultId: string, buffer: Buffer | Uint8Array, name: string, mimeType: string): Promise<VaultFile>;
declare function storeDocument(vaultId: string, data: unknown, name: string): Promise<VaultDocument>;
declare function emitEvent(vaultId: string, event: string, payload: Record<string, unknown>): Promise<void>;
declare function sealVault(vaultId: string, summary?: string): Promise<Vault$1>;
declare function extendVault(vaultId: string, ttl: string): Promise<Vault$1>;
declare function persistVault(vaultId: string): Promise<Vault$1>;
declare function deleteVault(vaultId: string): Promise<void>;
declare function issueToken(vaultId: string, options?: {
    expiresIn?: string;
}): Promise<string>;

/**
 * SSE client with reconnection — no vault domain logic.
 */
type SSEHandler = (payload: Record<string, unknown>) => void;
type SSEEvent = {
    type: string;
    payload: Record<string, unknown>;
};
declare class VaultSSE {
    private readonly eventsUrl;
    private readonly accessToken;
    private es;
    private reconnectTimer;
    private closed;
    private reconnectAttempt;
    private lastEventTs;
    private wakeStream;
    private readonly handlers;
    constructor(eventsUrl: string, accessToken: string);
    private clearReconnect;
    private scheduleReconnect;
    private dispatch;
    private handleIncoming;
    private connect;
    on(event: string | '*', handler: SSEHandler): () => void;
    stream(): AsyncIterable<SSEEvent>;
    close(): void;
}

/**
 * @stub
 * vaultMiddleware() creates a Vault instance after payMiddleware()
 * has verified payment, and attaches it to req.vault.
 *
 * Implemented in @prudra/express.
 * Import from: import { vaultMiddleware } from '@prudra/express'
 *
 * For background job usage: Vault.create() or Vault.resume()
 *
 * TODO(step-4): remove stub once @prudra/express is published
 */
declare function vaultMiddleware(): never;

export { type SSEEvent, type SSEHandler, Vault, VaultSSE, createVault, deleteVault, emitEvent, extendVault, fetchManifest, fetchManifestWithToken, fetchVault, fetchVaultWithToken, issueToken, persistVault, sealVault, storeDocument, uploadFile, vaultMiddleware };
