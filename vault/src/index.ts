export { Vault } from './vault.js';
export {
  createVault,
  fetchVault,
  fetchVaultWithToken,
  fetchManifest,
  fetchManifestWithToken,
  uploadFile,
  storeDocument,
  emitEvent,
  sealVault,
  extendVault,
  persistVault,
  deleteVault,
  issueToken,
} from './vault.service.js';
export { VaultSSE } from './sse.js';
export type { SSEHandler, SSEEvent } from './sse.js';
export { vaultMiddleware } from './middleware.js';
