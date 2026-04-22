// src/wallet.middleware.ts
import { getConfig, PrudraClient, PrudraError } from "@prudra/core";
function walletMiddleware(options) {
  return async (req, _res, next) => {
    try {
      if (options?.walletId) {
        const wallet = await fetchBYOWallet(options.walletId);
        req.wallet = normaliseBYOWallet(wallet);
      } else {
        const defaultWallet = await getDefaultBYOWallet();
        if (!defaultWallet) {
          return next(new PrudraError(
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
      if (error instanceof PrudraError) {
        next(error);
      } else {
        next(new PrudraError(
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
  const client = new PrudraClient(getConfig());
  return client.get(`/wallet-infra/byo-wallets/${walletId}`);
}
async function getDefaultBYOWallet() {
  const client = new PrudraClient(getConfig());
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
import {
  PrudraError as PrudraError2,
  PROBLEM_TYPES,
  getConfig as getConfig2,
  PrudraClient as PrudraClient2
} from "@prudra/core";
import { submitRouteSnapshot } from "@prudra/payments";
function payMiddleware(options) {
  return async (req, res, next) => {
    try {
      const sessionId = req.headers["x-prudra-session-id"] || req.headers["X-PRUDRA-SESSION-ID"];
      console.log("hedaers", req.headers);
      console.log("sessionId", sessionId);
      if (options.acceptSessions && sessionId) {
        console.log("checking for existing session", sessionId);
        try {
          const client = new PrudraClient2(getConfig2());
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
          const client = new PrudraClient2(getConfig2());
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
    throw new PrudraError2(
      "walletMiddleware must be placed before payMiddleware \u2014 req.wallet is not set",
      "https://api.prudra.dev/problems/internal-error",
      500
    );
  }
  const credential = protocol === "x402" ? req.headers["x-payment"] : req.headers["authorization"];
  const client = new PrudraClient2(getConfig2());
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
    throw new PrudraError2(
      `Payment verification failed: ${message}`,
      "https://api.prudra.dev/problems/internal-error",
      500
    );
  }
  if (!result.valid) {
    res.status(402).json({
      type: PROBLEM_TYPES.VERIFICATION_FAILED,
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
    throw new PrudraError2(
      "walletMiddleware must be placed before payMiddleware",
      "https://api.prudra.dev/problems/internal-error",
      500
    );
  }
  const client = new PrudraClient2(getConfig2());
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
    type: PROBLEM_TYPES.PAYMENT_REQUIRED,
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
    submitRouteSnapshot(capture).catch(() => {
    });
  } catch {
  }
}

// src/vault.middleware.ts
import { Vault } from "@prudra/vault";
import {
  PrudraError as PrudraError3,
  PrudraConflictError,
  PROBLEM_TYPES as PROBLEM_TYPES2
} from "@prudra/core";
function vaultMiddleware(options) {
  return async (req, res, next) => {
    try {
      if (req.vaultId) {
        const vault2 = await Vault.resume(req.vaultId);
        req.vault = vault2;
        next();
        return;
      }
      if (!req.payment) {
        throw new PrudraError3(
          "vaultMiddleware must be placed after payMiddleware \u2014 req.payment is not set.",
          "https://api.prudra.dev/problems/internal-error",
          500
        );
      }
      const description = typeof options?.description === "function" ? options.description(req) : options?.description ?? req.route?.path ?? req.path;
      const vault = await Vault.create({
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
      if (error instanceof PrudraConflictError && error.type === PROBLEM_TYPES2.VAULT_QUOTA_EXCEEDED) {
        res.status(402).json({
          type: PROBLEM_TYPES2.VAULT_QUOTA_EXCEEDED,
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
export {
  payMiddleware,
  vaultMiddleware,
  walletMiddleware
};
