"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import {
  PQ_LAYOUT_BYTES,
  PQ_PRECOMPILES,
  type CockpitPreflightStatus,
} from "@payguard/pq-sdk";
import { usePqPreflight } from "./usePqPreflight";

type DisplayStatus = CockpitPreflightStatus | "idle";

const STATUS_STYLES: Record<
  DisplayStatus,
  { label: string; border: string; text: string; bg: string }
> = {
  idle: {
    label: "idle",
    border: "border-slate-200",
    text: "text-[#0f1b3d]",
    bg: "bg-slate-50",
  },
  ready: {
    label: "ready",
    border: "border-[#3b6fa0]",
    text: "text-[#3b6fa0]",
    bg: "bg-[#3b6fa0]/5",
  },
  fallback_ready: {
    label: "fallback_ready",
    border: "border-amber-400",
    text: "text-amber-800",
    bg: "bg-amber-50",
  },
  blocked: {
    label: "blocked",
    border: "border-red-300",
    text: "text-red-700",
    bg: "bg-red-50",
  },
};

function formatPrecompileLabel(precompile?: string): string {
  if (!precompile) return "Pending";
  if (precompile.toLowerCase() === PQ_PRECOMPILES.ML_DSA_65.toLowerCase()) {
    return "0x71 (ML-DSA-65)";
  }
  if (precompile.toLowerCase() === PQ_PRECOMPILES.SLH_DSA_128S.toLowerCase()) {
    return "0x72 (SLH-DSA-128s)";
  }
  return precompile;
}

function truncateHex(hex: string): string {
  if (hex.length <= 26) return hex;
  return `${hex.slice(0, 14)}...${hex.slice(-10)}`;
}

export function PqPreflightCard() {
  const { isLoading, result, runCheck, reset } = usePqPreflight();
  const [copied, setCopied] = useState(false);

  const status: DisplayStatus = result?.status ?? "idle";
  const badge = STATUS_STYLES[status];

  const handleRunLiveDryRun = async () => {
    await runCheck({
      amountWei: 1000n,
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
  };

  const handleCopySignature = async () => {
    if (!result?.signatureHex) return;
    await navigator.clipboard.writeText(result.signatureHex);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-[#ffffff] p-6 text-[#0f1b3d] shadow-xs">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[#3b6fa0]">
            BEP-736 Preflight
          </p>
          <h2 className="mt-1 text-lg font-semibold text-[#0f1b3d]">
            Post-Quantum Signature Simulation
          </h2>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${badge.border} ${badge.bg} ${badge.text}`}
        >
          {status === "ready" && <ShieldCheck className="h-3.5 w-3.5" />}
          {status === "fallback_ready" && <AlertTriangle className="h-3.5 w-3.5" />}
          {status === "blocked" && <ShieldAlert className="h-3.5 w-3.5" />}
          {badge.label}
        </span>
      </div>

      <p className="mt-3 text-sm text-slate-600">
        {result?.summary ??
          "Run a live BSC Chapel Testnet precompile dry-run to verify ML-DSA-65 (0x71) or SLH-DSA-128s (0x72) routing."}
      </p>

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-3">
          <div className="text-xs text-slate-500">Active Precompile</div>
          <div className="mt-1 font-mono text-sm font-medium text-[#0f1b3d]">
            {formatPrecompileLabel(result?.precompile)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3">
          <div className="text-xs text-slate-500">Fixed Gas Budget</div>
          <div className="mt-1 font-mono text-sm font-medium text-[#0f1b3d]">
            {result?.fixedGas !== undefined
              ? `${result.fixedGas.toLocaleString()} gas`
              : "9,000 / 30,000 gas"}
          </div>
        </div>
      </div>

      {result?.fallbackUsed && result.fallbackReason && (
        <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50/60 p-3 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <span>{result.fallbackReason}</span>
        </div>
      )}

      {result?.status === "blocked" && result.errorMessage && (
        <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50/60 p-3 text-xs text-red-800">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{result.errorMessage}</span>
        </div>
      )}

      {result?.signatureHex && (
        <div className="mt-4 flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
          <div className="min-w-0">
            <span className="mr-2 text-xs font-medium text-slate-500">Signature:</span>
            <code className="font-mono text-xs text-[#0f1b3d]">
              {truncateHex(result.signatureHex)}
            </code>
          </div>
          <button
            type="button"
            onClick={handleCopySignature}
            className="inline-flex shrink-0 items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-[#0f1b3d] hover:border-[#3b6fa0] hover:text-[#3b6fa0]"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      )}

      <div className="mt-5 flex items-center gap-3">
        <button
          type="button"
          onClick={handleRunLiveDryRun}
          disabled={isLoading}
          className="inline-flex items-center gap-2 rounded-lg bg-[#3b6fa0] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#325f8a] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Play className="h-4 w-4" />
          {isLoading ? "Running BSC Chapel Dry-Run..." : "Run Live BSC Chapel Dry-Run"}
        </button>

        {result && (
          <button
            type="button"
            onClick={reset}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-[#0f1b3d] hover:border-slate-300"
          >
            <RotateCcw className="h-4 w-4" />
            Reset
          </button>
        )}
      </div>
    </section>
  );
}

