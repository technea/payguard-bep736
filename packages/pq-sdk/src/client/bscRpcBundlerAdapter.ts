import type { BundlerRpcClient } from "../bundler/pqBundlerSimulation.ts";

export interface BscRpcAdapterConfig {
  rpcUrl: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export class BscRpcError extends Error {
  readonly code?: number;

  constructor(message: string, code?: number) {
    super(message);
    this.name = "BscRpcError";
    this.code = code;
  }
}

interface JsonRpcResponse {
  jsonrpc: string;
  id: number;
  result?: string;
  error?: {
    code: number;
    message: string;
  };
}

export function createBscRpcBundlerAdapter(config: BscRpcAdapterConfig): BundlerRpcClient {
  const fetchFn = config.fetchImpl ?? globalThis.fetch;
  const timeoutMs = config.timeoutMs ?? 15_000;
  let requestId = 1;

  return {
    async call(params: { to: string; data: string }): Promise<string> {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const response = await fetchFn(config.rpcUrl, {
          method: "POST",
          headers: { "content-type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: requestId++,
            method: "eth_call",
            params: [{ to: params.to, data: params.data }, "latest"],
          }),
        });

        if (!response.ok) {
          throw new BscRpcError(`HTTP ${response.status}: ${response.statusText}`);
        }

        const payload = (await response.json()) as JsonRpcResponse;
        if (payload.error) {
          throw new BscRpcError(payload.error.message, payload.error.code);
        }
        if (typeof payload.result !== "string") {
          throw new BscRpcError("Missing string result in JSON-RPC response");
        }
        return payload.result;
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

