import {
  type PQTier,
  assertExactLength,
  resolveBundlerRoute,
} from "./pqPayloadPacker.ts";
import { bytesToHex, hexToBytes } from "./pqUserOpSignature.ts";

export interface BundlerRpcClient {
  call: (params: { to: string; data: string }) => Promise<string>;
}

export interface PqDryRunResult {
  valid: boolean;
  precompile: string;
  fixedGas: bigint;
  rawReturn: string;
}

/**
 * Validates payload length, checks fixed gas budget, invokes the precompile via `client.call`,
 * and normalizes the 32-byte big-endian non-reverting return (`1` = valid, `0` = invalid).
 */
export async function dryRunPqPayload(
  client: BundlerRpcClient,
  tier: PQTier,
  packedPayload: Uint8Array
): Promise<PqDryRunResult> {
  const route = resolveBundlerRoute(tier);
  assertExactLength(packedPayload, route.expectedBytes, `${tier} packedPayload`);

  const rawReturn = await client.call({
    to: route.precompile,
    data: bytesToHex(packedPayload),
  });

  const retBytes = hexToBytes(rawReturn);
  if (retBytes.byteLength !== 32) {
    return {
      valid: false,
      precompile: route.precompile,
      fixedGas: route.fixedGas,
      rawReturn,
    };
  }

  // 32-byte big-endian uint256 == 1
  let isOne = retBytes[31] === 1;
  for (let i = 0; i < 31; i++) {
    if (retBytes[i] !== 0) {
      isOne = false;
      break;
    }
  }

  return {
    valid: isOne,
    precompile: route.precompile,
    fixedGas: route.fixedGas,
    rawReturn,
  };
}

