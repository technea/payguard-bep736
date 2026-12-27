import { PQ_LAYOUT_BYTES, type PrepareUserOpParams } from "@payguard/pq-sdk";

export const DEMO_HIGH_VALUE_THRESHOLD_WEI = 500_000_000_000_000_000n; // 0.5 BNB
export const DEMO_LOW_VALUE_AMOUNT_WEI = 100_000_000_000_000_000n; // 0.1 BNB (Tier 1)
export const DEMO_HIGH_VALUE_AMOUNT_WEI = 1_000_000_000_000_000_000n; // 1.0 BNB (Tier 2)

export function createDemoPreflightParams(
  preset: "TIER_1_LOW_VALUE" | "TIER_2_HIGH_VALUE"
): PrepareUserOpParams {
  return {
    amountWei:
      preset === "TIER_2_HIGH_VALUE"
        ? DEMO_HIGH_VALUE_AMOUNT_WEI
        : DEMO_LOW_VALUE_AMOUNT_WEI,
    tier1: {
      publicKey: new Uint8Array(PQ_LAYOUT_BYTES.TIER_1_ML_DSA_65.publicKey).fill(0xaa),
      messageHash: new Uint8Array(PQ_LAYOUT_BYTES.TIER_1_ML_DSA_65.messageHash).fill(0xbb),
      signature: new Uint8Array(PQ_LAYOUT_BYTES.TIER_1_ML_DSA_65.signature).fill(0xcc),
    },
    tier2: {
      messageHash: new Uint8Array(PQ_LAYOUT_BYTES.TIER_2_SLH_DSA_128S.messageHash).fill(0x11),
      publicKey: new Uint8Array(PQ_LAYOUT_BYTES.TIER_2_SLH_DSA_128S.publicKey).fill(0x22),
      signature: new Uint8Array(PQ_LAYOUT_BYTES.TIER_2_SLH_DSA_128S.signature).fill(0x33),
    },
  };
}

