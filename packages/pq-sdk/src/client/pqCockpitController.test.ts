import assert from "node:assert/strict";
import {
  PQ_PRECOMPILES,
  PQ_LAYOUT_BYTES,
  type BundlerRpcClient,
} from "../index.ts";
import { createPqCockpitController } from "./pqCockpitController.ts";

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

// 1. "ready" state
{
  const rpcClient: BundlerRpcClient = {
    call: async () => RETURN_ONE,
  };
  const controller = createPqCockpitController({
    rpcClient,
    highValueThresholdWei: THRESHOLD,
    allowTier1Fallback: true,
  });

  const res = await controller.runPreflight({
    amountWei: 100n,
    tier1: tier1Inputs,
    tier2: tier2Inputs,
  });

  assert.equal(res.status, "ready");
  assert.equal(res.precompile, PQ_PRECOMPILES.ML_DSA_65);
  assert.equal(res.fixedGas, 9000n);
  assert.equal(res.fallbackUsed, false);
  assert.ok(res.signatureHex?.startsWith("0x01"));
}

// 2. "fallback_ready" state
{
  const rpcClient: BundlerRpcClient = {
    call: async ({ to }) =>
      to === PQ_PRECOMPILES.ML_DSA_65 ? RETURN_ZERO : RETURN_ONE,
  };
  const controller = createPqCockpitController({
    rpcClient,
    highValueThresholdWei: THRESHOLD,
    allowTier1Fallback: true,
  });

  const res = await controller.runPreflight({
    amountWei: 100n,
    tier1: tier1Inputs,
    tier2: tier2Inputs,
  });

  assert.equal(res.status, "fallback_ready");
  assert.equal(res.precompile, PQ_PRECOMPILES.SLH_DSA_128S);
  assert.equal(res.fixedGas, 30000n);
  assert.equal(res.fallbackUsed, true);
  assert.ok(res.fallbackReason?.includes("0x72"));
}

// 3. "blocked" state (error thrown)
{
  const rpcClient: BundlerRpcClient = {
    call: async () => {
      throw new Error("RPC timeout");
    },
  };
  const controller = createPqCockpitController({
    rpcClient,
    highValueThresholdWei: THRESHOLD,
  });

  const res = await controller.runPreflight({
    amountWei: 100n,
    tier1: tier1Inputs,
  });

  assert.equal(res.status, "blocked");
  assert.equal(res.fallbackUsed, false);
  assert.equal(res.errorMessage, "RPC timeout");
}

console.log("pqCockpitController.test.ts: all assertions passed");

