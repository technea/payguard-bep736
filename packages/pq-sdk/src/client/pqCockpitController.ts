import {
  type PqBundlerClient,
  type PrepareUserOpParams,
  type PqBundlerClientConfig,
  createPqBundlerClient,
} from "./createPqBundlerClient.ts";

export type CockpitPreflightStatus = "ready" | "fallback_ready" | "blocked";

export interface CockpitPreflightResult {
  status: CockpitPreflightStatus;
  summary: string;
  precompile?: string;
  fixedGas?: bigint;
  signatureHex?: string;
  fallbackUsed: boolean;
  fallbackReason?: string;
  errorMessage?: string;
}

export interface PqCockpitController {
  runPreflight: (params: PrepareUserOpParams) => Promise<CockpitPreflightResult>;
}

export function createPqCockpitController(
  configOrClient: PqBundlerClientConfig | PqBundlerClient
): PqCockpitController {
  const client: PqBundlerClient =
    "prepareUserOp" in configOrClient
      ? configOrClient
      : createPqBundlerClient(configOrClient);

  return {
    async runPreflight(params: PrepareUserOpParams): Promise<CockpitPreflightResult> {
      try {
        const prepared = await client.prepareUserOp(params);

        if (!prepared.simulationValid) {
          return {
            status: "blocked",
            summary: `Precompile ${prepared.precompile} rejected signature simulation`,
            precompile: prepared.precompile,
            fixedGas: prepared.fixedGas,
            signatureHex: prepared.signatureHex,
            fallbackUsed: prepared.fallbackUsed,
            fallbackReason: prepared.fallbackReason,
            errorMessage: "Precompile simulation returned 0",
          };
        }

        if (prepared.fallbackUsed) {
          return {
            status: "fallback_ready",
            summary: `Escalated to ${prepared.tier} (${prepared.precompile})`,
            precompile: prepared.precompile,
            fixedGas: prepared.fixedGas,
            signatureHex: prepared.signatureHex,
            fallbackUsed: true,
            fallbackReason: prepared.fallbackReason,
          };
        }

        return {
          status: "ready",
          summary: `${prepared.tier} verified (${prepared.precompile})`,
          precompile: prepared.precompile,
          fixedGas: prepared.fixedGas,
          signatureHex: prepared.signatureHex,
          fallbackUsed: false,
        };
      } catch (err: unknown) {
        const errorMessage = err instanceof Error ? err.message : String(err);
        return {
          status: "blocked",
          summary: "Preflight blocked by validation or RPC error",
          fallbackUsed: false,
          errorMessage,
        };
      }
    },
  };
}

