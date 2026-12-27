import assert from "node:assert/strict";
import { PQ_PRECOMPILES } from "./pqPayloadPacker.ts";
import {
  buildDummyPqPayload,
  buildDummyPqSignatureHex,
  estimatePqUserOpGas,
} from "./pqGasEstimator.ts";
import { computeDomainBoundDigest } from "./pqDomainBinder.ts";
import {
  createNymTransportAdapter,
  deriveStealthMetadata,
} from "../privacy/selectiveVisibility.ts";

// 1. Gas estimator & dummy payloads
{
  const dummy1 = buildDummyPqPayload("TIER_1");
  const dummy2 = buildDummyPqPayload("TIER_2");
  assert.equal(dummy1.byteLength, 5293);
  assert.equal(dummy2.byteLength, 7920);
  assert.ok(buildDummyPqSignatureHex("TIER_1").startsWith("0x01"));
  assert.ok(buildDummyPqSignatureHex("TIER_2").startsWith("0x02"));

  const est1 = estimatePqUserOpGas("TIER_1");
  assert.equal(est1.precompile, PQ_PRECOMPILES.ML_DSA_65);
  assert.equal(est1.extraCalldataGas, 5261n * 16n);
  assert.ok(est1.verificationGasLimit >= 150_000n);

  const est2 = estimatePqUserOpGas("TIER_2");
  assert.equal(est2.precompile, PQ_PRECOMPILES.SLH_DSA_128S);
  assert.equal(est2.extraCalldataGas, 7888n * 16n);
  assert.ok(est2.verificationGasLimit >= 150_000n);
}

// 2. Domain binding replay protection
{
  const base = {
    chainId: 97n,
    accountAddress: "0x6E64a252b1Ac9D9B20a83D5d438084F0424d6036",
    entryPointAddress: "0x0000000071727De22E5E9d8BAf0edAc6f37da032",
    nonce: 1n,
    callDataHex: "0xdeadbeef",
  };
  const d1 = await computeDomainBoundDigest(base);
  const d2 = await computeDomainBoundDigest({ ...base, chainId: 56n });
  assert.equal(d1.digestBytes.byteLength, 32);
  assert.notEqual(d1.digestHex, d2.digestHex);
}

// 3. Nym mixnet transport & stealth metadata
{
  let capturedUrl = "";
  let capturedHeader = "";
  const mockFetch = (async (url: string | URL | Request, init?: RequestInit) => {
    capturedUrl = String(url);
    const headers = init?.headers as Record<string, string>;
    capturedHeader = headers["x-payguard-transport"];
    return new Response(
      JSON.stringify({ jsonrpc: "2.0", id: 1, result: "0x" + "00".repeat(31) + "01" }),
      { status: 200, headers: { "content-type": "application/json" } }
    );
  }) as typeof fetch;

  const transport = createNymTransportAdapter({
    directRpcUrl: "https://data-seed-prebsc-1-s1.bnbchain.org:8545",
    mixnetProxyUrl: "https://nym-gateway.payguard.local/rpc",
    useMixnet: true,
    fetchImpl: mockFetch,
  });

  const res = await transport.call({ to: PQ_PRECOMPILES.ML_DSA_65, data: "0x12" });
  assert.equal(capturedUrl, "https://nym-gateway.payguard.local/rpc");
  assert.equal(capturedHeader, "nym-mixnet");
  assert.ok(res.endsWith("01"));

  const meta = await deriveStealthMetadata(
    { accountAddress: "0x6E64a252b1Ac9D9B20a83D5d438084F0424d6036", recipientLabel: "treasury" },
    true
  );
  assert.equal(meta.transportMode, "nym_mixnet");
  assert.equal(meta.ephemeralPubKeyHash.length, 66);
  assert.equal(meta.encryptedMetadataHash.length, 66);
}

console.log("pqPRDModules.test.ts: all assertions passed");


// 4. Clearnet bypass guard
{
  const { ClearnetBypassError } = await import("../privacy/selectiveVisibility.ts");
  assert.throws(
    () =>
      createNymTransportAdapter({
        directRpcUrl: "https://data-seed-prebsc-1-s1.bnbchain.org:8545",
        useMixnet: false,
        requireMixnet: true,
      }),
    ClearnetBypassError
  );
  console.log("clearnet bypass guard: assertion passed");
}
