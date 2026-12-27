import { bytesToHex } from "./pqUserOpSignature.ts";

export interface DomainBindingInput {
  chainId: bigint;
  accountAddress: string;
  entryPointAddress: string;
  nonce: bigint;
  callDataHex: string;
}

/**
 * Produces a deterministic canonical domain-binding payload string that binds
 * chainId (e.g. 97 BSC Chapel / 56 Mainnet), PayGuardPQAccount, EntryPoint v0.7,
 * nonce, and callData to prevent cross-chain replay attacks.
 */
export function buildDomainBindingPayload(input: DomainBindingInput): string {
  return [
    "PAYGUARD_BEP736_V1",
    input.chainId.toString(10),
    input.accountAddress.toLowerCase(),
    input.entryPointAddress.toLowerCase(),
    input.nonce.toString(10),
    input.callDataHex.toLowerCase(),
  ].join("|");
}

/**
 * Computes a 32-byte SHA-256 domain-bound UserOperation digest using Web Crypto (`crypto.subtle`).
 */
export async function computeDomainBoundDigest(
  input: DomainBindingInput
): Promise<{ digestBytes: Uint8Array; digestHex: string; canonicalPayload: string }> {
  const canonicalPayload = buildDomainBindingPayload(input);
  const encoded = new TextEncoder().encode(canonicalPayload);
  const hashBuffer = await globalThis.crypto.subtle.digest("SHA-256", encoded);
  const digestBytes = new Uint8Array(hashBuffer);
  return {
    digestBytes,
    digestHex: bytesToHex(digestBytes),
    canonicalPayload,
  };
}

