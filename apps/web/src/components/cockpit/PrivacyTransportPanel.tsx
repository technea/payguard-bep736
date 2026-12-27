"use client";

import { useState } from "react";
import { EyeOff, Lock, Network, RefreshCw } from "lucide-react";
import {
  computeDomainBoundDigest,
  deriveStealthMetadata,
  type StealthMetadataCommitment,
} from "@payguard/pq-sdk";

const PQ_ACCOUNT = "0x0493736C47b66d126843Eb9De8a66681819A8898";
const ENTRY_POINT_V07 = "0x0000000071727De22E5E9d8BAf0edAc6f37da032";

export function PrivacyTransportPanel() {
  const [useMixnet, setUseMixnet] = useState(true);
  const [sunsetEnabled, setSunsetEnabled] = useState(false);
  const [recipientLabel, setRecipientLabel] = useState("treasury-ops");
  const [stealth, setStealth] = useState<StealthMetadataCommitment | null>(null);
  const [domainDigest, setDomainDigest] = useState<string | null>(null);
  const [isComputing, setIsComputing] = useState(false);

  const handleComputeCommitments = async () => {
    setIsComputing(true);
    try {
      const saltHex = `0x${Date.now().toString(16)}`;
      const meta = await deriveStealthMetadata(
        { accountAddress: PQ_ACCOUNT, recipientLabel, saltHex },
        useMixnet
      );
      const bound = await computeDomainBoundDigest({
        chainId: 97n,
        accountAddress: PQ_ACCOUNT,
        entryPointAddress: ENTRY_POINT_V07,
        nonce: 1n,
        callDataHex: "0x",
      });
      setStealth(meta);
      setDomainDigest(bound.digestHex);
    } finally {
      setIsComputing(false);
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-[#ffffff] p-6 text-[#0f1b3d]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[#3b6fa0]">
            Selective Visibility Layer
          </p>
          <h2 className="mt-1 text-lg font-semibold text-[#0f1b3d]">
            Public Settlement, Private Books
          </h2>
        </div>
        <EyeOff className="h-5 w-5 text-[#3b6fa0]" />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setUseMixnet((prev) => !prev)}
          className={`flex items-center justify-between rounded-lg border p-3 text-left text-xs transition-colors ${
            useMixnet
              ? "border-[#3b6fa0] bg-[#3b6fa0]/5 text-[#0f1b3d]"
              : "border-slate-200 bg-white text-slate-600"
          }`}
        >
          <span className="flex items-center gap-2 font-medium">
            <Network className="h-4 w-4 text-[#3b6fa0]" />
            Nym Mixnet RPC Relay
          </span>
          <span className="font-mono font-semibold">
            {useMixnet ? "ON" : "DIRECT"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSunsetEnabled((prev) => !prev)}
          className={`flex items-center justify-between rounded-lg border p-3 text-left text-xs transition-colors ${
            sunsetEnabled
              ? "border-[#3b6fa0] bg-[#3b6fa0]/5 text-[#0f1b3d]"
              : "border-slate-200 bg-white text-slate-600"
          }`}
        >
          <span className="flex items-center gap-2 font-medium">
            <Lock className="h-4 w-4 text-[#3b6fa0]" />
            ECDSA Sunset Switch
          </span>
          <span className="font-mono font-semibold">
            {sunsetEnabled ? "PQ-ONLY" : "HYBRID"}
          </span>
        </button>
      </div>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={recipientLabel}
          onChange={(e) => setRecipientLabel(e.target.value)}
          placeholder="Private intent / recipient label"
          className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#0f1b3d] outline-none focus:border-[#3b6fa0]"
        />
        <button
          type="button"
          onClick={handleComputeCommitments}
          disabled={isComputing}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#3b6fa0] bg-white px-4 py-2 text-sm font-medium text-[#3b6fa0] hover:bg-[#3b6fa0]/5 disabled:opacity-60"
        >
          <RefreshCw className="h-4 w-4" />
          Generate Commitments
        </button>
      </div>

      {stealth && domainDigest && (
        <div className="mt-4 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs">
          <div className="truncate">
            <span className="text-slate-500">ephemeralPubKeyHash: </span>
            {stealth.ephemeralPubKeyHash}
          </div>
          <div className="truncate">
            <span className="text-slate-500">encryptedMetadataHash: </span>
            {stealth.encryptedMetadataHash}
          </div>
          <div className="truncate">
            <span className="text-slate-500">domainBoundDigest (97): </span>
            {domainDigest}
          </div>
        </div>
      )}
    </section>
  );
}

