import {
  type PQTier,
  type BundlerRpcClient,
  packTier1MlDsa65Payload,
  packTier2SlhDsa128sPayload,
  encodePqUserOpSignature,
  executeWithFallback,
} from "../index.ts";

export interface PqBundlerClientConfig {
  rpcClient: BundlerRpcClient;
  highValueThresholdWei: bigint;
  allowTier1Fallback?: boolean;
}

export interface Tier1SignInputs {
  publicKey: Uint8Array;
  messageHash: Uint8Array;
  signature: Uint8Array;
}

export interface Tier2SignInputs {
  messageHash: Uint8Array;
  publicKey: Uint8Array;
  signature: Uint8Array;
}

export interface PrepareUserOpParams {
  amountWei: bigint;
  isRecoveryOrKeyRotation?: boolean;
  tier1?: Tier1SignInputs;
  tier2?: Tier2SignInputs;
}

export interface PreparedUserOp {
  tier: PQTier;
  precompile: string;
  fixedGas: bigint;
  signatureHex: string;
  simulationValid: boolean;
  fallbackUsed: boolean;
  fallbackReason?: string;
}

export interface PqBundlerClient {
  prepareUserOp: (params: PrepareUserOpParams) => Promise<PreparedUserOp>;
}

export function createPqBundlerClient(config: PqBundlerClientConfig): PqBundlerClient {
  return {
    async prepareUserOp(params: PrepareUserOpParams): Promise<PreparedUserOp> {
      const tier1Payload = params.tier1
        ? packTier1MlDsa65Payload(
            params.tier1.publicKey,
            params.tier1.messageHash,
            params.tier1.signature
          )
        : undefined;

      const tier2Payload = params.tier2
        ? packTier2SlhDsa128sPayload(
            params.tier2.messageHash,
            params.tier2.publicKey,
            params.tier2.signature
          )
        : undefined;

      const result = await executeWithFallback({
        client: config.rpcClient,
        routing: {
          amountWei: params.amountWei,
          isRecoveryOrKeyRotation: params.isRecoveryOrKeyRotation ?? false,
          highValueThresholdWei: config.highValueThresholdWei,
          allowTier1Fallback: config.allowTier1Fallback,
        },
        tier1Payload,
        tier2Payload,
      });

      const activePayload =
        result.executedTier === "TIER_2" ? tier2Payload : tier1Payload;
      if (!activePayload) {
        throw new Error(`Missing payload for executed tier ${result.executedTier}`);
      }

      return {
        tier: result.executedTier,
        precompile: result.dryRun.precompile,
        fixedGas: result.dryRun.fixedGas,
        signatureHex: encodePqUserOpSignature(result.executedTier, activePayload),
        simulationValid: result.dryRun.valid,
        fallbackUsed: result.usedFallback,
        fallbackReason: result.fallbackReason,
      };
    },
  };
}

