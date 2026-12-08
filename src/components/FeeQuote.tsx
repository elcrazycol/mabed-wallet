import { useEffect, useRef, useState } from "react";
import type { FeeEstimate, MabedContext } from "mabed-sdk";

import { NetworkFee } from "./NetworkFee.tsx";
import { useWallet } from "../state/wallet.tsx";

/**
 * Simulates a transaction and returns its gas and fee. Debounced so typing an
 * amount does not hammer the node. The quote follows the live signing context,
 * so a reconnected or unlocked wallet is quoted on the next run.
 */
export function useFeeQuote(
  quote: ((ctx: MabedContext) => Promise<FeeEstimate>) | undefined,
  deps: unknown[],
  enabled = true,
): { estimate?: FeeEstimate; loading: boolean } {
  const { phase, quoteFee } = useWallet();
  const [estimate, setEstimate] = useState<FeeEstimate>();
  const [loading, setLoading] = useState(false);
  const quoteRef = useRef(quote);
  quoteRef.current = quote;

  useEffect(() => {
    const run = quoteRef.current;
    if (
      (phase !== "unlocked" &&
        phase !== "needs_account" &&
        phase !== "recovering") ||
      !enabled ||
      !run
    ) {
      setEstimate(undefined);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const timer = window.setTimeout(() => {
      quoteFee((ctx) => run(ctx))
        .then((next) => {
          if (!cancelled) setEstimate(next);
        })
        .catch(() => {
          if (!cancelled) setEstimate(undefined);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [phase, quoteFee, enabled, ...deps]);

  return { estimate, loading };
}

/** Renders a network-fee row for a simulated transaction. */
export function FeeQuote({
  quote,
  deps,
  enabled = true,
  className,
}: {
  quote: (ctx: MabedContext) => Promise<FeeEstimate>;
  deps: unknown[];
  enabled?: boolean;
  className?: string;
}) {
  const { estimate, loading } = useFeeQuote(quote, deps, enabled);
  return (
    <NetworkFee
      estimate={estimate}
      loading={loading}
      className={className}
    />
  );
}
