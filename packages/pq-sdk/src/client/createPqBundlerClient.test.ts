import assert from "node:assert/strict";
import { PQ_PRECOMPILES, PQ_LAYOUT_BYTES, type BundlerRpcClient } from "../index.ts";
import { createPqBundlerClient } from "./createPqBundlerClient.ts";

function filled(length: number, value: number): Uint8Array {
  return new Uint8Array(length).fill(value);
}

const RETURN_ONE = "0x" + "00".repeat(31) + "01";
const RETURN_ZERO = "0x" + "00".repeat(32);
const THRESHOLD = 500_000_000_000_000_000n;

const tier1Inputs = {
  publicKey: filled(PQ_LAYOUT_BYTES.TIER_1_ML_DSA_65.publicKey, 0xaa),
  messageHash: filled(PQ_LAYOUT_BYTES.TIER_1_ML_DSA_65.messageHash, 0xbb),
  signature: filled(PQ_LAYOUT_BYTES.TIER_1_ML_DSA_65.signature, 0xcc),
};

const tier2Inputs = {
  messageHash: filled(PQ_LAYOUT_BYTES.TIER_2_SLH_DSA_128S.messageHash, 0x11),
  publicKey: filled(PQ_LAYOUT_BYTES.TIER_2_SLH_DSA_128S.publicKey, 0x22),
  signature: filled(PQ_LAYOUT_BYTES.TIER_2_SLH_DSA_128S.signature, 0x33),
};

// 1. Happy-path Tier 1 execution
{
  const rpcClient: BundlerRpcClient = {
    call: async ({ to }) => {
      assert.equal(to, PQ_PRECOMPILES.ML_DSA_65);
      return RETURN_ONE;
    },
  };

  const client = createPqBundlerClient({
    rpcClient,
    highValueThresholdWei: THRESHOLD,
    allowTier1Fallback: true,
  });

  const prepared = await client.prepareUserOp({
    amountWei: 1000n,
    tier1: tier1Inputs,
    tier2: tier2Inputs,
  });

  assert.equal(prepared.tier, "TIER_1");
  assert.equal(prepared.precompile, PQ_PRECOMPILES.ML_DSA_65);
  assert.equal(prepared.fixedGas, 9000n);
  assert.equal(prepared.simulationValid, true);
  assert.equal(prepared.fallbackUsed, false);
  assert.ok(prepared.signatureHex.startsWith("0x01"));
}

// 2. Tier 1 -> Tier 2 fallback when Tier 1 simulation returns 0
{
  const rpcClient: BundlerRpcClient = {
    call: async ({ to }) => {
      if (to === PQ_PRECOMPILES.ML_DSA_65) return RETURN_ZERO;
      if (to === PQ_PRECOMPILES.SLH_DSA_128S) return RETURN_ONE;
      throw new Error(`Unexpected precompile ${to}`);
    },
  };

  const client = createPqBundlerClient({
    rpcClient,
    highValueThresholdWei: THRESHOLD,
    allowTier1Fallback: true,
  });

  const prepared = await client.prepareUserOp({
    amountWei: 1000n,
    tier1: tier1Inputs,
    tier2: tier2Inputs,
  });

  assert.equal(prepared.tier, "TIER_2");
  assert.equal(prepared.precompile, PQ_PRECOMPILES.SLH_DSA_128S);
  assert.equal(prepared.fixedGas, 30000n);
  assert.equal(prepared.simulationValid, true);
  assert.equal(prepared.fallbackUsed, true);
  assert.ok(prepared.fallbackReason && prepared.fallbackReason.includes("0x72"));
  assert.ok(prepared.signatureHex.startsWith("0x02"));
}

console.log("createPqBundlerClient.test.ts: all assertions passed");

