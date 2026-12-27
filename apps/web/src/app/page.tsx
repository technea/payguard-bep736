import Link from "next/link";
import { ArrowRight, KeyRound, Lock, ShieldCheck } from "lucide-react";

const FEATURES = [
  {
    icon: ShieldCheck,
    title: "Dual-Auth BEP-736 Precompiles",
    description:
      "Routes everyday ops through ML-DSA-65 (0x71, 9,000 gas) and high-value or recovery ops through SLH-DSA-128s (0x72, 30,000 gas).",
  },
  {
    icon: KeyRound,
    title: "ERC-4337 Policy Guard",
    description:
      "Enforces per-tx & daily spending caps, session key expiry, 48-hour timelocked guardian recovery, and an ECDSA Sunset Switch.",
  },
  {
    icon: Lock,
    title: "Selective Visibility",
    description:
      "Public settlement on BSC Chapel Testnet with private stealth commitments and Nym mixnet JSON-RPC routing.",
  },
];

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#ffffff] px-6 py-16 text-[#0f1b3d]">
      <div className="mx-auto max-w-4xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#3b6fa0]">
          BNB Chain Hooke Hardfork (BEP-736)
        </p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight text-[#0f1b3d]">
          PayGuard Hybrid Post-Quantum Migration Gateway
        </h1>
        <p className="mt-4 max-w-2xl text-base text-slate-600">
          Upgrade EVM smart accounts to quantum-resistant ML-DSA-65 and SLH-DSA-128s
          verification without migrating liquidity or changing your wallet address.
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/cockpit"
            className="inline-flex items-center gap-2 rounded-lg bg-[#3b6fa0] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#325f8a]"
          >
            Launch Security Cockpit
            <ArrowRight className="h-4 w-4" />
          </Link>
          <a
            href="https://testnet.bscscan.com/tx/0xe4a2a16389d1cae18e5cb19c6a5b61c24ad4e5b5be415b4eb5d3b29c1b7a88e1"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-[#0f1b3d] hover:border-[#3b6fa0] hover:text-[#3b6fa0]"
          >
            Verified Chapel Tx
          </a>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="rounded-xl border border-slate-200 bg-white p-5"
            >
              <Icon className="h-5 w-5 text-[#3b6fa0]" />
              <h2 className="mt-3 text-sm font-semibold text-[#0f1b3d]">{title}</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                {description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}

