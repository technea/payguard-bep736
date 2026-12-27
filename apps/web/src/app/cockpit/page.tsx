import Link from "next/link";
import { ArrowLeft, Shield } from "lucide-react";
import { PqPreflightCard } from "../../components/cockpit/PqPreflightCard";
import { DeployedContractsCard } from "../../components/cockpit/DeployedContractsCard";
import { GasComparisonCard } from "../../components/cockpit/GasComparisonCard";
import { PrivacyTransportPanel } from "../../components/cockpit/PrivacyTransportPanel";

const STAGES = [
  "1. Client Hybrid Signing",
  "2. Privacy Relay & Paymaster",
  "3. PQ-Aware Bundler Sim",
  "4. On-Chain 0x71 / 0x72",
  "5. Policy Guard & Settle",
];

export default function CockpitPage() {
  return (
    <main className="min-h-screen bg-[#ffffff] px-6 py-10 text-[#0f1b3d]">
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="border-b border-slate-200 pb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-[#3b6fa0]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Overview
          </Link>
          <div className="mt-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#3b6fa0]">
            <Shield className="h-4 w-4" />
            PayGuard Security Intelligence Cockpit
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0f1b3d]">
            BNB Chain BEP-736 Hybrid PQ Gateway
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Live BSC Chapel Testnet verification for ML-DSA-65 (0x71) and SLH-DSA-128s (0x72) ERC-4337 v0.7 UserOperations.
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            {STAGES.map((stage) => (
              <span
                key={stage}
                className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-[#0f1b3d]"
              >
                {stage}
              </span>
            ))}
          </div>
        </header>

        <PqPreflightCard />
        <PrivacyTransportPanel />
        <GasComparisonCard />
        <DeployedContractsCard />
      </div>
    </main>
  );
}
