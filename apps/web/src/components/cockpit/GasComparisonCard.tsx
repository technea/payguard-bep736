"use client";

import { Gauge } from "lucide-react";
import {
  ECDSA_BASELINE_GAS,
  ECDSA_SIGNATURE_BYTES,
  estimatePqUserOpGas,
} from "@payguard/pq-sdk";

export function GasComparisonCard() {
  const tier1 = estimatePqUserOpGas("TIER_1");
  const tier2 = estimatePqUserOpGas("TIER_2");

  const rows = [
    {
      scheme: "ECDSA (secp256k1)",
      payload: `${ECDSA_SIGNATURE_BYTES} B`,
      ratio: "1x",
      calldataGas: "Baseline",
      precompileGas: `${ECDSA_BASELINE_GAS.toLocaleString()} gas`,
      verificationLimit: "—",
    },
    {
      scheme: "ML-DSA-65 (0x71)",
      payload: `${tier1.signatureBytes.toLocaleString()} B`,
      ratio: `~${tier1.ratioVsEcdsa}x`,
      calldataGas: `${tier1.extraCalldataGas.toLocaleString()} gas`,
      precompileGas: `${tier1.precompileGas.toLocaleString()} gas`,
      verificationLimit: `${tier1.verificationGasLimit.toLocaleString()} gas`,
    },
    {
      scheme: "SLH-DSA-128s (0x72)",
      payload: `${tier2.signatureBytes.toLocaleString()} B`,
      ratio: `~${tier2.ratioVsEcdsa}x`,
      calldataGas: `${tier2.extraCalldataGas.toLocaleString()} gas`,
      precompileGas: `${tier2.precompileGas.toLocaleString()} gas`,
      verificationLimit: `${tier2.verificationGasLimit.toLocaleString()} gas`,
    },
  ];

  return (
    <section className="rounded-xl border border-slate-200 bg-[#ffffff] p-6 text-[#0f1b3d]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[#3b6fa0]">
            Bundler Simulation Guardrails
          </p>
          <h2 className="mt-1 text-lg font-semibold text-[#0f1b3d]">
            Payload Size & Gas Overhead Comparison
          </h2>
        </div>
        <Gauge className="h-5 w-5 text-[#3b6fa0]" />
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th className="py-2 pr-4 font-medium">Scheme</th>
              <th className="py-2 pr-4 font-medium">Auth Payload</th>
              <th className="py-2 pr-4 font-medium">Ratio</th>
              <th className="py-2 pr-4 font-medium">Extra Calldata Gas</th>
              <th className="py-2 pr-4 font-medium">Precompile Gas</th>
              <th className="py-2 font-medium">Min Verify Limit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-mono">
            {rows.map((row) => (
              <tr key={row.scheme}>
                <td className="py-2.5 pr-4 font-sans font-medium text-[#0f1b3d]">
                  {row.scheme}
                </td>
                <td className="py-2.5 pr-4">{row.payload}</td>
                <td className="py-2.5 pr-4 text-[#3b6fa0]">{row.ratio}</td>
                <td className="py-2.5 pr-4">{row.calldataGas}</td>
                <td className="py-2.5 pr-4">{row.precompileGas}</td>
                <td className="py-2.5">{row.verificationLimit}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

