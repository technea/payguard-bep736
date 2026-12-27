# `@payguard/pq-sdk`

Zero-dependency TypeScript SDK for PayGuard BEP-736 (`0x71` ML-DSA-65 and `0x72` SLH-DSA-128s) UserOp packing, simulation, and policy routing.

## Run Unit Tests

```powershell
node --experimental-strip-types packages/pq-sdk/src/bundler/pqPayloadPacker.test.ts
node --experimental-strip-types packages/pq-sdk/src/bundler/pqUserOpSignature.test.ts
node --experimental-strip-types packages/pq-sdk/src/bundler/pqPolicyRouter.test.ts
node --experimental-strip-types packages/pq-sdk/src/client/createPqBundlerClient.test.ts
node --experimental-strip-types packages/pq-sdk/src/client/bscRpcBundlerAdapter.test.ts
node --experimental-strip-types packages/pq-sdk/src/client/pqCockpitController.test.ts
```

## Run Preflight Smoke Script

```powershell
node --experimental-strip-types packages/pq-sdk/scripts/preflight-smoke.ts `
  --rpc-url https://data-seed-prebsc-1-s1.bnbchain.org:8545 `
  --tier TIER_1 `
  --threshold-wei 500000000000000000
```

