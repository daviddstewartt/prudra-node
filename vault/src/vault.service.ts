/**
 * HTTP functions backing the Vault class — all network I/O lives here.
 */

import { getConfig, getConfigForRequests, PrudraClient } from '@prudra/core';
import type {
  Vault as VaultData,
  VaultManifest,
  VaultDocument,
  VaultFile,
} from '@prudra/core';

function clientForApiKey(): PrudraClient {
  return new PrudraClient(getConfig());
}

function clientForToken(): PrudraClient {
  return new PrudraClient(getConfigForRequests());
}

export async function createVault(options?: {
  description?: string;
  ttl?: string;
  metadata?: Record<string, unknown>;
}): Promise<VaultData> {
  return clientForApiKey().post<VaultData>('/vaults', options ?? {});
}

export async function fetchVault(vaultId: string): Promise<VaultData> {
  return clientForApiKey().get<VaultData>(`/vaults/${vaultId}`);
}

export async function fetchVaultWithToken(
  vaultId: string,
  accessToken: string,
): Promise<VaultData> {
  return clientForToken().get<VaultData>(`/vaults/${vaultId}`, {
    accessToken,
  });
}

export async function fetchManifest(vaultId: string): Promise<VaultManifest> {
  return clientForApiKey().get<VaultManifest>(`/vaults/${vaultId}`);
}

export async function fetchManifestWithToken(
  vaultId: string,
  accessToken: string,
): Promise<VaultManifest> {
  return clientForToken().get<VaultManifest>(`/vaults/${vaultId}`, {
    accessToken,
  });
}

interface FileUploadInitResponse {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  addedAt: string;
  uploadUrl: string;
}

/**
 * Two-step file upload: POST for pre-signed URL, then PUT without Authorization.
 */
export async function uploadFile(
  vaultId: string,
  buffer: Buffer | Uint8Array,
  name: string,
  mimeType: string,
): Promise<VaultFile> {
  const client = clientForApiKey();
  const created = await client.post<FileUploadInitResponse>(
    `/vaults/${vaultId}/files`,
    {
      name,
      mimeType,
      size: buffer.byteLength,
    },
  );

  // GCS rejects PUT when an Authorization header is present alongside a signed URL.
  const body = new Uint8Array(buffer);
  await fetch(created.uploadUrl, {
    method: 'PUT',
    body,
    headers: { 'Content-Type': mimeType },
  });

  const url = `https://assets.prudra.dev/vaults/${vaultId}/files/${created.id}`;
  return {
    id: created.id,
    name: created.name,
    mimeType: created.mimeType,
    size: created.size,
    addedAt: created.addedAt,
    url,
  };
}

function toDocumentPayload(
  name: string,
  data: unknown,
): { name: string; data: Record<string, unknown> } {
  if (data !== null && typeof data === 'object' && !Array.isArray(data)) {
    return { name, data: data as Record<string, unknown> };
  }
  return { name, data: { value: data } as Record<string, unknown> };
}

export async function storeDocument(
  vaultId: string,
  data: unknown,
  name: string,
): Promise<VaultDocument> {
  const client = clientForApiKey();
  const doc = await client.post<{
    id: string;
    name: string;
    addedAt: string;
  }>(`/vaults/${vaultId}/documents`, toDocumentPayload(name, data));
  return {
    ...doc,
    url: `https://assets.prudra.dev/vaults/${vaultId}/documents/${doc.id}`,
  };
}

export async function emitEvent(
  vaultId: string,
  event: string,
  payload: Record<string, unknown>,
): Promise<void> {
  await clientForApiKey().post(`/vaults/${vaultId}/emit`, { event, payload });
}

export async function sealVault(
  vaultId: string,
  summary?: string,
): Promise<VaultData> {
  return clientForApiKey().post<VaultData>(`/vaults/${vaultId}/seal`, {
    summary,
  });
}

export async function extendVault(
  vaultId: string,
  ttl: string,
): Promise<VaultData> {
  await clientForApiKey().post(`/vaults/${vaultId}/extend`, { ttl });
  return fetchVault(vaultId);
}

export async function persistVault(vaultId: string): Promise<VaultData> {
  return clientForApiKey().post<VaultData>(`/vaults/${vaultId}/persist`, {});
}

export async function deleteVault(vaultId: string): Promise<void> {
  await clientForApiKey().delete(`/vaults/${vaultId}`);
}

interface IssueTokenResponse {
  accessToken: string;
}

export async function issueToken(
  vaultId: string,
  options?: { expiresIn?: string },
): Promise<string> {
  const res = await clientForApiKey().post<IssueTokenResponse>(
    `/vaults/${vaultId}/tokens`,
    options ?? {},
  );
  return res.accessToken;
}
