/**
 * Primary vault API — instances only via static factory methods.
 */

import type { Buffer } from 'node:buffer';
import { getConfig, PrudraAuthError } from '@prudra/core';
import type {
  Vault as VaultData,
  VaultManifest,
  VaultDocument,
  VaultFile,
  VaultStatus,
} from '@prudra/core';
import { VaultSSE } from './sse.js';
import * as service from './vault.service.js';

function assertWrite(readOnly: boolean): void {
  if (readOnly) {
    throw new PrudraAuthError(
      'https://api.prudra.dev/problems/vault-read-only',
      'This vault was opened with an access token; write operations require an API key.',
    );
  }
}

export class Vault {
  private _data: VaultData;

  private _sse: VaultSSE | null = null;

  private constructor(
    data: VaultData,
    private readonly eventsAuth: string,
    private readonly readOnly: boolean,
  ) {
    this._data = { ...data };
  }

  get id(): string {
    return this._data.id;
  }
  get vaultUrl(): string {
    return this._data.vaultUrl;
  }
  get eventsUrl(): string {
    return this._data.eventsUrl;
  }
  get status(): VaultStatus {
    return this._data.status;
  }
  get description(): string | null {
    return this._data.description;
  }
  get metadata(): Record<string, unknown> {
    return this._data.metadata;
  }
  get organisationId(): string {
    return this._data.organisationId;
  }
  get createdAt(): string {
    return this._data.createdAt;
  }
  get expiresAt(): string | null {
    return this._data.expiresAt;
  }
  get persistedAt(): string | null {
    return this._data.persistedAt;
  }
  get sealedAt(): string | null {
    return this._data.sealedAt;
  }
  get summary(): string | null {
    return this._data.summary;
  }
  get storageBytes(): number {
    return this._data.storageBytes;
  }

  private sse(): VaultSSE {
    if (!this._sse) this._sse = new VaultSSE(this.eventsUrl, this.eventsAuth);
    return this._sse;
  }

  static async create(options?: {
    description?: string;
    ttl?: string;
    metadata?: Record<string, unknown>;
  }): Promise<Vault> {
    getConfig();
    const data = await service.createVault(options);
    return new Vault(data, getConfig().apiKey, false);
  }

  static async resume(vaultId: string): Promise<Vault> {
    getConfig();
    const data = await service.fetchVault(vaultId);
    return new Vault(data, getConfig().apiKey, false);
  }

  static async open(
    vaultId: string,
    options: { accessToken: string },
  ): Promise<Vault> {
    const data = await service.fetchVaultWithToken(
      vaultId,
      options.accessToken,
    );
    return new Vault(data, options.accessToken, true);
  }

  async addFile(
    buffer: Buffer | Uint8Array,
    name: string,
    mimeType: string,
  ): Promise<VaultFile> {
    assertWrite(this.readOnly);
    return service.uploadFile(this.id, buffer, name, mimeType);
  }

  async addDocument(data: unknown, name: string): Promise<VaultDocument> {
    assertWrite(this.readOnly);
    return service.storeDocument(this.id, data, name);
  }

  async emit(
    event: string,
    payload: Record<string, unknown>,
  ): Promise<void> {
    assertWrite(this.readOnly);
    return service.emitEvent(this.id, event, payload);
  }

  async seal(summary?: string): Promise<void> {
    assertWrite(this.readOnly);
    const next = await service.sealVault(this.id, summary);
    this._data = next;
  }

  async extend(ttl: string): Promise<void> {
    assertWrite(this.readOnly);
    const next = await service.extendVault(this.id, ttl);
    this._data = next;
  }

  async persist(): Promise<void> {
    assertWrite(this.readOnly);
    const next = await service.persistVault(this.id);
    this._data = next;
  }

  async delete(): Promise<void> {
    assertWrite(this.readOnly);
    await service.deleteVault(this.id);
  }

  async issueReadToken(options?: { expiresIn?: string }): Promise<string> {
    assertWrite(this.readOnly);
    return service.issueToken(this.id, options);
  }

  async getManifest(): Promise<VaultManifest> {
    if (this.readOnly) {
      return service.fetchManifestWithToken(this.id, this.eventsAuth);
    }
    return service.fetchManifest(this.id);
  }

  on(
    event: string | '*',
    handler: (payload: Record<string, unknown>) => void,
  ): () => void {
    return this.sse().on(event, handler);
  }

  async *stream(): AsyncIterable<{
    type: string;
    payload: Record<string, unknown>;
  }> {
    const s = new VaultSSE(this.eventsUrl, this.eventsAuth);
    try {
      for await (const ev of s.stream()) {
        yield ev;
      }
    } finally {
      s.close();
    }
  }
}
