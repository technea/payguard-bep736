import {
  type PQTier,
  PQ_PRECOMPILES,
  PQPayloadLengthError,
  assertExactLength,
  resolveBundlerRoute,
} from "./pqPayloadPacker.ts";

export const PqTierFlag = {
  TIER_1: 0x01,
  TIER_2: 0x02,
} as const;

export type PqTierFlagValue = (typeof PqTierFlag)[keyof typeof PqTierFlag];

export class InvalidPqTierFlagError extends Error {
  constructor(flag: number) {
    super(`Invalid PQ tier flag: 0x${flag.toString(16).padStart(2, "0")}`);
    this.name = "InvalidPqTierFlagError";
  }
}

export interface DecodedPqUserOpSignature {
  tier: PQTier;
  precompile: (typeof PQ_PRECOMPILES)[keyof typeof PQ_PRECOMPILES];
  payload: Uint8Array;
}

export function bytesToHex(bytes: Uint8Array): string {
  let hex = "0x";
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, "0");
  }
  return hex;
}

export function hexToBytes(hex: string): Uint8Array {
  if (!hex.startsWith("0x")) {
    throw new Error("Hex string must be 0x-prefixed");
  }
  const body = hex.slice(2);
  if (body.length % 2 !== 0) {
    throw new Error("Hex string must have an even number of characters");
  }
  const out = new Uint8Array(body.length / 2);
  for (let i = 0; i < out.length; i++) {
    const byte = Number.parseInt(body.slice(i * 2, i * 2 + 2), 16);
    if (Number.isNaN(byte)) {
      throw new Error(`Invalid hex character at byte ${i}`);
    }
    out[i] = byte;
  }
  return out;
}

/**
 * Encodes `tierFlag || packedPayload` as a 0x-prefixed hex string with zero ABI padding.
 */
export function encodePqUserOpSignature(
  tier: PQTier,
  packedPayload: Uint8Array
): string {
  const route = resolveBundlerRoute(tier);
  assertExactLength(packedPayload, route.expectedBytes, `${tier} packedPayload`);

  const flag = tier === "TIER_1" ? PqTierFlag.TIER_1 : PqTierFlag.TIER_2;
  const combined = new Uint8Array(1 + packedPayload.byteLength);
  combined[0] = flag;
  combined.set(packedPayload, 1);
  return bytesToHex(combined);
}

/**
 * Decodes a 0x-prefixed `tierFlag || packedPayload` signature and validates its exact length.
 */
export function decodePqUserOpSignature(
  signatureHex: string
): DecodedPqUserOpSignature {
  const raw = hexToBytes(signatureHex);
  if (raw.byteLength < 1) {
    throw new PQPayloadLengthError("signature", 1, 0);
  }

  const flag = raw[0];
  let tier: PQTier;
  if (flag === PqTierFlag.TIER_1) {
    tier = "TIER_1";
  } else if (flag === PqTierFlag.TIER_2) {
    tier = "TIER_2";
  } else {
    throw new InvalidPqTierFlagError(flag);
  }

  const route = resolveBundlerRoute(tier);
  const payload = raw.slice(1);
  assertExactLength(payload, route.expectedBytes, `${tier} packedPayload`);

  return {
    tier,
    precompile: route.precompile,
    payload,
  };
}

