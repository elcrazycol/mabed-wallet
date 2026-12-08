/**
 * Runtime configuration. Everything has a local-devnet default so the wallet
 * starts with `pnpm dev` and no .env file.
 */
const env = import.meta.env;

export const config = {
  rpc: (env.VITE_RPC_URL as string | undefined) ?? "http://127.0.0.1:26657",
  indexer: (env.VITE_INDEXER_URL as string | undefined) ?? "http://127.0.0.1:8088",
  faucet: (env.VITE_FAUCET_URL as string | undefined) ?? "http://127.0.0.1:8090",
  /** WebAuthn RP ID. Defaults to the current host, which works on localhost. */
  rpID: (env.VITE_RP_ID as string | undefined) ?? window.location.hostname,
  /** Public origin used in QR codes and share links. */
  origin:
    (env.VITE_WALLET_ORIGIN as string | undefined) ??
    window.location.origin,
  /** Devnet only: new wallets can top up from the faucet. */
  faucetEnabled: env.VITE_FAUCET_ENABLED !== "false",
  /** Local-only escape hatch when the browser has no platform authenticator. */
  insecureUnlock:
    env.VITE_ALLOW_INSECURE_UNLOCK === "1" || Boolean(env.DEV),
  /** Test-only: skip WebAuthn even when a platform authenticator is reported. */
  forceInsecureUnlock:
    Boolean(env.DEV) && env.VITE_FORCE_INSECURE_UNLOCK === "1",
  chainId: (env.VITE_CHAIN_ID as string | undefined) ?? "mabed-devnet-1",
} as const;

export const STORAGE_KEYS = {
  language: "mabed.wallet.language",
  theme: "mabed.wallet.theme",
  contacts: "mabed.wallet.contacts.v1",
  primaryDenom: "mabed.wallet.primary-denom",
  recoveryDismissed: "mabed.wallet.recovery-dismissed",
  recoveryReady: "mabed.wallet.recovery-ready",
  phraseSeenPrefix: "mabed.wallet.phrase-seen.",
  feeAsset: "mabed.wallet.fee-asset.v1",
  sponsorPaused: "mabed.wallet.sponsor-paused.v1",
} as const;
