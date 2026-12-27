import type { PQTier } from "./pqPayloadPacker.ts";
import {
  dryRunPqPayload,
  type BundlerRpcClient,
  type PqDryRunResult,
} from "./pqBundlerSimulation.ts";

export interface PolicyRoutingInput {
  amountWei: bigint;
  isRecoveryOrKeyRotation: boolean;
  highValueThresholdWei: bigint;
  allowTier1Fallback?: boolean;
}

export interface ExecuteWithFallbackParams {
  client: BundlerRpcClient;
  routing: PolicyRoutingInput;
  tier1Payload?: Uint8Array;
  tier2Payload?: Uint8Array;
}

export interface PolicyExecutionResult {
  selectedTier: PQTier;
  executedTier: PQTier;
  usedFallback: boolean;
  fallbackReason?: string;
  dryRun: PqDryRunResult;
}

export function selectPqTier(input: PolicyRoutingInput): PQTier {
  if (input.isRecoveryOrKeyRotation || input.amountWei >= input.highValueThresholdWei) {
    return "TIER_2";
  }
  return "TIER_1";
}

export async function executeWithFallback(
  params: ExecuteWithFallbackParams
): Promise<PolicyExecutionResult> {
  const selectedTier = selectPqTier(params.routing);

  if (selectedTier === "TIER_2") {
    if (!params.tier2Payload) {
      throw new Error("tier2Payload is required when TIER_2 is selected");
    }
    const dryRun = await dryRunPqPayload(params.client, "TIER_2", params.tier2Payload);
    return {
      selectedTier,
      executedTier: "TIER_2",
      usedFallback: false,
      dryRun,
    };
  }

  if (!params.tier1Payload) {
    throw new Error("tier1Payload is required when TIER_1 is selected");
  }

  const tier1DryRun = await dryRunPqPayload(params.client, "TIER_1", params.tier1Payload);
  if (tier1DryRun.valid) {
    return {
      selectedTier,
      executedTier: "TIER_1",
      usedFallback: false,
      dryRun: tier1DryRun,
    };
  }

  if (params.routing.allowTier1Fallback && params.tier2Payload) {
    const tier2DryRun = await dryRunPqPayload(params.client, "TIER_2", params.tier2Payload);
    return {
      selectedTier,
      executedTier: "TIER_2",
      usedFallback: true,
      fallbackReason: "TIER_1 dry-run returned invalid (0); escalated to TIER_2 (0x72)",
      dryRun: tier2DryRun,
    };
  }

  return {
    selectedTier,
    executedTier: "TIER_1",
    usedFallback: false,
    dryRun: tier1DryRun,
  };
}

