"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.ts
var index_exports = {};
__export(index_exports, {
  payMiddleware: () => payMiddleware,
  vaultMiddleware: () => vaultMiddleware,
  walletMiddleware: () => walletMiddleware
});
module.exports = __toCommonJS(index_exports);

// src/wallet.middleware.ts
var import_core = require("@prudra/core");
function walletMiddleware(options) {
  return async (req, _res, next) => {
    try {
      if (options?.walletId) {
        const wallet = await fetchBYOWallet(options.walletId);
        req.wallet = normaliseBYOWallet(wallet);
      } else {
        const defaultWallet = await getDefaultBYOWallet();
        if (!defaultWallet) {
          return next(new import_core.PrudraError(
            "No wallet configured. Register a BYO wallet to get started.",
            "https://api.prudra.dev/problems/wallet-not-configured",
            402,
            "No wallet configured."
          ));
        }
        req.wallet = normaliseBYOWallet(defaultWallet);
      }
      next();
    } catch (error) {
      if (error instanceof import_core.PrudraError) {
        next(error);
      } else {
        next(new import_core.PrudraError(
          "Wallet lookup failed",
          "https://api.prudra.dev/problems/internal-error",
          500,
          error instanceof Error ? error.message : "Unknown error"
        ));
      }
    }
  };
}
async function fetchBYOWallet(walletId) {
  const client = new import_core.PrudraClient((0, import_core.getConfig)());
  return client.get(`/wallet-infra/byo-wallets/${walletId}`);
}
async function getDefaultBYOWallet() {
  const client = new import_core.PrudraClient((0, import_core.getConfig)());
  const wallets = await client.get("/wallet-infra/byo-wallets");
  const active = wallets.filter((w) => w.isActive);
  return active.length > 0 ? active[0] : null;
}
function normaliseBYOWallet(wallet) {
  return {
    id: wallet.id,
    address: wallet.address,
    network: wallet.network,
    chain: wallet.chain,
    coin: "USDC"
  };
}

// src/payment.middleware.ts
var import_core2 = require("@prudra/core");
var import_payments = require("@prudra/payments");
function payMiddleware(options) {
  return async (req, res, next) => {
    try {
      const sessionId = req.headers["x-prudra-session-id"] || req.headers["X-PRUDRA-SESSION-ID"];
      console.log("hedaers", req.headers);
      console.log("sessionId", sessionId);
      if (options.acceptSessions && sessionId) {
        console.log("checking for existing session", sessionId);
        try {
          const client = new import_core2.PrudraClient((0, import_core2.getConfig)());
          const existing = await client.get(`/sessions/${encodeURIComponent(sessionId)}`);
          console.log("FOUND SESSION?", existing);
          if (existing && !existing.isExpired) {
            req.sessionId = sessionId;
            req.vaultId = existing.vaultId;
            res.setHeader("X-PRUDRA-SESSION-ID", existing.sessionId);
            return next();
          }
        } catch {
        }
      }
      const protocol = detectProtocol(req);
      console.log("protocol", protocol);
      if (!protocol) {
        await handleUnauthenticated(req, res, options);
        return;
      }
      const passed = await callVerify(req, res, protocol, options);
      if (!passed) return;
      if (options.disableSnapshot !== true) {
        submitSnapshot(req, options, protocol);
      }
      if (options.acceptSessions && req.payment) {
        try {
          const client = new import_core2.PrudraClient((0, import_core2.getConfig)());
          const newSession = await client.post("/sessions", {
            paymentId: req.payment.paymentId,
            expiresIn: options.sessionTtl ?? 86400
          });
          res.setHeader("X-PRUDRA-SESSION-ID", newSession.sessionId);
          req.payment.sessionId = newSession.sessionId;
          req.sessionId = newSession.sessionId;
          req.vaultId = newSession.vaultId;
        } catch {
        }
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}
function detectProtocol(req) {
  const auth = req.headers["authorization"];
  if (typeof auth === "string" && auth.startsWith("Payment ")) return "mpp";
  if (req.headers["x-payment"]) return "x402";
  return null;
}
async function callVerify(req, res, protocol, options) {
  if (!req.wallet) {
    throw new import_core2.PrudraError(
      "walletMiddleware must be placed before payMiddleware \u2014 req.wallet is not set",
      "https://api.prudra.dev/problems/internal-error",
      500
    );
  }
  const credential = protocol === "x402" ? req.headers["x-payment"] : req.headers["authorization"];
  const client = new import_core2.PrudraClient((0, import_core2.getConfig)());
  let result;
  try {
    result = await client.post("/payments/verify", {
      protocol,
      credential,
      price: options.price,
      currency: options.currency ?? "USD",
      walletId: req.wallet.id,
      resource: req.route?.path ?? req.path,
      description: options.description
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new import_core2.PrudraError(
      `Payment verification failed: ${message}`,
      "https://api.prudra.dev/problems/internal-error",
      500
    );
  }
  if (!result.valid) {
    res.status(402).json({
      type: import_core2.PROBLEM_TYPES.VERIFICATION_FAILED,
      title: "Payment Failed",
      status: 402,
      detail: result.detail ?? "Payment verification failed. Submit a new payment.",
      error: result.error
    });
    return false;
  }
  req.payment = {
    protocol: result.protocol ?? protocol,
    amount: result.amount ?? options.price,
    txHash: result.txHash ?? "",
    receipt: credential,
    sessionId: null,
    paymentId: result.paymentId
  };
  return true;
}
async function handleUnauthenticated(req, res, options) {
  if (!req.wallet) {
    throw new import_core2.PrudraError(
      "walletMiddleware must be placed before payMiddleware",
      "https://api.prudra.dev/problems/internal-error",
      500
    );
  }
  const client = new import_core2.PrudraClient((0, import_core2.getConfig)());
  const challenge = await client.post("/payments/challenge", {
    walletId: req.wallet.id,
    hostname: req.hostname,
    price: options.price,
    description: options.description,
    acceptX402: options.acceptX402,
    acceptMPP: options.acceptMPP,
    intent: options.acceptSessions ? "session" : "charge"
  });
  console.log("[PAYMENT MIDDLEWARE] challenge:", challenge);
  const headers = {
    "Cache-Control": "no-store"
  };
  if (challenge.mpp) headers["WWW-Authenticate"] = challenge.mpp;
  if (challenge.x402) headers["X-PAYMENT-REQUIREMENTS"] = challenge.x402;
  res.set(headers);
  res.status(402).json({
    type: import_core2.PROBLEM_TYPES.PAYMENT_REQUIRED,
    title: "Payment Required",
    status: 402,
    detail: "Payment required. See WWW-Authenticate (MPP) or X-PAYMENT-REQUIREMENTS (x402)."
  });
}
function submitSnapshot(req, options, protocol) {
  try {
    const capture = {
      url: `${req.protocol}://${req.get("host")}${req.originalUrl}`,
      method: req.method,
      headers: req.headers,
      routePattern: req.route?.path ?? req.path,
      body: req.body ?? {},
      bodyContentType: req.get("content-type") ?? null,
      amount: options.price,
      protocol
    };
    (0, import_payments.submitRouteSnapshot)(capture).catch(() => {
    });
  } catch {
  }
}

// src/vault.middleware.ts
var import_vault = require("@prudra/vault");
var import_core3 = require("@prudra/core");
function vaultMiddleware(options) {
  return async (req, res, next) => {
    try {
      if (req.vaultId) {
        const vault2 = await import_vault.Vault.resume(req.vaultId);
        req.vault = vault2;
        next();
        return;
      }
      if (!req.payment) {
        throw new import_core3.PrudraError(
          "vaultMiddleware must be placed after payMiddleware \u2014 req.payment is not set.",
          "https://api.prudra.dev/problems/internal-error",
          500
        );
      }
      const description = typeof options?.description === "function" ? options.description(req) : options?.description ?? req.route?.path ?? req.path;
      const vault = await import_vault.Vault.create({
        description,
        ttl: options?.ttl ?? "24h",
        metadata: {
          paymentId: req.payment.paymentId,
          protocol: req.payment.protocol,
          routePath: req.route?.path ?? req.path
        }
      });
      req.vault = vault;
      next();
    } catch (error) {
      if (error instanceof import_core3.PrudraConflictError && error.type === import_core3.PROBLEM_TYPES.VAULT_QUOTA_EXCEEDED) {
        res.status(402).json({
          type: import_core3.PROBLEM_TYPES.VAULT_QUOTA_EXCEEDED,
          title: "Vault Quota Exceeded",
          status: 402,
          detail: "Your organisation has reached its active vault limit. Upgrade your plan to create more vaults."
        });
        return;
      }
      next(error);
    }
  };
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  payMiddleware,
  vaultMiddleware,
  walletMiddleware
});
