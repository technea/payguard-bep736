"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink, FileCode2 } from "lucide-react";

const DEPLOYED_CONTRACTS = [
  {
    name: "PQVerifierLib",
    role: "BEP-736 Precompile Adapter (0x71 / 0x72)",
    address: "0x8d209b6811B0ed2257b47C16ea19C78a05BE5115",
  },
  {
    name: "PayGuardPolicyGuard",
    role: "Spending Caps, 48h Recovery & Sunset Switch",
    address: "0xbB5b2d1BA91b7b5474620eAaf162f6976Fca51b8",
  },
  {
    name: "PayGuardPQAccount",
    role: "ERC-4337 v0.7 Hybrid PQ Smart Account",
    address: "0x0493736C47b66d126843Eb9De8a66681819A8898",
  },
  {
    name: "PayGuardPaymaster",
    role: "Oversized PQ Calldata Gas Sponsor",
    address: "0x2BA2BD0666b20254be3459345EA3aebfB660ac5a",
  },
  {
    name: "PayGuardStealthRegistry",
    role: "Selective Visibility Commitment Registry",
    address: "0x6E64a252b1Ac9D9B20a83D5d438084F0424d6036",
  },
] as const;

const VERIFIED_TX_HASH =
  "0x9483d911cc56be3338a16835d27fa315f07caf7eda4c544ec5696a19e32b26a9";

function shortAddr(addr: string): string {
  return `${addr.slice(0, 10)}...${addr.slice(-8)}`;
}

export function DeployedContractsCard() {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = async (key: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1400);
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-[#ffffff] p-6 text-[#0f1b3d]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[#3b6fa0]">
            BSC Chapel Testnet (Chain ID 97)
          </p>
          <h2 className="mt-1 text-lg font-semibold text-[#0f1b3d]">
            Deployed Contracts & Verification
          </h2>
        </div>
        <FileCode2 className="h-5 w-5 text-[#3b6fa0]" />
      </div>

      <div className="mt-4 space-y-2.5">
        {DEPLOYED_CONTRACTS.map((item) => (
          <div
            key={item.name}
            className="flex flex-col justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/50 p-3 sm:flex-row sm:items-center"
          >
            <div>
              <div className="text-sm font-semibold text-[#0f1b3d]">{item.name}</div>
              <div className="text-xs text-slate-600">{item.role}</div>
            </div>
            <div className="flex items-center gap-2">
              <code className="rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs text-[#0f1b3d]">
                {shortAddr(item.address)}
              </code>
              <button
                type="button"
                onClick={() => handleCopy(item.name, item.address)}
                aria-label={`Copy ${item.name} address`}
                className="rounded border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-[#3b6fa0] hover:text-[#3b6fa0]"
              >
                {copiedKey === item.name ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
              <a
                href={`https://testnet.bscscan.com/address/${item.address}`}
                target="_blank"
                rel="noreferrer"
                className="rounded border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-[#3b6fa0] hover:text-[#3b6fa0]"
                aria-label={`View ${item.name} on BscScan`}
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-xs">
        <span className="text-slate-600">
          Verified Post-Deploy Tx:{" "}
          <code className="font-mono text-[#0f1b3d]">{shortAddr(VERIFIED_TX_HASH)}</code>
        </span>
        <a
          href={`https://testnet.bscscan.com/tx/${VERIFIED_TX_HASH}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 font-medium text-[#3b6fa0] hover:underline"
        >
          View on BscScan Testnet
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </section>
  );
}

