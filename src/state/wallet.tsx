import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  addressFromBytes,
  addressFromMnemonic,
  addressFromPubkey,
  cancelIntent,
  cancelRecovery as sdkCancelRecovery,
  connectMabedQueries,
  createAccount,
  executeRecovery as sdkExecuteRecovery,
  initiateRecovery as sdkInitiateRecovery,
  pubkeyFromMnemonic,
  refundIntent,
  settleIntent,
  setFeeAsset,
  setFeeGranter,
  signRecoveryApproval as sdkSignRecoveryApproval,
  verifyRecoveryApproval,
  type FeeEstimate,
  type IndexerClient,
  type MabedContext,
  type MabedQueries,
  type NameInfo,
} from "mabed-sdk";

import {
  accountExists,
  addressBytes,
  applyFeeSponsor,
  loadFeeOptions,
  readFeePreference,
  readSponsorPaused,
  requestFeeSponsor,
  writeFeePreference,
  writeSponsorPaused,
  claimName,
  connectWallet,
  createRequest,
  loadAssets,
  loadGuardianPolicy,
  loadIntent,
  loadPendingRecovery,
  loadRecoveryTarget,
  loadTxFee,
  loadName,
  lookupGuardian,
  resolveRecipient,
  makeIndexer,
  newMnemonic,
  payRequest,
  releaseName,
  requestFaucet,
  saveGuardianPolicy,
  sendTransfer,
  type Asset,
  type CreatedRequest,
  type FeeGrantInfo,
  type FeeOption,
  type GuardianPolicyView,
  type GuardianView,
  type RecoveryTarget,
  type TxFeeInfo,
} from "../core/chain.ts";
import { bytesToBase64Url, base64UrlToBytes, randomBytes } from "../core/base64.ts";
import { config, STORAGE_KEYS } from "../core/config.ts";
import { formatBaseUnits, shortAddress, subdenomOf } from "../core/format.ts";
import { loadHistory, type HistoryItem } from "../core/history.ts";
import {
  clearSeenCharges,
  createSubscriptionOnChain,
  effectiveSpent,
  loadSubscriptionCharges,
  loadSubscriptions,
  readSeenCharges,
  revokeSubscriptionOnChain,
  writeSeenCharges,
  type SubscriptionChargeView,
  type SubscriptionView,
} from "../core/subscriptions.ts";
import {
  clearRecoveryDraft,
  loadRecoveryDraft,
  parseRecoveryApprovalInput,
  requestFromDraft,
  saveRecoveryDraft,
  type RecoveryApproval,
  type RecoveryDraft,
  type RecoveryRequest,
} from "../core/recovery.ts";
import {
  clearVault,
  downloadRecoveryFile,
  loadVault,
  makeRecoveryFile,
  openVault,
  readRecoveryFile,
  saveVault,
  sealVault,
  type RecoveryFile,
  type VaultRecord,
} from "../core/vault.ts";
import {
  assertBiometric,
  biometricAvailable,
  registerBiometric,
} from "../core/webauthn.ts";
import { useI18n } from "../i18n/index.tsx";
import { useToast } from "./toast.tsx";

export type WalletPhase =
  | "boot"
  | "empty"
  | "locked"
  | "needs_account"
  | "recovering"
  | "unlocked";

export interface CreateProgress {
  key?: boolean;
  biometric?: boolean;
  faucet?: boolean;
  account?: boolean;
  name?: boolean;
  finishing?: boolean;
}

interface WalletValue {
  phase: WalletPhase;
  vault?: VaultRecord;
  address?: string;
  name?: NameInfo;
  assets: Asset[];
  primary?: Asset;
  /** A sponsor that pays network fees through x/feegrant. */
  feeSponsor?: FeeGrantInfo;
  /** Assets the chain accepts for fees and the wallet can spend. */
  feeOptions: FeeOption[];
  feeDenom: string;
  chooseFeeDenom(denom: string): void;
  sponsorPaused: boolean;
  setSponsorPaused(paused: boolean): void;
  requestSponsor(): Promise<FeeGrantInfo | undefined>;
  quoteFee(
    run: (ctx: MabedContext) => Promise<FeeEstimate>,
  ): Promise<FeeEstimate>;
  history: HistoryItem[];
  historyDegraded: boolean;
  namesByAddress: Record<string, string>;
  guardians?: GuardianPolicyView;
  pendingRecovery?: { executeAfter: number };
  subscriptions: SubscriptionView[];
  subscriptionCharges: Record<string, SubscriptionChargeView[]>;
  subscriptionsError?: string;
  recoveryDraft?: RecoveryDraft;
  biometricOk: boolean;
  recoveryReady: boolean;
  phrasePending: boolean;
  error?: string;
  loading: boolean;
  createWallet(
    onProgress: (progress: CreateProgress) => void,
    options?: { displayName?: string; name?: string },
  ): Promise<void>;
  ensureAccount(): Promise<void>;
  unlock(insecure?: boolean): Promise<void>;
  lock(): void;
  refresh(): Promise<void>;
  claim(name: string): Promise<void>;
  release(): Promise<void>;
  resolveInput(input: string): Promise<NameInfo | undefined>;
  loadTxFee(hash: string): Promise<TxFeeInfo | undefined>;
  send(input: {
    to: string;
    amount: string;
    denom: string;
    memo?: string;
  }): Promise<{ hash: string; height: number }>;
  request(input: {
    amount: string;
    denom: string;
    memo?: string;
    ttlSeconds?: number;
  }): Promise<CreatedRequest>;
  pay(input: {
    intentId: string;
    amount: string;
    denom: string;
  }): Promise<{ hash: string; height: number }>;
  settle(intentId: string): Promise<void>;
  refund(intentId: string): Promise<void>;
  cancel(intentId: string): Promise<void>;
  loadIntent(intentId: string): ReturnType<typeof loadIntent>;
  importRecovery(file: RecoveryFile, passphrase: string): Promise<void>;
  makeRecovery(passphrase: string): Promise<void>;
  reset(): Promise<void>;
  setPrimaryDenom(denom: string): void;
  nameForAddress(address?: string): string | undefined;
  loadGuardians(): Promise<GuardianPolicyView | undefined>;
  lookupGuardian(input: string): Promise<GuardianView>;
  saveGuardians(policy: GuardianPolicyView): Promise<void>;
  readPendingPhrase(): string;
  acknowledgePhrase(): void;
  lookupRecoveryTarget(input: string): Promise<RecoveryTarget | undefined>;
  startRecovery(target: RecoveryTarget): Promise<RecoveryDraft>;
  addRecoveryApproval(code: string): Promise<RecoveryDraft>;
  submitRecovery(): Promise<RecoveryDraft>;
  executeRecoveryNow(): Promise<void>;
  approveRecovery(request: RecoveryRequest): Promise<RecoveryApproval>;
  discardRecovery(): Promise<void>;
  cancelPendingRecovery(): Promise<void>;
  refreshSubscriptions(): Promise<void>;
  createSubscription(input: {
    payee: string;
    amount: string;
    periodSeconds: number;
    durationSeconds: number;
    memo?: string;
    orderId?: string;
  }): Promise<{ mandateId: string }>;
  revokeSubscription(mandateId: string): Promise<void>;
  dismissError(): void;
}

const WalletContext = createContext<WalletValue | undefined>(undefined);
const AUTO_LOCK_MS = 5 * 60 * 1000;

function readStorage(key: string): string | undefined {
  try {
    return window.localStorage.getItem(key) ?? undefined;
  } catch {
    return undefined;
  }
}

function phraseSeenKey(address: string): string {
  return `${STORAGE_KEYS.phraseSeenPrefix}${address}`;
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage failures.
  }
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<WalletPhase>("boot");
  const [vault, setVault] = useState<VaultRecord>();
  const [address, setAddress] = useState<string>();
  const [name, setName] = useState<NameInfo>();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [feeSponsor, setFeeSponsor] = useState<FeeGrantInfo>();
  const [sponsorPaused, setSponsorPausedState] = useState(readSponsorPaused);
  const sponsorPausedRef = useRef(sponsorPaused);
  const [feeOptions, setFeeOptions] = useState<FeeOption[]>([
    {
      denom: "umbd",
      symbol: "MBD",
      name: "Mabed",
      decimals: 6,
      priceUmbd: "1",
    },
  ]);
  const [feeDenom, setFeeDenomState] = useState("umbd");
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [historyDegraded, setHistoryDegraded] = useState(false);
  const [namesByAddress, setNamesByAddress] = useState<Record<string, string>>({});
  const [guardians, setGuardians] = useState<GuardianPolicyView>();
  const [pendingRecovery, setPendingRecovery] = useState<{
    executeAfter: number;
  }>();
  const [subscriptions, setSubscriptions] = useState<SubscriptionView[]>([]);
  const [subscriptionCharges, setSubscriptionCharges] = useState<
    Record<string, SubscriptionChargeView[]>
  >({});
  const [subscriptionsError, setSubscriptionsError] = useState<string>();
  const [recoveryDraft, setRecoveryDraft] = useState<RecoveryDraft>();
  const [biometricOk, setBiometricOk] = useState(false);
  const [recoveryReady, setRecoveryReady] = useState(
    () => readStorage(STORAGE_KEYS.recoveryReady) === "1",
  );
  const [phrasePending, setPhrasePending] = useState(false);
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [primaryDenom, setPrimaryDenomState] = useState(
    () => readStorage(STORAGE_KEYS.primaryDenom) ?? "umbd",
  );

  const toast = useToast();
  const { t, lang } = useI18n();

  const ctxRef = useRef<MabedContext | undefined>(undefined);
  const queriesRef = useRef<MabedQueries | undefined>(undefined);
  const indexerRef = useRef<IndexerClient | undefined>(undefined);
  const mnemonicRef = useRef<string | undefined>(undefined);
  const unsubscribeRef = useRef<(() => void) | undefined | undefined>(undefined);
  const refreshTimerRef = useRef<number | undefined>(undefined);
  const lockTimerRef = useRef<number | undefined>(undefined);
  const namesCacheRef = useRef<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [stored, biometric] = await Promise.all([
        loadVault(),
        biometricAvailable(),
      ]);
      if (cancelled) return;
      setBiometricOk(biometric);
      if (stored) {
        setVault(stored);
        setAddress(stored.address);
        setPhase("locked");
      } else {
        setPhase("empty");
      }
    })().catch((cause) => {
      if (cancelled) return;
      setError(cause instanceof Error ? cause.message : String(cause));
      setPhase("empty");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const clearTimer = useCallback(() => {
    if (lockTimerRef.current) {
      window.clearTimeout(lockTimerRef.current);
      lockTimerRef.current = undefined;
    }
  }, []);

  const applyFeeOptions = useCallback(
    async (queries: MabedQueries, assets: Asset[]) => {
      const options = await loadFeeOptions(queries, assets);
      setFeeOptions(options);
      const stored = readFeePreference();
      const active = stored
        ? options.find((option) => option.denom === stored.denom)
        : undefined;
      const ctx = ctxRef.current;
      if (stored && !active) {
        writeFeePreference(undefined);
        if (ctx) setFeeAsset(ctx);
        setFeeDenomState("umbd");
        return;
      }
      if (active) {
        const asset = {
          denom: active.denom,
          priceUmbd: active.priceUmbd,
          decimals: active.decimals,
        };
        if (ctx) setFeeAsset(ctx, asset);
        setFeeDenomState(active.denom);
      }
    },
    [],
  );

  const chooseFeeDenom = useCallback(
    (denom: string) => {
      const option = feeOptions.find((value) => value.denom === denom);
      if (!option) return;
      const asset = {
        denom: option.denom,
        priceUmbd: option.priceUmbd,
        decimals: option.decimals,
      };
      writeFeePreference(asset);
      setFeeDenomState(option.denom);
      const ctx = ctxRef.current;
      if (ctx) setFeeAsset(ctx, asset);
    },
    [feeOptions],
  );

  const setSponsorPaused = useCallback(
    (paused: boolean) => {
      sponsorPausedRef.current = paused;
      writeSponsorPaused(paused);
      setSponsorPausedState(paused);
      const ctx = ctxRef.current;
      if (ctx) {
        setFeeGranter(ctx, !paused && feeSponsor ? feeSponsor.granter : undefined);
      }
    },
    [feeSponsor],
  );

  const disconnect = useCallback(() => {
    unsubscribeRef.current?.();
    unsubscribeRef.current = undefined;
    indexerRef.current = undefined;
    ctxRef.current?.client.disconnect();
    ctxRef.current = undefined;
    queriesRef.current?.disconnect();
    queriesRef.current = undefined;
    mnemonicRef.current = undefined;
    setFeeSponsor(undefined);
    setFeeDenomState("umbd");
    if (refreshTimerRef.current) {
      window.clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = undefined;
    }
  }, []);

  const lock = useCallback(() => {
    clearTimer();
    disconnect();
    setAssets([]);
    setHistory([]);
    setNamesByAddress({});
    setGuardians(undefined);
    setPendingRecovery(undefined);
    setSubscriptions([]);
    setSubscriptionCharges({});
    setSubscriptionsError(undefined);
    setName(undefined);
    setPhase(vault ? "locked" : "empty");
  }, [clearTimer, disconnect, vault]);

  const cacheNames = useCallback(
    async (queries: MabedQueries, addresses: string[]) => {
      const pending = Array.from(new Set(addresses))
        .filter((value) => Boolean(value) && !namesCacheRef.current[value])
        .slice(0, 24);
      if (pending.length === 0) return;
      const resolved = await Promise.all(
        pending.map(async (value) => {
          const record = await loadName(queries, value).catch(() => undefined);
          return [value, record?.name] as const;
        }),
      );
      const next = { ...namesCacheRef.current };
      for (const [value, label] of resolved) {
        if (label) next[value] = label;
      }
      namesCacheRef.current = next;
      setNamesByAddress(next);
    },
    [],
  );

  const resolveCounterparties = useCallback(
    async (queries: MabedQueries, items: HistoryItem[]) => {
      await cacheNames(
        queries,
        items
          .map((item) => item.counterparty)
          .filter((value): value is string => Boolean(value)),
      );
    },
    [cacheNames],
  );

  const loadSubscriptionsInto = useCallback(
    async (
      queries: MabedQueries,
      currentAddress: string,
      options?: { notify?: boolean },
    ) => {
      try {
        const list = await loadSubscriptions(queries, currentAddress);
        const entries = await Promise.all(
          list.map(async (subscription) => {
            const charges = await loadSubscriptionCharges(
              queries,
              subscription.id,
            ).catch(() => []);
            return [subscription.id, charges] as const;
          }),
        );
        const charges = Object.fromEntries(entries) as Record<
          string,
          SubscriptionChargeView[]
        >;

        const seen = readSeenCharges(currentAddress);
        const fresh: SubscriptionChargeView[] = [];
        if (seen) {
          for (const subscription of list) {
            const lastSeen = seen[subscription.id] ?? 0;
            for (const charge of charges[subscription.id] ?? []) {
              if (charge.height > lastSeen) fresh.push(charge);
            }
          }
        }

        await cacheNames(
          queries,
          list.map((subscription) => subscription.payee),
        );

        if (seen && fresh.length > 0 && options?.notify !== false) {
          if (fresh.length === 1) {
            const charge = fresh[0];
            const subscription = list.find(
              (item) => item.id === charge.mandateId,
            );
            const counterparty = subscription?.payee ?? "";
            const label = namesCacheRef.current[counterparty]
              ? `@${namesCacheRef.current[counterparty]}`
              : shortAddress(counterparty);
            toast.show(
              t("subscriptions.charged", {
                amount: `${formatBaseUnits(charge.amount, charge.decimals, lang)} ${subdenomOf(charge.denom)}`,
                name: label,
              }),
              "info",
            );
          } else {
            toast.show(
              t("subscriptions.chargedMany", { count: fresh.length }),
              "info",
            );
          }
        }

        const nextSeen = { ...(seen ?? {}) };
        for (const subscription of list) {
          const top = charges[subscription.id]?.[0]?.height ?? 0;
          if (top > (nextSeen[subscription.id] ?? 0)) {
            nextSeen[subscription.id] = top;
          } else if (!(subscription.id in nextSeen)) {
            nextSeen[subscription.id] = 0;
          }
        }
        writeSeenCharges(currentAddress, nextSeen);

        setSubscriptions(list);
        setSubscriptionCharges(charges);
        setSubscriptionsError(undefined);
      } catch (cause) {
        setSubscriptionsError(
          cause instanceof Error ? cause.message : "subscriptions unavailable",
        );
      }
    },
    [cacheNames, lang, t, toast],
  );

  const loadData = useCallback(async () => {
    const queries = queriesRef.current;
    const currentAddress = address;
    if (!queries || !currentAddress) return;
    setLoading(true);
    try {
      const [nextAssets, nextName, nextGuardians, nextPending] =
        await Promise.all([
          loadAssets(queries, currentAddress),
          loadName(queries, currentAddress),
          loadGuardianPolicy(queries, currentAddress),
          loadPendingRecovery(queries, currentAddress),
        ]);
      setAssets(nextAssets);
      if (ctxRef.current) {
        setFeeSponsor(
          await applyFeeSponsor(
            ctxRef.current,
            queries,
            currentAddress,
            !sponsorPausedRef.current,
          ),
        );
      }
      await applyFeeOptions(queries, nextAssets);
      setName(nextName);
      setGuardians(nextGuardians);
      setPendingRecovery(
        nextPending
          ? { executeAfter: Number(nextPending.executeAfter) }
          : undefined,
      );
      const indexer = indexerRef.current ?? makeIndexer();
      indexerRef.current = indexer;
      const nextHistory = await loadHistory(indexer, currentAddress);
      setHistory(nextHistory.items);
      setHistoryDegraded(nextHistory.degraded);
      void resolveCounterparties(queries, nextHistory.items);
      await loadSubscriptionsInto(queries, currentAddress);
    } finally {
      setLoading(false);
    }
  }, [address, applyFeeOptions, resolveCounterparties, loadSubscriptionsInto]);

  const requestSponsor = useCallback(async () => {
    const ctx = ctxRef.current;
    const queries = queriesRef.current;
    const current = address;
    if (!ctx || !queries || !current) throw new Error("wallet is locked");
    const result = await requestFeeSponsor(current);
    if (result.tx_hash) {
      const { waitForTx } = await import("mabed-sdk");
      await waitForTx(ctx.client, result.tx_hash);
    }
    const sponsor = await applyFeeSponsor(
      ctx,
      queries,
      current,
      !sponsorPausedRef.current,
    );
    setFeeSponsor(sponsor);
    await loadData();
    return sponsor;
  }, [address, loadData]);

  const scheduleRefresh = useCallback(() => {
    if (refreshTimerRef.current) window.clearTimeout(refreshTimerRef.current);
    refreshTimerRef.current = window.setTimeout(() => {
      void loadData().catch(() => undefined);
    }, 450);
  }, [loadData]);

  const startAutoLock = useCallback(() => {
    clearTimer();
    lockTimerRef.current = window.setTimeout(() => lock(), AUTO_LOCK_MS);
  }, [clearTimer, lock]);

  useEffect(() => {
    if (phase !== "unlocked" && phase !== "recovering") return;
    startAutoLock();
    const reset = () => startAutoLock();
    window.addEventListener("pointerdown", reset);
    window.addEventListener("keydown", reset);
    window.addEventListener("touchstart", reset);
    return () => {
      window.removeEventListener("pointerdown", reset);
      window.removeEventListener("keydown", reset);
      window.removeEventListener("touchstart", reset);
      clearTimer();
    };
  }, [phase, startAutoLock, clearTimer]);

  useEffect(() => {
    if (phase !== "unlocked" || !address) return;
    const indexer = indexerRef.current ?? makeIndexer();
    indexerRef.current = indexer;
    const unsubscribe = indexer.subscribe(
      { address, types: ["payment.*"] },
      () => scheduleRefresh(),
    );
    unsubscribeRef.current = unsubscribe;
    return () => {
      unsubscribe();
      if (unsubscribeRef.current === unsubscribe) {
        unsubscribeRef.current = undefined;
      }
    };
  }, [phase, address, scheduleRefresh]);

  const loadDataWith = useCallback(
    async (queries: MabedQueries, currentAddress: string) => {
      const activeCtx = ctxRef.current;
      if (activeCtx) {
        setFeeSponsor(
          await applyFeeSponsor(
            activeCtx,
            queries,
            currentAddress,
            !sponsorPausedRef.current,
          ),
        );
      }
      const [nextAssets, nextName, nextGuardians, nextPending] =
        await Promise.all([
          loadAssets(queries, currentAddress),
          loadName(queries, currentAddress),
          loadGuardianPolicy(queries, currentAddress),
          loadPendingRecovery(queries, currentAddress),
        ]);
      setAssets(nextAssets);
      await applyFeeOptions(queries, nextAssets);
      setName(nextName);
      setGuardians(nextGuardians);
      setPendingRecovery(
        nextPending
          ? { executeAfter: Number(nextPending.executeAfter) }
          : undefined,
      );
      const indexer = indexerRef.current ?? makeIndexer();
      indexerRef.current = indexer;
      const nextHistory = await loadHistory(indexer, currentAddress);
      setHistory(nextHistory.items);
      setHistoryDegraded(nextHistory.degraded);
      void resolveCounterparties(queries, nextHistory.items);
      await loadSubscriptionsInto(queries, currentAddress);
    },
    [applyFeeOptions, resolveCounterparties, loadSubscriptionsInto],
  );

  const finishUnlock = useCallback(
    async (
      mnemonic: string,
      connection: { ctx: MabedContext; queries: MabedQueries },
      record?: VaultRecord,
    ) => {
      ctxRef.current = connection.ctx;
      queriesRef.current = connection.queries;
      mnemonicRef.current = mnemonic;
      setAddress(connection.ctx.address);
      setFeeSponsor(
        await applyFeeSponsor(
          connection.ctx,
          connection.queries,
          connection.ctx.address,
          !sponsorPausedRef.current,
        ),
      );
      if (record) setVault(record);
      const draft = loadRecoveryDraft();
      if (draft && draft.newAddress === connection.ctx.address) {
        let nextDraft = draft;
        if (!draft.executeAfter) {
          const pending = await loadPendingRecovery(
            connection.queries,
            draft.account,
          );
          if (
            pending &&
            bytesToBase64Url(pending.newPubkey) === draft.newPubkey
          ) {
            nextDraft = {
              ...draft,
              executeAfter: Number(pending.executeAfter),
            };
            saveRecoveryDraft(nextDraft);
          }
        }
        setRecoveryDraft(nextDraft);
        setAssets([]);
        setHistory([]);
        setName(undefined);
        setGuardians(undefined);
        setPendingRecovery(undefined);
        setPhrasePending(false);
        setPhase("recovering");
        return;
      }
      const seen = readStorage(phraseSeenKey(connection.ctx.address));
      if (seen === "0") {
        setPhrasePending(true);
      } else {
        if (seen === undefined) {
          writeStorage(phraseSeenKey(connection.ctx.address), "1");
        }
        setPhrasePending(false);
      }
      const exists = await accountExists(connection.queries, connection.ctx.address);
      if (!exists) {
        setPhase("needs_account");
        setAssets([]);
        setHistory([]);
        return;
      }
      setPhase("unlocked");
      await loadDataWith(connection.queries, connection.ctx.address);
    },
    [loadDataWith],
  );

  const unlock = useCallback(
    async (insecure = false) => {
      const record = vault ?? (await loadVault());
      if (!record) throw new Error("wallet not found");
      setError(undefined);
      if (!insecure) {
        if (!record.credentialId) {
          if (!config.insecureUnlock) {
            throw new Error("passkey is not configured");
          }
        } else {
          await assertBiometric(record.credentialId);
        }
      }
      const mnemonic = await openVault(record);
      const connection = await connectWallet(mnemonic, record.signingAddress);
      if (connection.ctx.address !== (record.signingAddress ?? record.address)) {
        connection.ctx.client.disconnect();
        connection.queries.disconnect();
        throw new Error("vault address mismatch");
      }
      await finishUnlock(mnemonic, connection, record);
    },
    [finishUnlock, vault],
  );

  const ensureAccount = useCallback(async () => {
    const ctx = ctxRef.current;
    const queries = queriesRef.current;
    if (!ctx || !queries) throw new Error("wallet is locked");
    if (await accountExists(queries, ctx.address)) {
      setPhase("unlocked");
      await loadDataWith(queries, ctx.address);
      return;
    }
    if (config.faucetEnabled) {
      try {
        const faucet = await requestFaucet(ctx.address);
        if (faucet.tx_hash) {
          // Wait for the faucet transfer before paying the creation fee.
          const { waitForTx } = await import("mabed-sdk");
          await waitForTx(ctx.client, faucet.tx_hash);
        }
      } catch (cause) {
        const balances = await queries.bank.allBalances(ctx.address);
        if (!balances.some((coin) => coin.denom === "umbd" && coin.amount !== "0")) {
          throw cause;
        }
      }
    }
    setFeeSponsor(
      await applyFeeSponsor(
        ctx,
        queries,
        ctx.address,
        !sponsorPausedRef.current,
      ),
    );
    const response = await createAccount(ctx);
    if (response.code !== 0) {
      throw new Error(response.rawLog || `account creation failed: ${response.code}`);
    }
    setPhase("unlocked");
    await loadDataWith(queries, ctx.address);
  }, [loadDataWith]);

  const createWallet = useCallback(
    async (
      onProgress: (progress: CreateProgress) => void,
      options?: { displayName?: string; name?: string },
    ) => {
      setError(undefined);
      clearRecoveryDraft();
      setRecoveryDraft(undefined);
      onProgress({ key: true });
      const mnemonic = newMnemonic();
      const connection = await connectWallet(mnemonic);

      onProgress({ key: true, biometric: true });
      let credentialId = "";
      if (!config.forceInsecureUnlock && (await biometricAvailable())) {
        credentialId = await registerBiometric(
          options?.displayName?.trim() || "Mabed Wallet",
        );
        setBiometricOk(true);
      } else if (!config.insecureUnlock) {
        connection.ctx.client.disconnect();
        connection.queries.disconnect();
        throw new Error("biometrics unavailable");
      }

      onProgress({ key: true, biometric: true, faucet: true });
      ctxRef.current = connection.ctx;
      queriesRef.current = connection.queries;
      mnemonicRef.current = mnemonic;
      setAddress(connection.ctx.address);

      if (config.faucetEnabled) {
        try {
          const faucet = await requestFaucet(connection.ctx.address);
          if (faucet.tx_hash) {
            const { waitForTx } = await import("mabed-sdk");
            await waitForTx(connection.ctx.client, faucet.tx_hash);
          }
        } catch (cause) {
          const balances = await connection.queries.bank.allBalances(
            connection.ctx.address,
          );
          if (
            !balances.some(
              (coin) => coin.denom === "umbd" && coin.amount !== "0",
            )
          ) {
            throw cause;
          }
        }
      }

      onProgress({ key: true, biometric: true, faucet: true, account: true });
      setFeeSponsor(
        await applyFeeSponsor(
          connection.ctx,
          connection.queries,
          connection.ctx.address,
          !sponsorPausedRef.current,
        ),
      );
      const response = await createAccount(connection.ctx);
      if (response.code !== 0) {
        throw new Error(
          response.rawLog || `account creation failed: ${response.code}`,
        );
      }

      let claimed: NameInfo | undefined;
      if (options?.name) {
        onProgress({
          key: true,
          biometric: true,
          faucet: true,
          account: true,
          name: true,
        });
        const claimResponse = await claimName(connection.ctx, options.name);
        void claimResponse;
        claimed = await loadName(connection.queries, connection.ctx.address);
      }

      onProgress({
        key: true,
        biometric: true,
        faucet: true,
        account: true,
        name: true,
        finishing: true,
      });
      const record = await sealVault(
        mnemonic,
        connection.ctx.address,
        credentialId,
        options?.displayName,
      );
      setVault(record);
      setName(claimed);
      writeStorage(phraseSeenKey(connection.ctx.address), "0");
      setPhrasePending(true);
      setPhase("unlocked");
      await loadDataWith(connection.queries, connection.ctx.address);
    },
    [loadDataWith],
  );

  const refresh = useCallback(async () => {
    await loadData();
  }, [loadData]);

  const claim = useCallback(
    async (value: string) => {
      const ctx = ctxRef.current;
      if (!ctx) throw new Error("wallet is locked");
      await claimName(ctx, value);
      const next = await loadName(queriesRef.current!, ctx.address);
      setName(next);
    },
    [],
  );

  const loadTxFeeFor = useCallback(async (hash: string) => {
    const ctx = ctxRef.current;
    if (!ctx) throw new Error("wallet is locked");
    return loadTxFee(ctx, hash);
  }, []);

  const resolveInput = useCallback(async (input: string) => {
    const queries = queriesRef.current;
    if (!queries) return undefined;
    return resolveRecipient(queries, input);
  }, []);

  const release = useCallback(async () => {
    const ctx = ctxRef.current;
    const current = name;
    if (!ctx || !current) throw new Error("no name to release");
    await releaseName(ctx, current.name);
    setName(undefined);
  }, [name]);

  const send = useCallback(
    async (input: { to: string; amount: string; denom: string; memo?: string }) => {
      const ctx = ctxRef.current;
      if (!ctx) throw new Error("wallet is locked");
      const result = await sendTransfer(ctx, input);
      await loadData();
      return result;
    },
    [loadData],
  );

  const request = useCallback(
    async (input: {
      amount: string;
      denom: string;
      memo?: string;
      ttlSeconds?: number;
    }) => {
      const ctx = ctxRef.current;
      if (!ctx) throw new Error("wallet is locked");
      const result = await createRequest(ctx, input);
      await loadData();
      return result;
    },
    [loadData],
  );

  const pay = useCallback(
    async (input: { intentId: string; amount: string; denom: string }) => {
      const ctx = ctxRef.current;
      if (!ctx) throw new Error("wallet is locked");
      const result = await payRequest(ctx, input.intentId, input.amount, input.denom);
      await loadData();
      return result;
    },
    [loadData],
  );

  const settle = useCallback(
    async (intentId: string) => {
      const ctx = ctxRef.current;
      if (!ctx) throw new Error("wallet is locked");
      const response = await settleIntent(ctx, intentId);
      if (response.code !== 0) {
        throw new Error(response.rawLog || `settle failed: ${response.code}`);
      }
      await loadData();
    },
    [loadData],
  );

  const refund = useCallback(
    async (intentId: string) => {
      const ctx = ctxRef.current;
      if (!ctx) throw new Error("wallet is locked");
      const response = await refundIntent(ctx, intentId);
      if (response.code !== 0) {
        throw new Error(response.rawLog || `refund failed: ${response.code}`);
      }
      await loadData();
    },
    [loadData],
  );

  const cancel = useCallback(
    async (intentId: string) => {
      const ctx = ctxRef.current;
      if (!ctx) throw new Error("wallet is locked");
      const response = await cancelIntent(ctx, intentId);
      if (response.code !== 0) {
        throw new Error(response.rawLog || `cancel failed: ${response.code}`);
      }
      await loadData();
    },
    [loadData],
  );

  const loadIntentForWallet = useCallback(async (intentId: string) => {
    if (!queriesRef.current) throw new Error("wallet is locked");
    return loadIntent(queriesRef.current, intentId);
  }, []);

  const loadGuardians = useCallback(async () => {
    const queries = queriesRef.current;
    const current = address;
    if (!queries || !current) throw new Error("wallet is locked");
    return loadGuardianPolicy(queries, current);
  }, [address]);

  const lookupGuardianForWallet = useCallback(async (input: string) => {
    const queries = queriesRef.current;
    if (!queries) throw new Error("wallet is locked");
    return lookupGuardian(queries, input);
  }, []);

  const saveGuardians = useCallback(
    async (policy: GuardianPolicyView) => {
      const ctx = ctxRef.current;
      if (!ctx) throw new Error("wallet is locked");
      await saveGuardianPolicy(ctx, policy);
      setGuardians(policy);
    },
    [],
  );

  const readPendingPhrase = useCallback(() => {
    if (!phrasePending) throw new Error("phrase is not available");
    const mnemonic = mnemonicRef.current;
    if (!mnemonic) throw new Error("wallet is locked");
    return mnemonic;
  }, [phrasePending]);

  const acknowledgePhrase = useCallback(() => {
    if (address) writeStorage(phraseSeenKey(address), "1");
    setPhrasePending(false);
  }, [address]);

  const lookupRecoveryTarget = useCallback(async (input: string) => {
    const queries = await connectMabedQueries(config.rpc);
    try {
      return await loadRecoveryTarget(queries, input);
    } finally {
      queries.disconnect();
    }
  }, []);

  const startRecovery = useCallback(
    async (target: RecoveryTarget) => {
      if (vault) throw new Error("wallet already exists");
      setError(undefined);
      const mnemonic = newMnemonic();
      const connection = await connectWallet(mnemonic);
      let credentialId = "";
      try {
        if (!config.forceInsecureUnlock && (await biometricAvailable())) {
          credentialId = await registerBiometric("Mabed Wallet");
          setBiometricOk(true);
        } else if (!config.insecureUnlock) {
          throw new Error("biometrics unavailable");
        }
      } catch (cause) {
        connection.ctx.client.disconnect();
        connection.queries.disconnect();
        throw cause;
      }
      const pubkey = await pubkeyFromMnemonic(mnemonic);
      const record = await sealVault(
        mnemonic,
        connection.ctx.address,
        credentialId,
        "Mabed Wallet",
      );
      const draft: RecoveryDraft = {
        v: 1,
        account: target.address,
        accountLabel: target.label,
        newAddress: connection.ctx.address,
        newPubkey: bytesToBase64Url(pubkey),
        recoveryId: bytesToBase64Url(randomBytes(24)),
        threshold: target.threshold,
        timelockSeconds: target.timelockSeconds,
        guardians: target.guardians.map((guardian) => guardian.address),
        approvals: [],
        createdAt: new Date().toISOString(),
      };
      ctxRef.current = connection.ctx;
      queriesRef.current = connection.queries;
      mnemonicRef.current = mnemonic;
      setVault(record);
      setAddress(connection.ctx.address);
      setAssets([]);
      setHistory([]);
      setName(undefined);
      setGuardians(undefined);
      setPendingRecovery(undefined);
      setSubscriptions([]);
      setSubscriptionCharges({});
      setSubscriptionsError(undefined);
      setPhrasePending(false);
      setRecoveryDraft(draft);
      saveRecoveryDraft(draft);
      setPhase("recovering");
      return draft;
    },
    [vault],
  );

  const addRecoveryApproval = useCallback(
    async (code: string) => {
      const draft = recoveryDraft;
      if (!draft) throw new Error("recovery-not-started");
      const approval = parseRecoveryApprovalInput(code);
      if (!approval) throw new Error("recovery-invalid-approval");
      const request = approval.request;
      if (
        request.account !== draft.account ||
        request.newPubkey !== draft.newPubkey ||
        request.recoveryId !== draft.recoveryId
      ) {
        throw new Error("recovery-approval-mismatch");
      }
      const newPubkey = base64UrlToBytes(draft.newPubkey);
      const recoveryId = base64UrlToBytes(draft.recoveryId);
      const guardianPubkey = base64UrlToBytes(approval.guardianPubkey);
      const signature = base64UrlToBytes(approval.signature);
      if (
        !verifyRecoveryApproval(draft.account, newPubkey, recoveryId, {
          guardianPubkey,
          signature,
        })
      ) {
        throw new Error("recovery-bad-signature");
      }
      const guardian = addressFromPubkey(guardianPubkey);
      if (
        approval.guardian !== guardian ||
        !draft.guardians.includes(guardian)
      ) {
        throw new Error("recovery-unknown-guardian");
      }
      if (draft.approvals.some((item) => item.guardian === guardian)) {
        throw new Error("recovery-duplicate-approval");
      }
      const next: RecoveryDraft = {
        ...draft,
        approvals: [
          ...draft.approvals,
          { ...approval, guardian, guardianPubkey: bytesToBase64Url(guardianPubkey) },
        ],
      };
      setRecoveryDraft(next);
      saveRecoveryDraft(next);
      return next;
    },
    [recoveryDraft],
  );

  // The recovering device pays recovery fees from its freshly created key. The
  // key has no protocol account yet, so the first transaction needs funding and
  // account creation before it can be admitted by the ante handler.
  const ensureRecoveryPayer = useCallback(
    async (queries: MabedQueries, ctx: MabedContext, newAddress: string) => {
      if (!(await accountExists(queries, newAddress))) {
        if (!config.faucetEnabled) throw new Error("recovery-needs-funds");
        const faucet = await requestFaucet(newAddress);
        if (faucet.tx_hash) {
          const { waitForTx } = await import("mabed-sdk");
          await waitForTx(ctx.client, faucet.tx_hash);
        }
        setFeeSponsor(
          await applyFeeSponsor(
            ctx,
            queries,
            newAddress,
            !sponsorPausedRef.current,
          ),
        );
        const created = await createAccount(ctx);
        if (created.code !== 0) {
          throw new Error(created.rawLog || `account creation failed: ${created.code}`);
        }
        return;
      }
      const balances = await queries.bank.allBalances(newAddress);
      const enough = balances.some(
        (coin) => coin.denom === "umbd" && BigInt(coin.amount) >= 1000n,
      );
      if (enough) return;
      if (!config.faucetEnabled) throw new Error("recovery-needs-funds");
      const faucet = await requestFaucet(newAddress);
      if (faucet.tx_hash) {
        const { waitForTx } = await import("mabed-sdk");
        await waitForTx(ctx.client, faucet.tx_hash);
      }
    },
    [],
  );

  const waitForPendingRecovery = useCallback(
    async (queries: MabedQueries, account: string) => {
      for (let attempt = 0; attempt < 8; attempt += 1) {
        const pending = await loadPendingRecovery(queries, account);
        if (pending) return pending;
        await new Promise((resolve) => window.setTimeout(resolve, 750));
      }
      return undefined;
    },
    [],
  );

  const submitRecovery = useCallback(async () => {
    const draft = recoveryDraft;
    const ctx = ctxRef.current;
    const queries = queriesRef.current;
    if (!draft || !ctx || !queries) throw new Error("wallet is locked");
    if (draft.approvals.length < draft.threshold) {
      throw new Error("recovery-not-enough-approvals");
    }
    setError(undefined);
    await ensureRecoveryPayer(queries, ctx, draft.newAddress);
    const response = await sdkInitiateRecovery(ctx, {
      account: draft.account,
      newPubkey: base64UrlToBytes(draft.newPubkey),
      recoveryId: base64UrlToBytes(draft.recoveryId),
      approvals: draft.approvals.map((approval) => ({
        guardianPubkey: base64UrlToBytes(approval.guardianPubkey),
        signature: base64UrlToBytes(approval.signature),
      })),
    });
    if (response.code !== 0) {
      throw new Error(response.rawLog || `recovery failed: ${response.code}`);
    }
    const pending = await waitForPendingRecovery(queries, draft.account);
    const next: RecoveryDraft = {
      ...draft,
      executeAfter:
        (pending ? Number(pending.executeAfter) : undefined) ??
        Math.floor(Date.now() / 1000 + (draft.timelockSeconds ?? 3600) + 5),
    };
    setRecoveryDraft(next);
    saveRecoveryDraft(next);
    return next;
  }, [ensureRecoveryPayer, recoveryDraft, waitForPendingRecovery]);

  const executeRecoveryNow = useCallback(async () => {
    const draft = recoveryDraft;
    const ctx = ctxRef.current;
    const queries = queriesRef.current;
    const mnemonic = mnemonicRef.current;
    const record = vault ?? (await loadVault());
    if (!draft || !ctx || !queries || !mnemonic || !record) {
      throw new Error("wallet is locked");
    }
    if (!draft.executeAfter || Date.now() / 1000 < draft.executeAfter) {
      throw new Error("recovery-timelock");
    }
    await ensureRecoveryPayer(queries, ctx, draft.newAddress);
    const response = await sdkExecuteRecovery(ctx, draft.account);
    if (response.code !== 0) {
      throw new Error(response.rawLog || `recovery failed: ${response.code}`);
    }
    // The temporary payer account keeps whatever the faucet supplied. Move the
    // remainder to the recovered account so nothing is stranded on a key the
    // wallet no longer uses.
    try {
      const balances = await queries.bank.allBalances(draft.newAddress);
      const umbd = balances.find((coin) => coin.denom === "umbd");
      const leftover = umbd ? BigInt(umbd.amount) : 0n;
      if (leftover > 2000n) {
        await sendTransfer(ctx, {
          to: draft.account,
          amount: (leftover - 1000n).toString(),
          denom: "umbd",
        });
      }
    } catch {
      // A failed sweep must not block recovery; the key is still rotated.
    }
    const nextRecord: VaultRecord = {
      ...record,
      address: draft.account,
      signingAddress: draft.account,
      updatedAt: new Date().toISOString(),
    };
    await saveVault(nextRecord);
    ctx.client.disconnect();
    queries.disconnect();
    const connection = await connectWallet(mnemonic, draft.account);
    ctxRef.current = connection.ctx;
    queriesRef.current = connection.queries;
    setVault(nextRecord);
    setAddress(draft.account);
    setGuardians(undefined);
    setPendingRecovery(undefined);
    setName(undefined);
    clearRecoveryDraft();
    setRecoveryDraft(undefined);
    setPhase("unlocked");
    await loadDataWith(connection.queries, draft.account);
  }, [ensureRecoveryPayer, loadDataWith, recoveryDraft, vault]);

  const approveRecovery = useCallback(
    async (request: RecoveryRequest) => {
      const mnemonic = mnemonicRef.current;
      const current = address;
      const record = vault;
      if (!mnemonic || !current) throw new Error("wallet is locked");
      if (!request.guardians.includes(current)) {
        throw new Error("recovery-not-a-guardian");
      }
      if (record?.credentialId) {
        await assertBiometric(record.credentialId);
      } else if (!config.insecureUnlock) {
        throw new Error("passkey is not configured");
      }
      const approval = await sdkSignRecoveryApproval(
        mnemonic,
        request.account,
        base64UrlToBytes(request.newPubkey),
        base64UrlToBytes(request.recoveryId),
      );
      return {
        v: 1 as const,
        request,
        guardian: current,
        guardianPubkey: bytesToBase64Url(approval.guardianPubkey),
        signature: bytesToBase64Url(approval.signature),
      };
    },
    [address, vault],
  );

  const cancelPendingRecovery = useCallback(async () => {
    const ctx = ctxRef.current;
    if (!ctx) throw new Error("wallet is locked");
    const response = await sdkCancelRecovery(ctx, ctx.address);
    if (response.code !== 0) {
      throw new Error(response.rawLog || `cancel recovery failed: ${response.code}`);
    }
    setPendingRecovery(undefined);
    await loadData();
  }, [loadData]);

  const refreshSubscriptions = useCallback(async () => {
    const queries = queriesRef.current;
    const current = address;
    if (!queries || !current) return;
    await loadSubscriptionsInto(queries, current);
  }, [address, loadSubscriptionsInto]);

  const createSubscription = useCallback(
    async (input: {
      payee: string;
      amount: string;
      periodSeconds: number;
      durationSeconds: number;
      memo?: string;
      orderId?: string;
    }) => {
      const ctx = ctxRef.current;
      const queries = queriesRef.current;
      if (!ctx || !queries) throw new Error("wallet is locked");
      const raw = input.payee.trim();
      if (!raw) throw new Error("subscriptions-payee-invalid");
      let payee = raw;
      if (raw.startsWith("@")) {
        const record = await resolveRecipient(queries, raw);
        if (!record) throw new Error("subscriptions-payee-not-found");
        payee = addressFromBytes(record.owner);
      } else {
        try {
          addressBytes(raw);
        } catch {
          throw new Error("subscriptions-payee-invalid");
        }
      }
      const result = await createSubscriptionOnChain(ctx, {
        ...input,
        payee,
      });
      if (result.code !== 0) {
        throw new Error(
          result.rawLog || `create subscription failed: ${result.code}`,
        );
      }
      await loadSubscriptionsInto(queries, ctx.address, { notify: false });
      return { mandateId: result.mandateId };
    },
    [loadSubscriptionsInto],
  );

  const revokeSubscription = useCallback(
    async (mandateId: string) => {
      const ctx = ctxRef.current;
      const queries = queriesRef.current;
      if (!ctx || !queries) throw new Error("wallet is locked");
      const result = await revokeSubscriptionOnChain(ctx, mandateId);
      if (result.code !== 0) {
        throw new Error(result.rawLog || `revoke failed: ${result.code}`);
      }
      await loadSubscriptionsInto(queries, ctx.address, { notify: false });
    },
    [loadSubscriptionsInto],
  );

  const discardRecovery = useCallback(async () => {
    clearTimer();
    disconnect();
    clearRecoveryDraft();
    await clearVault();
    setRecoveryDraft(undefined);
    setVault(undefined);
    setAddress(undefined);
    setAssets([]);
    setHistory([]);
    setName(undefined);
    setGuardians(undefined);
    setPendingRecovery(undefined);
    setSubscriptions([]);
    setSubscriptionCharges({});
    setSubscriptionsError(undefined);
    setPhrasePending(false);
    setPhase("empty");
  }, [clearTimer, disconnect]);

  const makeRecovery = useCallback(
    async (passphrase: string) => {
      const mnemonic = mnemonicRef.current;
      const currentAddress = address;
      if (!mnemonic || !currentAddress) throw new Error("wallet is locked");
      const file = await makeRecoveryFile(mnemonic, currentAddress, passphrase);
      downloadRecoveryFile(file);
      setRecoveryReady(true);
      writeStorage(STORAGE_KEYS.recoveryReady, "1");
    },
    [address],
  );

  const importRecovery = useCallback(
    async (file: RecoveryFile, passphrase: string) => {
      setError(undefined);
      clearRecoveryDraft();
      setRecoveryDraft(undefined);
      const mnemonic = await readRecoveryFile(file, passphrase);
      const derived = await addressFromMnemonic(mnemonic);
      const signingAddress = derived === file.address ? undefined : file.address;
      const connection = await connectWallet(mnemonic, signingAddress);
      if (connection.ctx.address !== file.address) {
        connection.ctx.client.disconnect();
        connection.queries.disconnect();
        throw new Error("recovery address mismatch");
      }
      let credentialId = "";
      if (!config.forceInsecureUnlock && (await biometricAvailable())) {
        credentialId = await registerBiometric("Mabed Wallet");
        setBiometricOk(true);
      } else if (!config.insecureUnlock) {
        connection.ctx.client.disconnect();
        connection.queries.disconnect();
        throw new Error("biometrics unavailable");
      }
      const record = await sealVault(
        mnemonic,
        connection.ctx.address,
        credentialId,
        undefined,
        signingAddress,
      );
      setVault(record);
      await finishUnlock(mnemonic, connection, record);
      setRecoveryReady(true);
      writeStorage(STORAGE_KEYS.recoveryReady, "1");
    },
    [finishUnlock],
  );

  const reset = useCallback(async () => {
    clearTimer();
    disconnect();
    if (address) clearSeenCharges(address);
    await clearVault();
    setVault(undefined);
    setAddress(undefined);
    setName(undefined);
    setAssets([]);
    setHistory([]);
    setNamesByAddress({});
    setGuardians(undefined);
    setPendingRecovery(undefined);
    setSubscriptions([]);
    setSubscriptionCharges({});
    setSubscriptionsError(undefined);
    namesCacheRef.current = {};
    clearRecoveryDraft();
    setRecoveryDraft(undefined);
    setPhrasePending(false);
    setPhase("empty");
    setRecoveryReady(false);
    try {
      window.localStorage.removeItem(STORAGE_KEYS.recoveryReady);
    } catch {
      // Ignore storage failures.
    }
  }, [address, clearTimer, disconnect]);

  const setPrimaryDenom = useCallback((denom: string) => {
    setPrimaryDenomState(denom);
    writeStorage(STORAGE_KEYS.primaryDenom, denom);
  }, []);

  const primary = useMemo(
    () =>
      assets.find((asset) => asset.denom === primaryDenom) ??
      assets.find((asset) => asset.denom === "umbd") ??
      assets[0],
    [assets, primaryDenom],
  );

  const nameForAddress = useCallback(
    (value?: string) => (value ? namesByAddress[value] : undefined),
    [namesByAddress],
  );

  const dismissError = useCallback(() => setError(undefined), []);

  const quoteFee = useCallback(
    async (run: (ctx: MabedContext) => Promise<FeeEstimate>) => {
      const ctx = ctxRef.current;
      if (!ctx) throw new Error("wallet is locked");
      return run(ctx);
    },
    [],
  );

  useEffect(() => {
    return () => {
      clearTimer();
      disconnect();
    };
  }, [clearTimer, disconnect]);

  const value = useMemo<WalletValue>(
    () => ({
      phase,
      vault,
      address,
      name,
      assets,
      primary,
      feeSponsor,
      feeOptions,
      feeDenom,
      chooseFeeDenom,
      sponsorPaused,
      setSponsorPaused,
      requestSponsor,
      quoteFee,
      history,
      historyDegraded,
      namesByAddress,
      guardians,
      pendingRecovery,
      subscriptions,
      subscriptionCharges,
      subscriptionsError,
      recoveryDraft,
      biometricOk,
      recoveryReady,
      phrasePending,
      error,
      loading,
      createWallet,
      ensureAccount,
      unlock,
      lock,
      refresh,
      claim,
      release,
      resolveInput,
      loadTxFee: loadTxFeeFor,
      send,
      request,
      pay,
      settle,
      refund,
      cancel,
      loadIntent: loadIntentForWallet,
      importRecovery,
      makeRecovery,
      reset,
      setPrimaryDenom,
      nameForAddress,
      loadGuardians,
      lookupGuardian: lookupGuardianForWallet,
      saveGuardians,
      readPendingPhrase,
      acknowledgePhrase,
      lookupRecoveryTarget,
      startRecovery,
      addRecoveryApproval,
      submitRecovery,
      executeRecoveryNow,
      approveRecovery,
      discardRecovery,
      cancelPendingRecovery,
      refreshSubscriptions,
      createSubscription,
      revokeSubscription,
      dismissError,
    }),
    [
      phase,
      vault,
      address,
      name,
      assets,
      primary,
      feeSponsor,
      feeOptions,
      feeDenom,
      chooseFeeDenom,
      sponsorPaused,
      setSponsorPaused,
      requestSponsor,
      quoteFee,
      history,
      historyDegraded,
      namesByAddress,
      guardians,
      pendingRecovery,
      subscriptions,
      subscriptionCharges,
      subscriptionsError,
      recoveryDraft,
      biometricOk,
      recoveryReady,
      phrasePending,
      error,
      loading,
      createWallet,
      ensureAccount,
      unlock,
      lock,
      refresh,
      claim,
      release,
      resolveInput,
      loadTxFeeFor,
      send,
      request,
      pay,
      settle,
      refund,
      cancel,
      loadIntentForWallet,
      importRecovery,
      makeRecovery,
      reset,
      setPrimaryDenom,
      nameForAddress,
      loadGuardians,
      lookupGuardianForWallet,
      saveGuardians,
      readPendingPhrase,
      acknowledgePhrase,
      lookupRecoveryTarget,
      startRecovery,
      addRecoveryApproval,
      submitRecovery,
      executeRecoveryNow,
      approveRecovery,
      discardRecovery,
      cancelPendingRecovery,
      refreshSubscriptions,
      createSubscription,
      revokeSubscription,
      dismissError,
    ],
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): WalletValue {
  const value = useContext(WalletContext);
  if (!value) throw new Error("useWallet must be used inside WalletProvider");
  return value;
}
