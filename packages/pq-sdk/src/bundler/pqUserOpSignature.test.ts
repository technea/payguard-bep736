import assert from "node:assert/strict";
import {
  PQ_PRECOMPILES,
  PQ_LAYOUT_BYTES,
  PQPayloadLengthError,
} from "./pqPayloadPacker.ts";
import {
  InvalidPqTierFlagError,
  encodePqUserOpSignature,
  decodePqUserOpSignature,
} from "./pqUserOpSignature.ts";
import { dryRunPqPayload, type BundlerRpcClient } from "./pqBundlerSimulation.ts";

function filled(length: number, value: number): Uint8Array {
  return new Uint8Array(length).fill(value);
}

const RETURN_ONE = "0x" + "00".repeat(31) + "01";
const RETURN_ZERO = "0x" + "00".repeat(32);

// 1. Round-trip encode/decode for TIER_1 and TIER_2
{
  const tier1Payload = filled(PQ_LAYOUT_BYTES.TIER_1_ML_DSA_65.total, 0xab);
  const sig1 = encodePqUserOpSignature("TIER_1", tier1Payload);
  assert.equal(sig1.length, 2 + (1 + 5293) * 2);

  const decoded1 = decodePqUserOpSignature(sig1);
  assert.equal(decoded1.tier, "TIER_1");
  assert.equal(decoded1.precompile, PQ_PRECOMPILES.ML_DSA_65);
  assert.equal(decoded1.payload.byteLength, 5293);
  assert.equal(decoded1.payload[0], 0xab);

  const tier2Payload = filled(PQ_LAYOUT_BYTES.TIER_2_SLH_DSA_128S.total, 0xcd);
  const sig2 = encodePqUserOpSignature("TIER_2", tier2Payload);
  assert.equal(sig2.length, 2 + (1 + 7920) * 2);

  const decoded2 = decodePqUserOpSignature(sig2);
  assert.equal(decoded2.tier, "TIER_2");
  assert.equal(decoded2.precompile, PQ_PRECOMPILES.SLH_DSA_128S);
  assert.equal(decoded2.payload.byteLength, 7920);
  assert.equal(decoded2.payload[0], 0xcd);
}

// 2. Invalid tier flag & invalid length rejections
{
  const badFlagHex = "0x03" + "aa".repeat(5293);
  assert.throws(() => decodePqUserOpSignature(badFlagHex), InvalidPqTierFlagError);

  assert.throws(
    () => encodePqUserOpSignature("TIER_1", filled(100, 1)),
    PQPayloadLengthError
  );
  assert.throws(
    () => decodePqUserOpSignature("0x02" + "aa".repeat(100)),
    PQPayloadLengthError
  );
}

// 3. dryRunPqPayload 1 vs 0 handling with mocked BundlerRpcClient
{
  const payload = filled(PQ_LAYOUT_BYTES.TIER_1_ML_DSA_65.total, 0x11);

  const validClient: BundlerRpcClient = {
    call: async ({ to }) => {
      assert.equal(to, PQ_PRECOMPILES.ML_DSA_65);
      return RETURN_ONE;
    },
  };
  const resValid = await dryRunPqPayload(validClient, "TIER_1", payload);
  assert.equal(resValid.valid, true);
  assert.equal(resValid.fixedGas, 9000n);

  const invalidClient: BundlerRpcClient = {
    call: async () => RETURN_ZERO,
  };
  const resInvalid = await dryRunPqPayload(invalidClient, "TIER_1", payload);
  assert.equal(resInvalid.valid, false);
}

console.log("pqUserOpSignature.test.ts: all assertions passed");

