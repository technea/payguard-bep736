# PayGuard Routing Report (Nym Track)

**Date**: 27 December 2026  
**Track**: Nym (Network Privacy for Wallets, Apps and Agents) — BNB Chain Privacy Hackathon  
**Network**: BSC Chapel Testnet (`chainId 97`)

---

## 1. Outbound Network-Flow Inventory

| Flow | Destination | Routing | Notes / Clearnet Reason |
|---|---|---|---|
| SDK JSON-RPC `eth_blockNumber` | `https://data-seed-prebsc-1-s1.bnbchain.org:8545` | **Mixnet** (`@nymproject/mix-fetch` / `smolmix`) | Measured end-to-end below (`0x8fdf865`) |
| SDK JSON-RPC `eth_call 0x71` (ML-DSA-65, 5,293B) | `https://data-seed-prebsc-1-s1.bnbchain.org:8545` | **Mixnet** (`@nymproject/mix-fetch` / `smolmix`) | Measured end-to-end below (`0001`) |
| SDK JSON-RPC `eth_call 0x72` (SLH-DSA-128s, 7,920B) | `https://data-seed-prebsc-1-s1.bnbchain.org:8545` | **Mixnet** (`@nymproject/mix-fetch` / `smolmix`) | Measured end-to-end below (`0001`) |
| IP echo verification | `https://checkip.amazonaws.com` | **Mixnet** & **Clearnet** (baseline) | Used only for routing verification |
| Web UI `PqPreflightCard` dry-run | `https://data-seed-prebsc-1-s1.bnbchain.org:8545` | **Clearnet** *(not yet wired to browser mixnet worker)* | Pending browser `mix-tunnel` Web Worker integration |
| CLI `cast send` `EntryPoint.handleOps` | `https://data-seed-prebsc-1-s1.bnbchain.org:8545` | **Clearnet** | Foundry `cast` does not natively route over Nym `smolmix` |
| Explorer links (`testnet.bscscan.com`) | `https://testnet.bscscan.com` | **Clearnet** | Passive outbound user-clicked `<a href>` links only |
| Fonts / Analytics | None | **None** | No external Google Fonts CDN or analytics trackers in `apps/web/src/app/layout.tsx` |
| Bundler / Paymaster | Not yet hosted | **N/A** | Direct `EntryPoint.handleOps` used for Chapel tests |
| Wallet Extension | Not yet integrated | **N/A** | Signing currently runs via `@payguard/pq-sdk` |

---

## 2. Source IP Comparison (Echo Service)

Echo endpoint: `https://checkip.amazonaws.com`  
Date measured: `2026-12-27`

| Mode | Source IP | Nym Gateway / IPR |
|---|---|---|
| **Clearnet** (`fetch`) | `117.134.210.65` | Direct connection |
| **Nym Mixnet** (`@nymproject/mix-fetch` `3.1.2` / `smolmix`) | `207.244.254.173` | Gateway: `7WWGub1zjX5KxYHzqiUHsCd12He5hcwfi97GWXLuwnrZ` (`wss://exit1.nym.works:9001/`) · IPR: `GaMEfsxi9JcToUxgbNKV2mNNdKEmTy4iwY6y4ue5TEXb.BpCT4vuNXHc6N3HfsL4vwW4ckxFXi3s1g5GmTQNcfjtA@41qyp56rWCZ4qyZvzspdUo15z4kLgMN3SJ5br1iBEa1r` (auto-discovered from 621 candidates) |

**Result**: Source IP changed from `117.134.210.65` (clearnet) to `207.244.254.173` (Nym exit IPR).

---

## 3. Clearnet Bypass Guard

Implemented in [packages/pq-sdk/src/privacy/selectiveVisibility.ts](packages/pq-sdk/src/privacy/selectiveVisibility.ts):
- `createNymTransportAdapter({ ..., useMixnet, requireMixnet: true })`
- Throws `ClearnetBypassError` immediately if `requireMixnet: true` is configured with `useMixnet: false`, or if `setupMixTunnel()` fails to initialize — preventing silent fallback to clearnet `fetch`.

---

## 4. Measured Latency (Clearnet vs. Nym Mixnet)

- **Nym `setupMixTunnel()` cold start**: `30,397 ms`
- **IP echo (`checkip.amazonaws.com`) via mixnet**: `24,881 ms`

| Real Flow | Clearnet Latency | Clearnet Result | Nym Mixnet Latency | Nym Mixnet Result |
|---|---:|---|---:|---|
| `eth_blockNumber` | `934 ms` | `0x8fdf77e` | `17,874 ms` | `0x8fdf865` |
| `eth_call 0x71` (ML-DSA-65, 5,293B valid) | `244 ms` | `0x...0001` | `3,829 ms` | `0x...0001` |
| `eth_call 0x72` (SLH-DSA-128s, 7,920B valid) | `378 ms` | `0x...0001` | `8,265 ms` | `0x...0001` |

*(Measurements are single runs from Windows 10 / Node `v22.21.1` against BSC Chapel RPC; repeat runs and p50/p95 stats can be added before final HackQuest submission.)*
