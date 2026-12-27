"use client";

import { useCallback, useMemo, useState } from "react";
import {
  type CockpitPreflightResult,
  type PrepareUserOpParams,
  createBscRpcBundlerAdapter,
  createPqBundlerClient,
  createPqCockpitController,
} from "@payguard/pq-sdk";

export interface UsePqPreflightOptions {
  rpcUrl?: string;
  highValueThresholdWei?: bigint;
  allowTier1Fallback?: boolean;
}

export interface UsePqPreflightReturn {
  isLoading: boolean;
  result: CockpitPreflightResult | null;
  runCheck: (params: PrepareUserOpParams) => Promise<CockpitPreflightResult>;
  reset: () => void;
}

const DEFAULT_BSC_TESTNET_RPC = "https://data-seed-prebsc-1-s1.bnbchain.org:8545";
const DEFAULT_THRESHOLD_WEI = 500_000_000_000_000_000n;

export function usePqPreflight(
  options: UsePqPreflightOptions = {}
): UsePqPreflightReturn {
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<CockpitPreflightResult | null>(null);

  const controller = useMemo(() => {
    const rpcClient = createBscRpcBundlerAdapter({
      rpcUrl: options.rpcUrl ?? DEFAULT_BSC_TESTNET_RPC,
      timeoutMs: 10_000,
    });
    const bundlerClient = createPqBundlerClient({
      rpcClient,
      highValueThresholdWei: options.highValueThresholdWei ?? DEFAULT_THRESHOLD_WEI,
      allowTier1Fallback: options.allowTier1Fallback ?? true,
    });
    return createPqCockpitController(bundlerClient);
  }, [options.rpcUrl, options.highValueThresholdWei, options.allowTier1Fallback]);

  const runCheck = useCallback(
    async (params: PrepareUserOpParams): Promise<CockpitPreflightResult> => {
      setIsLoading(true);
      try {
        const preflight = await controller.runPreflight(params);
        setResult(preflight);
        return preflight;
      } finally {
        setIsLoading(false);
      }
    },
    [controller]
  );

  const reset = useCallback(() => {
    setResult(null);
  }, []);

  return { isLoading, result, runCheck, reset };
}

