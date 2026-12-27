# PayGuard Hybrid Post-Quantum Migration Gateway

**Track: Nym (Network Privacy for Wallets, Apps and Agents)**  
**BNB Chain Hooke Hardfork (BEP-736) · ERC-4337 v0.7 · BNB Chain Privacy Hackathon**

PayGuard upgrades EVM smart accounts to post-quantum authentication using BNB Chain's native BEP-736 precompiles:
- **`0x71` — ML-DSA-65 (FIPS 204)**: 9,000 fixed gas · 5,293B exact layout (`pubKey 1,952B || msg 32B || sig 3,309B`) — Tier 1 everyday ops
- **`0x72` — SLH-DSA-SHA2-128s (FIPS 205)**: 30,000 fixed gas · 7,920B exact layout (`pubKey 32B || msg 32B || sig 7,856B`) — Tier 2 high-value transfers, key rotation & cold-guardian recovery

## Verified & Proven Behavior (BSC Chapel Testnet, `chainId 97`)

- **Precompile `0x71` (ML-DSA-65) live**: `eth_call` with a real `@noble/post-quantum` signature returns `0x...01` (`valid: true`); tampered signature returns `0x...00` (`valid: false`). Tested via [mlDsa65Signer.test.ts](packages/pq-sdk/src/signer/mlDsa65Signer.test.ts) and live Chapel `eth_call`.
- **Precompile `0x72` (SLH-DSA-SHA2-128s) live**: `eth_call` with `pubKey (32B) || msg (32B) || sig (7856B)` returns `0x...01` (`valid: true`); tampered signature returns `0x...00` (`valid: false`). (`msg || pubKey || sig` returns `0x...00`.)
- **End-to-end EntryPoint v0.7 `handleOps` (hardened account `0x0493...`)**:
  - Valid ML-DSA-65 UserOp (`nonce 0`): [`0x9483d911cc56be3338a16835d27fa315f07caf7eda4c544ec5696a19e32b26a9`](https://testnet.bscscan.com/tx/0x9483d911cc56be3338a16835d27fa315f07caf7eda4c544ec5696a19e32b26a9) (`status: 1`, `gasUsed: 261,138`, block `150861513`).
  - Tampered ML-DSA-65 UserOp (`nonce 1`): rejected with `FailedOp(0, "AA24 signature error")` (`0x220266b6...`).
  - Wrong public key (rogue key commitment): rejected with `FailedOpWithRevert(0, "AA23 reverted", 0x70e6e649...)` (`RogueKeyCommitmentMismatch`).
  - Direct ECDSA `owner` calling `updatePQCommitment`: rejected with `OnlyEntryPoint()` (`0xbd07c551`).
  - Non-owner calling `queuePQCommitmentUpdate`: rejected with `OnlyOwner()` (`0x5fc483c5`).
  - Prior account (`0xf5d5...`) valid `handleOps`: [`0xf436df8fe0c7fe4e1a6b6f47b5cabde6e00599155cd45520aac8b80cd2dbc45b`](https://testnet.bscscan.com/tx/0xf436df8fe0c7fe4e1a6b6f47b5cabde6e00599155cd45520aac8b80cd2dbc45b) (`status: 1`, `gasUsed: 258,098`); replayed `nonce 0` rejected with `AA25 invalid account nonce`.
- **On-chain PolicyGuard binding**: `PayGuardPQAccount(0x0493...8898).policyGuard()` returns `0xbB5b2d1BA91b7b5474620eAaf162f6976Fca51b8`.
- **Foundry Smart Contract Suite**: `28/28` tests passing (`forge test -vv`) across [PQVerifierLib.t.sol](test/PQVerifierLib.t.sol), [PayGuardBNBChain.t.sol](test/bnb/PayGuardBNBChain.t.sol), [PayGuardIntegration.t.sol](test/PayGuardIntegration.t.sol), and [PayGuardPRDModules.t.sol](test/PayGuardPRDModules.t.sol) (using `vm.etch` precompile mocks locally).
- **TypeScript SDK (`@payguard/pq-sdk`)**: `8/8` test suites passing under `node --experimental-strip-types`.

## Limits (Honest Scope)

- **Testnet only**: Deployed and tested solely on BSC Chapel Testnet (`chainId 97`).
- **No external audit**: Code has not been externally audited and is **not production ready**.
- **Hardfork dependency**: `0x71` and `0x72` require the BNB Chain Hooke hardfork (BEP-736).
- **Hybrid `ecrecover` + PQ dual-auth not implemented**: `PayGuardPQAccount.validateUserOp` currently verifies PQ signatures (`0x71` / `0x72`) only.
- **Zama / FHE**: Out of scope for this submission (future work only).

## Deployed Contracts — BSC Chapel Testnet (`chainId 97`)

| Contract | Address | Verification |
|---|---|---|
| `PQVerifierLib` | `0x8d209b6811B0ed2257b47C16ea19C78a05BE5115` | [BscScan Verified](https://testnet.bscscan.com/address/0x8d209b6811b0ed2257b47c16ea19c78a05be5115#code) |
| `PayGuardPolicyGuard` | `0xbB5b2d1BA91b7b5474620eAaf162f6976Fca51b8` | [BscScan Verified](https://testnet.bscscan.com/address/0xbb5b2d1ba91b7b5474620eaaf162f6976fca51b8#code) |
| `PayGuardPQAccount` | `0x0493736C47b66d126843Eb9De8a66681819A8898` | [BscScan Verified](https://testnet.bscscan.com/address/0x0493736c47b66d126843eb9de8a66681819a8898#code) |
| `PayGuardPaymaster` | `0x2BA2BD0666b20254be3459345EA3aebfB660ac5a` | [BscScan Verified](https://testnet.bscscan.com/address/0x2ba2bd0666b20254be3459345ea3aebfb660ac5a#code) |
| `PayGuardStealthRegistry` | `0x6E64a252b1Ac9D9B20a83D5d438084F0424d6036` | [BscScan Verified](https://testnet.bscscan.com/address/0x6e64a252b1ac9d9b20a83d5d438084f0424d6036#code) |
| Verified EntryPoint v0.7 ML-DSA-65 UserOp Tx | [`0x9483d911cc56be3338a16835d27fa315f07caf7eda4c544ec5696a19e32b26a9`](https://testnet.bscscan.com/tx/0x9483d911cc56be3338a16835d27fa315f07caf7eda4c544ec5696a19e32b26a9) | Confirmed (`status: 1`) |

## Repository Structure

| Path | Description |
|---|---|
| `src/PQVerifierLib.sol` | BEP-736 raw byte `staticcall` precompile adapter (`0x71`: 5,293B / 9,000 gas, `0x72`: 7,920B / 30,000 gas) |
| `src/IPQVerifierLib.sol` | Interface & custom errors (`InvalidPayloadLength`) |
| `src/PayGuardPolicyGuard.sol` | Per-tx & daily spending caps, session key expiry, 48h timelocked guardian recovery, ECDSA Sunset Switch |
| `src/PayGuardPQAccount.sol` | ERC-4337 v0.7 smart account with `keccak256` pubKey commitment, 48h timelocked rotation (`OnlyOwner`), and Tier 1/2 routing |
| `src/PayGuardPaymaster.sol` | ERC-4337 v0.7 Paymaster for sponsoring oversized PQ calldata gas (`verificationGasLimit >= 150,000`) |
| `src/PayGuardStealthRegistry.sol` | Selective Visibility commitment registry |
| `packages/pq-sdk` | TypeScript SDK (`@noble/post-quantum` ML-DSA-65 signer, packers, simulator, gas estimator, domain binder, policy router, Nym adapter) |
| `apps/web` | Next.js App Router web demo (`/`, `/cockpit`) connected to `@payguard/pq-sdk` |
| `ROUTING_REPORT.md` | Nym track network-flow inventory, clearnet vs. mixnet IP comparison, bypass guard, and latency measurements |

## Quick Start

### 1. Smart Contracts (Foundry)

```powershell
forge build --sizes
forge test -vv
```

### 2. `@payguard/pq-sdk` (Node 22+)

```powershell
cd packages/pq-sdk
npm install
npm test
node --experimental-strip-types scripts/preflight-smoke.ts --rpc-url https://data-seed-prebsc-1-s1.bnbchain.org:8545 --tier TIER_1 --threshold-wei 500000000000000000
```

### 3. Web Demo (`apps/web`)

```powershell
cd apps/web
npm install
npx tsc --noEmit
npm run build
npm run dev
```

Open `http://localhost:3000` (landing) or `http://localhost:3000/cockpit` (Security Intelligence Cockpit).
