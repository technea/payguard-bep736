import assert from "node:assert/strict";
import { PQ_PRECOMPILES } from "../index.ts";
import { createBscRpcBundlerAdapter, BscRpcError } from "./bscRpcBundlerAdapter.ts";

// 1. Verifies eth_call payload formatting and result return
{
  let capturedUrl = "";
  let capturedMethod = "";
  let capturedBody: Record<string, unknown> = {};

  const mockFetch = (async (url: string | URL | Request, init?: RequestInit) => {
    capturedUrl = String(url);
    capturedMethod = init?.method ?? "";
    capturedBody = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
    return new Response(
      JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        result: "0x" + "00".repeat(31) + "01",
      }),
      { status: 200, headers: { "content-type": "application/json" } }
    );
  }) as typeof fetch;

  const adapter = createBscRpcBundlerAdapter({
    rpcUrl: "https://data-seed-prebsc-1-s1.bnbchain.org:8545",
    fetchImpl: mockFetch,
  });

  const result = await adapter.call({
    to: PQ_PRECOMPILES.ML_DSA_65,
    data: "0x1234",
  });

  assert.equal(capturedUrl, "https://data-seed-prebsc-1-s1.bnbchain.org:8545");
  assert.equal(capturedMethod, "POST");
  assert.equal(capturedBody.method, "eth_call");
  assert.deepEqual(capturedBody.params, [
    { to: PQ_PRECOMPILES.ML_DSA_65, data: "0x1234" },
    "latest",
  ]);
  assert.equal(result, "0x" + "00".repeat(31) + "01");
}

// 2. Verifies JSON-RPC error propagation
{
  const errorFetch = (async () =>
    new Response(
      JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        error: { code: -32000, message: "execution reverted" },
      }),
      { status: 200, headers: { "content-type": "application/json" } }
    )) as typeof fetch;

  const adapter = createBscRpcBundlerAdapter({
    rpcUrl: "https://data-seed-prebsc-1-s1.bnbchain.org:8545",
    fetchImpl: errorFetch,
  });

  await assert.rejects(
    () => adapter.call({ to: PQ_PRECOMPILES.ML_DSA_65, data: "0x1234" }),
    (err: unknown) =>
      err instanceof BscRpcError &&
      err.code === -32000 &&
      err.message === "execution reverted"
  );
}

console.log("bscRpcBundlerAdapter.test.ts: all assertions passed");

