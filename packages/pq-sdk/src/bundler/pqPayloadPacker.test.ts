import assert from "node:assert/strict";
import {
  PQ_PRECOMPILES,
  PQ_LAYOUT_BYTES,
  PQPayloadLengthError,
  packTier1MlDsa65Payload,
  packTier2SlhDsa128sPayload,
  resolveBundlerRoute,
} from "./pqPayloadPacker.ts";

function filled(length: number, value: number): Uint8Array {
  return new Uint8Array(length).fill(value);
}

// 1. Tier 1 (0x71) valid exact-length packing
{
  const pk = filled(PQ_LAYOUT_BYTES.TIER_1_ML_DSA_65.publicKey, 0xaa);
  const msg = filled(PQ_LAYOUT_BYTES.TIER_1_ML_DSA_65.messageHash, 0xbb);
  const sig = filled(PQ_LAYOUT_BYTES.TIER_1_ML_DSA_65.signature, 0xcc);

  const packed = packTier1MlDsa65Payload(pk, msg, sig);
  assert.equal(packed.byteLength, 5293);
  assert.equal(packed[0], 0xaa);
  assert.equal(packed[1952], 0xbb);
  assert.equal(packed[1952 + 32], 0xcc);

  const route = resolveBundlerRoute("TIER_1");
  assert.equal(route.precompile, PQ_PRECOMPILES.ML_DSA_65);
  assert.equal(route.expectedBytes, 5293);
  assert.equal(route.fixedGas, 9000n);
}

// 2. Tier 1 (0x71) invalid-length rejections
{
  const validPk = filled(1952, 1);
  const validMsg = filled(32, 2);
  const validSig = filled(3309, 3);

  assert.throws(
    () => packTier1MlDsa65Payload(filled(1951, 1), validMsg, validSig),
    PQPayloadLengthError
  );
  assert.throws(
    () => packTier1MlDsa65Payload(validPk, filled(31, 2), validSig),
    PQPayloadLengthError
  );
  assert.throws(
    () => packTier1MlDsa65Payload(validPk, validMsg, filled(3310, 3)),
    PQPayloadLengthError
  );
}

// 3. Tier 2 (0x72) valid exact-length packing
{
  const msg = filled(PQ_LAYOUT_BYTES.TIER_2_SLH_DSA_128S.messageHash, 0x11);
  const pk = filled(PQ_LAYOUT_BYTES.TIER_2_SLH_DSA_128S.publicKey, 0x22);
  const sig = filled(PQ_LAYOUT_BYTES.TIER_2_SLH_DSA_128S.signature, 0x33);

  const packed = packTier2SlhDsa128sPayload(msg, pk, sig);
  assert.equal(packed.byteLength, 7920);
  assert.equal(packed[0], 0x11);
  assert.equal(packed[32], 0x22);
  assert.equal(packed[64], 0x33);

  const route = resolveBundlerRoute("TIER_2");
  assert.equal(route.precompile, PQ_PRECOMPILES.SLH_DSA_128S);
  assert.equal(route.expectedBytes, 7920);
  assert.equal(route.fixedGas, 30000n);
}

// 4. Tier 2 (0x72) invalid-length rejections
{
  const validMsg = filled(32, 1);
  const validPk = filled(32, 2);
  const validSig = filled(7856, 3);

  assert.throws(
    () => packTier2SlhDsa128sPayload(filled(33, 1), validPk, validSig),
    PQPayloadLengthError
  );
  assert.throws(
    () => packTier2SlhDsa128sPayload(validMsg, filled(31, 2), validSig),
    PQPayloadLengthError
  );
  assert.throws(
    () => packTier2SlhDsa128sPayload(validMsg, validPk, filled(7855, 3)),
    PQPayloadLengthError
  );
}

console.log("pqPayloadPacker.test.ts: all assertions passed");
