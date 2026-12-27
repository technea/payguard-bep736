import {
  type PQTier,
  PQ_LAYOUT_BYTES,
  resolveBundlerRoute,
} from "./pqPayloadPacker.ts";
import { encodePqUserOpSignature } from "./pqUserOpSignature.ts";

export const CALLDATA_GAS_PER_NON_ZERO_BYTE = 16n;
export const BASE_PRE_VERIFICATION_GAS = 21_000n;
export const MIN_VERIFICATION_GAS_LIMIT = 150_000n;
export const ECDSA_BASELINE_GAS = 3_000n;
export const ECDSA_SIGNATURE_BYTES = 65;

export interface PqGasEstimate {
  tier: PQTier;
  precompile: string;
  payloadBytes: number;
  signatureBytes: number;
  ratioVsEcdsa: number;
  extraCalldataGas: bigint;
  precompileGas: bigint;
  preVerificationGas: bigint;
  verificationGasLimit: bigint;
  totalEstimatedGas: bigint;
}

/**
 * Generates a valid-length non-zero dummy PQ payload for `eth_estimateUserOperationGas`
 * so bundlers never under-estimate calldata or fixed precompile gas (BEP-736).
 */
export function buildDummyPqPayload(tier: PQTier): Uint8Array {
  const route = resolveBundlerRoute(tier);
  return new Uint8Array(route.expectedBytes).fill(0xaa);
}

/**
 * Returns a 0x-prefixed dummy UserOp signature (`tierFlag || dummyPayload`).
 */
export function buildDummyPqSignatureHex(tier: PQTier): string {
  return encodePqUserOpSignature(tier, buildDummyPqPayload(tier));
}

/**
 * Computes conservative ERC-4337 v0.7 gas limits for oversized BEP-736 PQ UserOperations.
 */
export function estimatePqUserOpGas(
  tier: PQTier,
  callGasLimit: bigint = 100_000n
): PqGasEstimate {
  const route = resolveBundlerRoute(tier);
  const signatureBytes =
    tier === "TIER_1"
      ? PQ_LAYOUT_BYTES.TIER_1_ML_DSA_65.publicKey + PQ_LAYOUT_BYTES.TIER_1_ML_DSA_65.signature
      : PQ_LAYOUT_BYTES.TIER_2_SLH_DSA_128S.publicKey + PQ_LAYOUT_BYTES.TIER_2_SLH_DSA_128S.signature;

  const extraCalldataGas = BigInt(signatureBytes) * CALLDATA_GAS_PER_NON_ZERO_BYTE;
  const preVerificationGas = BASE_PRE_VERIFICATION_GAS + extraCalldataGas;
  const verificationGasLimit =
    route.fixedGas + 141_000n > MIN_VERIFICATION_GAS_LIMIT
      ? route.fixedGas + 141_000n
      : MIN_VERIFICATION_GAS_LIMIT;

  return {
    tier,
    precompile: route.precompile,
    payloadBytes: route.expectedBytes,
    signatureBytes,
    ratioVsEcdsa: Math.round(signatureBytes / ECDSA_SIGNATURE_BYTES),
    extraCalldataGas,
    precompileGas: route.fixedGas,
    preVerificationGas,
    verificationGasLimit,
    totalEstimatedGas: preVerificationGas + verificationGasLimit + callGasLimit,
  };
}

