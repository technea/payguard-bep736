import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import {
  PQ_LAYOUT_BYTES,
  assertExactLength,
  packTier1MlDsa65Payload,
} from "../bundler/pqPayloadPacker.ts";
import { bytesToHex } from "../bundler/pqUserOpSignature.ts";

export interface MlDsa65KeyPair {
  publicKey: Uint8Array; // 1952 bytes
  secretKey: Uint8Array; // 4032 bytes
}

export function generateMlDsa65KeyPair(seed?: Uint8Array): MlDsa65KeyPair {
  return ml_dsa65.keygen(seed);
}

export function signMlDsa65(
  messageHash: Uint8Array,
  secretKey: Uint8Array
): Uint8Array {
  assertExactLength(
    messageHash,
    PQ_LAYOUT_BYTES.TIER_1_ML_DSA_65.messageHash,
    "ML-DSA-65 messageHash"
  );
  return ml_dsa65.sign(messageHash, secretKey);
}

export function verifyMlDsa65Local(
  publicKey: Uint8Array,
  messageHash: Uint8Array,
  signature: Uint8Array
): boolean {
  assertExactLength(
    publicKey,
    PQ_LAYOUT_BYTES.TIER_1_ML_DSA_65.publicKey,
    "ML-DSA-65 publicKey"
  );
  assertExactLength(
    messageHash,
    PQ_LAYOUT_BYTES.TIER_1_ML_DSA_65.messageHash,
    "ML-DSA-65 messageHash"
  );
  assertExactLength(
    signature,
    PQ_LAYOUT_BYTES.TIER_1_ML_DSA_65.signature,
    "ML-DSA-65 signature"
  );
  return ml_dsa65.verify(signature, messageHash, publicKey);
}

/**
 * Signs a 32-byte digest with ML-DSA-65 and packs it into the exact 5,293-byte
 * BEP-736 0x71 precompile payload: `publicKey (1952B) || messageHash (32B) || signature (3309B)`.
 */
export function signAndPackTier1MlDsa65(
  messageHash: Uint8Array,
  keyPair: MlDsa65KeyPair
): {
  packedPayload: Uint8Array;
  packedPayloadHex: string;
  signature: Uint8Array;
} {
  const signature = signMlDsa65(messageHash, keyPair.secretKey);
  const packedPayload = packTier1MlDsa65Payload(
    keyPair.publicKey,
    messageHash,
    signature
  );
  return {
    packedPayload,
    packedPayloadHex: bytesToHex(packedPayload),
    signature,
  };
}

