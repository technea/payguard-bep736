export type PQTier = "TIER_1" | "TIER_2";

export const PQ_PRECOMPILES = {
  ML_DSA_65: "0x0000000000000000000000000000000000000071",
  SLH_DSA_128S: "0x0000000000000000000000000000000000000072",
} as const;

export const PQ_LAYOUT_BYTES = {
  TIER_1_ML_DSA_65: {
    publicKey: 1952,
    messageHash: 32,
    signature: 3309,
    total: 5293,
    fixedGas: 9000n,
  },
  TIER_2_SLH_DSA_128S: {
    messageHash: 32,
    publicKey: 32,
    signature: 7856,
    total: 7920,
    fixedGas: 30000n,
  },
} as const;

export interface BundlerRoute {
  precompile: (typeof PQ_PRECOMPILES)[keyof typeof PQ_PRECOMPILES];
  expectedBytes: number;
  fixedGas: bigint;
}

export class PQPayloadLengthError extends Error {
  constructor(field: string, expected: number, actual: number) {
    super(`Invalid ${field} byte length: expected ${expected} bytes, got ${actual} bytes`);
    this.name = "PQPayloadLengthError";
  }
}

export function assertExactLength(
  bytes: Uint8Array,
  expected: number,
  field: string
): void {
  if (!(bytes instanceof Uint8Array)) {
    throw new TypeError(`${field} must be a Uint8Array`);
  }
  if (bytes.byteLength !== expected) {
    throw new PQPayloadLengthError(field, expected, bytes.byteLength);
  }
}

export function validateTier1MlDsa65Inputs(
  publicKey: Uint8Array,
  messageHash: Uint8Array,
  signature: Uint8Array
): void {
  const layout = PQ_LAYOUT_BYTES.TIER_1_ML_DSA_65;
  assertExactLength(publicKey, layout.publicKey, "ML-DSA-65 publicKey");
  assertExactLength(messageHash, layout.messageHash, "ML-DSA-65 messageHash");
  assertExactLength(signature, layout.signature, "ML-DSA-65 signature");
}

export function validateTier2SlhDsa128sInputs(
  messageHash: Uint8Array,
  publicKey: Uint8Array,
  signature: Uint8Array
): void {
  const layout = PQ_LAYOUT_BYTES.TIER_2_SLH_DSA_128S;
  assertExactLength(messageHash, layout.messageHash, "SLH-DSA-128s messageHash");
  assertExactLength(publicKey, layout.publicKey, "SLH-DSA-128s publicKey");
  assertExactLength(signature, layout.signature, "SLH-DSA-128s signature");
}

/**
 * Packs Tier 1 ML-DSA-65 (0x71) raw payload without ABI padding or function selector:
 * publicKey (1952B) || messageHash (32B) || signature (3309B) = 5293B
 */
export function packTier1MlDsa65Payload(
  publicKey: Uint8Array,
  messageHash: Uint8Array,
  signature: Uint8Array
): Uint8Array {
  validateTier1MlDsa65Inputs(publicKey, messageHash, signature);

  const layout = PQ_LAYOUT_BYTES.TIER_1_ML_DSA_65;
  const packed = new Uint8Array(layout.total);
  packed.set(publicKey, 0);
  packed.set(messageHash, layout.publicKey);
  packed.set(signature, layout.publicKey + layout.messageHash);
  return packed;
}

/**
 * Packs Tier 2 SLH-DSA-SHA2-128s (0x72) raw payload without ABI padding or function selector:
 * messageHash (32B) || publicKey (32B) || signature (7856B) = 7920B
 */
export function packTier2SlhDsa128sPayload(
  messageHash: Uint8Array,
  publicKey: Uint8Array,
  signature: Uint8Array
): Uint8Array {
  validateTier2SlhDsa128sInputs(messageHash, publicKey, signature);

  const layout = PQ_LAYOUT_BYTES.TIER_2_SLH_DSA_128S;
  const packed = new Uint8Array(layout.total);
  packed.set(messageHash, 0);
  packed.set(publicKey, layout.messageHash);
  packed.set(signature, layout.messageHash + layout.publicKey);
  return packed;
}

export function resolveBundlerRoute(tier: PQTier): BundlerRoute {
  if (tier === "TIER_1") {
    return {
      precompile: PQ_PRECOMPILES.ML_DSA_65,
      expectedBytes: PQ_LAYOUT_BYTES.TIER_1_ML_DSA_65.total,
      fixedGas: PQ_LAYOUT_BYTES.TIER_1_ML_DSA_65.fixedGas,
    };
  }
  return {
    precompile: PQ_PRECOMPILES.SLH_DSA_128S,
    expectedBytes: PQ_LAYOUT_BYTES.TIER_2_SLH_DSA_128S.total,
    fixedGas: PQ_LAYOUT_BYTES.TIER_2_SLH_DSA_128S.fixedGas,
  };
}

