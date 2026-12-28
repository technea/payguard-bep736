import type { BundlerRpcClient } from "../bundler/pqBundlerSimulation.ts";
import { bytesToHex } from "../bundler/pqUserOpSignature.ts";

export interface NymTransportConfig {
  directRpcUrl: string;
  mixnetProxyUrl?: string;
  useMixnet: boolean;
  /**
   * Bypass guard: when true, refuses to issue any clearnet fetch call if mixnet
   * is disabled or unavailable. Throws ClearnetBypassError instead.
   */
  requireMixnet?: boolean;
  /**
   * Optional custom fetch implementation (e.g. `mixFetch` from `@nymproject/mix-fetch`).
   * If omitted and `useMixnet` is true without `mixnetProxyUrl`, dynamically loads
   * `@nymproject/mix-fetch` and calls `setupMixTunnel()`.
   */
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export class ClearnetBypassError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ClearnetBypassError";
  }
}

export interface StealthMetadataInput {
  accountAddress: string;
  recipientLabel: string;
  saltHex?: string;
}

export interface StealthMetadataCommitment {
  ephemeralPubKeyHash: string;
  encryptedMetadataHash: string;
  transportMode: "nym_mixnet" | "direct_rpc";
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hash = await globalThis.crypto.subtle.digest("SHA-256", data);
  return bytesToHex(new Uint8Array(hash));
}

/**
 * Creates a privacy-aware JSON-RPC transport adapter backed by `@nymproject/mix-fetch`
 * (real Nym 3-hop Sphinx mixnet via smolmix) or an explicit proxy URL.
 * Includes a clearnet bypass guard (`requireMixnet: true`).
 */
export function createNymTransportAdapter(config: NymTransportConfig): BundlerRpcClient {
  if (config.requireMixnet && !config.useMixnet) {
    throw new ClearnetBypassError(
      "Clearnet bypass blocked: requireMixnet=true but useMixnet=false"
    );
  }

  let mixFetchReady: Promise<typeof fetch> | null = null;
  const resolveFetch = async (): Promise<{ fn: typeof fetch; endpoint: string }> => {
    if (!config.useMixnet) {
      if (config.requireMixnet) {
        throw new ClearnetBypassError("Clearnet bypass blocked: mixnet disabled");
      }
      return { fn: config.fetchImpl ?? globalThis.fetch, endpoint: config.directRpcUrl };
    }

    if (config.fetchImpl) {
      return {
        fn: config.fetchImpl,
        endpoint: config.mixnetProxyUrl ?? config.directRpcUrl,
      };
    }

    if (config.mixnetProxyUrl) {
      return { fn: globalThis.fetch, endpoint: config.mixnetProxyUrl };
    }

    if (!mixFetchReady) {
      mixFetchReady = (async () => {
        // Optional Node/browser runtime dependency: loaded lazily so bundlers
        // that do not include @nymproject/mix-fetch (WASM/smolmix) still build.
        const pkgName = "@nymproject/mix-fetch";
        const mod = await import(/* webpackIgnore: true */ pkgName);
        await mod.setupMixTunnel();
        return mod.mixFetch as typeof fetch;
      })();
    }

    try {
      const fn = await mixFetchReady;
      return { fn, endpoint: config.directRpcUrl };
    } catch (err) {
      mixFetchReady = null;
      if (config.requireMixnet) {
        throw new ClearnetBypassError(
          `Clearnet bypass blocked: Nym mixnet setup failed (${err instanceof Error ? err.message : String(err)})`
        );
      }
      throw err;
    }
  };

  let reqId = 1;

  return {
    async call(params: { to: string; data: string }): Promise<string> {
      const { fn, endpoint } = await resolveFetch();
      const timeoutMs = config.timeoutMs ?? 60_000;

      const response = await fn(endpoint, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-payguard-transport": config.useMixnet ? "nym-mixnet" : "direct",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: reqId++,
          method: "eth_call",
          params: [{ to: params.to, data: params.data }, "latest"],
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (!response.ok) {
        throw new Error(`Transport HTTP ${response.status}: ${response.statusText}`);
      }
      const payload = (await response.json()) as {
        result?: string;
        error?: { message: string };
      };
      if (payload.error) {
        throw new Error(payload.error.message);
      }
      if (typeof payload.result !== "string") {
        throw new Error("Missing string result from privacy transport");
      }
      return payload.result;
    },
  };
}

/**
 * Derives opaque cryptographic commitments for Selective Visibility
 * ("Public Settlement, Private Books") without leaking plaintext policy or recipient metadata on-chain.
 */
export async function deriveStealthMetadata(
  input: StealthMetadataInput,
  useMixnet: boolean = false
): Promise<StealthMetadataCommitment> {
  const salt = input.saltHex ?? "0x00";
  const ephemeralPubKeyHash = await sha256Hex(
    `ephemeral:${input.accountAddress.toLowerCase()}:${salt}`
  );
  const encryptedMetadataHash = await sha256Hex(
    `meta:${input.accountAddress.toLowerCase()}:${input.recipientLabel}:${salt}`
  );

  return {
    ephemeralPubKeyHash,
    encryptedMetadataHash,
    transportMode: useMixnet ? "nym_mixnet" : "direct_rpc",
  };
}
