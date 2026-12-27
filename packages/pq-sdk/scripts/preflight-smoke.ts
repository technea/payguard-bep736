import {
  PQ_LAYOUT_BYTES,
  createBscRpcBundlerAdapter,
  createPqCockpitController,
} from "../src/index.ts";

function getArg(flag: string, fallback: string): string {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  return fallback;
}

const rpcUrl = getArg(
  "--rpc-url",
  process.env.BSC_TESTNET_RPC_URL ?? "https://data-seed-prebsc-1-s1.bnbchain.org:8545"
);
const tier = getArg("--tier", "TIER_1") === "TIER_2" ? "TIER_2" : "TIER_1";
const thresholdWei = BigInt(getArg("--threshold-wei", "500000000000000000"));

const rpcClient = createBscRpcBundlerAdapter({ rpcUrl, timeoutMs: 10_000 });
const controller = createPqCockpitController({
  rpcClient,
  highValueThresholdWei: thresholdWei,
  allowTier1Fallback: true,
});

const amountWei = tier === "TIER_2" ? thresholdWei : 1000n;

const result = await controller.runPreflight({
  amountWei,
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
});

console.log(
  JSON.stringify(
    result,
    (_key, value) => (typeof value === "bigint" ? value.toString() : value),
    2
  )
);

