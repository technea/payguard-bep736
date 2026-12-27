import assert from "node:assert/strict";
import { PQ_PRECOMPILES, PQ_LAYOUT_BYTES } from "./pqPayloadPacker.ts";
import type { BundlerRpcClient } from "./pqBundlerSimulation.ts";
import { selectPqTier, executeWithFallback } from "./pqPolicyRouter.ts";

function filled(length: number, value: number): Uint8Array {
  return new Uint8Array(length).fill(value);
}

const RETURN_ONE = "0x" + "00".repeat(31) + "01";
const RETURN_ZERO = "0x" + "00".repeat(32);

const THRESHOLD = 500_000_000_000_000_000n; // 0.5 BNB

// 1. Threshold & recovery routing
{
  assert.equal(
    selectPqTier({
      amountWei: THRESHOLD - 1n,
      isRecoveryOrKeyRotation: false,
      highValueThresholdWei: THRESHOLD,
    }),
    "TIER_1"
  );

  assert.equal(
    selectPqTier({
      amountWei: THRESHOLD,
      isRecoveryOrKeyRotation: false,
      highValueThresholdWei: THRESHOLD,
    }),
    "TIER_2"
  );

  assert.equal(
    selectPqTier({
      amountWei: 0n,
      isRecoveryOrKeyRotation: true,
      highValueThresholdWei: THRESHOLD,
    }),
    "TIER_2"
  );
}

// 2. Tier 1 -> Tier 2 fallback when Tier 1 dry-run returns 0
{
  const tier1Payload = filled(PQ_LAYOUT_BYTES.TIER_1_ML_DSA_65.total, 0x11);
  const tier2Payload = filled(PQ_LAYOUT_BYTES.TIER_2_SLH_DSA_128S.total, 0x22);

  const client: BundlerRpcClient = {
    call: async ({ to }) => {
      if (to === PQ_PRECOMPILES.ML_DSA_65) return RETURN_ZERO;
      if (to === PQ_PRECOMPILES.SLH_DSA_128S) return RETURN_ONE;
      throw new Error(`Unexpected target ${to}`);
    },
  };

  const res = await executeWithFallback({
    client,
    routing: {
      amountWei: 100n,
      isRecoveryOrKeyRotation: false,
      highValueThresholdWei: THRESHOLD,
      allowTier1Fallback: true,
    },
    tier1Payload,
    tier2Payload,
  });

  assert.equal(res.selectedTier, "TIER_1");
  assert.equal(res.executedTier, "TIER_2");
  assert.equal(res.usedFallback, true);
  assert.ok(res.fallbackReason && res.fallbackReason.includes("0x72"));
  assert.equal(res.dryRun.valid, true);
  assert.equal(res.dryRun.fixedGas, 30000n);
}

// 3. No fallback when allowTier1Fallback is false
{
  const tier1Payload = filled(PQ_LAYOUT_BYTES.TIER_1_ML_DSA_65.total, 0x11);
  const client: BundlerRpcClient = {
    call: async () => RETURN_ZERO,
  };

  const res = await executeWithFallback({
    client,
    routing: {
      amountWei: 100n,
      isRecoveryOrKeyRotation: false,
      highValueThresholdWei: THRESHOLD,
      allowTier1Fallback: false,
    },
    tier1Payload,
  });

  assert.equal(res.selectedTier, "TIER_1");
  assert.equal(res.executedTier, "TIER_1");
  assert.equal(res.usedFallback, false);
  assert.equal(res.dryRun.valid, false);
}

console.log("pqPolicyRouter.test.ts: all assertions passed");

