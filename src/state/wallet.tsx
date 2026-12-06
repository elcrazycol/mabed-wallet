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
  cancelIntent,
  createAccount,
  refundIntent,
  settleIntent,
  type IndexerClient,
  type MabedContext,
  type MabedQueries,
  type NameInfo,
} from "@mabed/sdk";

import {
  accountExists,
  claimName,
  connectWallet,
  createRequest,
  loadAssets,
  loadGuardianPolicy,
  loadIntent,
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
  type GuardianPolicyView,
  type GuardianView,
} from "../core/chain.ts";
import { config, STORAGE_KEYS } from "../core/config.ts";
import { loadHistory, type HistoryItem } from "../core/history.ts";
import {
  clearVault,
  downloadRecoveryFile,
  loadVault,
  makeRecoveryFile,
  openVault,
  readRecoveryFile,
  sealVault,
  type RecoveryFile,
  type VaultRecord,
} from "../core/vault.ts";
import {
  assertBiometric,
  biometricAvailable,
  registerBiometric,
} from "../core/webauthn.ts";

export type WalletPhase =
  | "boot"
  | "empty"
  | "locked"
  | "needs_account"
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
  history: HistoryItem[];
  historyDegraded: boolean;
  namesByAddress: Record<string, string>;
  guardians?: GuardianPolicyView;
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
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [historyDegraded, setHistoryDegraded] = useState(false);
  const [namesByAddress, setNamesByAddress] = useState<Record<string, string>>({});
  const [guardians, setGuardians] = useState<GuardianPolicyView>();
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

  const disconnect = useCallback(() => {
    unsubscribeRef.current?.();
    unsubscribeRef.current = undefined;
    indexerRef.current = undefined;
    ctxRef.current?.client.disconnect();
    ctxRef.current = undefined;
    queriesRef.current?.disconnect();
    queriesRef.current = undefined;
    mnemonicRef.current = undefined;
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
    setName(undefined);
    setPhase(vault ? "locked" : "empty");
  }, [clearTimer, disconnect, vault]);

  const resolveCounterparties = useCallback(
    async (queries: MabedQueries, items: HistoryItem[]) => {
      const pending = Array.from(
        new Set(
          items
            .map((item) => item.counterparty)
            .filter((value): value is string => Boolean(value)),
        ),
      )
        .filter((value) => !namesCacheRef.current[value])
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

  const loadData = useCallback(async () => {
    const queries = queriesRef.current;
    const currentAddress = address;
    if (!queries || !currentAddress) return;
    setLoading(true);
    try {
      const [nextAssets, nextName, nextGuardians] = await Promise.all([
        loadAssets(queries, currentAddress),
        loadName(queries, currentAddress),
        loadGuardianPolicy(queries, currentAddress),
      ]);
      setAssets(nextAssets);
      setName(nextName);
      setGuardians(nextGuardians);
      const indexer = indexerRef.current ?? makeIndexer();
      indexerRef.current = indexer;
      const nextHistory = await loadHistory(indexer, currentAddress);
      setHistory(nextHistory.items);
      setHistoryDegraded(nextHistory.degraded);
      void resolveCounterparties(queries, nextHistory.items);
    } finally {
      setLoading(false);
    }
  }, [address, resolveCounterparties]);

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
    if (phase !== "unlocked") return;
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
      const [nextAssets, nextName, nextGuardians] = await Promise.all([
        loadAssets(queries, currentAddress),
        loadName(queries, currentAddress),
        loadGuardianPolicy(queries, currentAddress),
      ]);
      setAssets(nextAssets);
      setName(nextName);
      setGuardians(nextGuardians);
      const indexer = indexerRef.current ?? makeIndexer();
      indexerRef.current = indexer;
      const nextHistory = await loadHistory(indexer, currentAddress);
      setHistory(nextHistory.items);
      setHistoryDegraded(nextHistory.degraded);
      void resolveCounterparties(queries, nextHistory.items);
    },
    [resolveCounterparties],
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
      if (record) setVault(record);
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
      const connection = await connectWallet(mnemonic);
      if (connection.ctx.address !== record.address) {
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
          const { waitForTx } = await import("@mabed/sdk");
          await waitForTx(ctx.client, faucet.tx_hash);
        }
      } catch (cause) {
        const balances = await queries.bank.allBalances(ctx.address);
        if (!balances.some((coin) => coin.denom === "umbd" && coin.amount !== "0")) {
          throw cause;
        }
      }
    }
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
      onProgress({ key: true });
      const mnemonic = newMnemonic();
      const connection = await connectWallet(mnemonic);

      onProgress({ key: true, biometric: true });
      let credentialId = "";
      if (await biometricAvailable()) {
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
            const { waitForTx } = await import("@mabed/sdk");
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
      const mnemonic = await readRecoveryFile(file, passphrase);
      const connection = await connectWallet(mnemonic);
      if (connection.ctx.address !== file.address) {
        connection.ctx.client.disconnect();
        connection.queries.disconnect();
        throw new Error("recovery address mismatch");
      }
      let credentialId = "";
      if (await biometricAvailable()) {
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
    await clearVault();
    setVault(undefined);
    setAddress(undefined);
    setName(undefined);
    setAssets([]);
    setHistory([]);
    setNamesByAddress({});
    setGuardians(undefined);
    namesCacheRef.current = {};
    setPhrasePending(false);
    setPhase("empty");
    setRecoveryReady(false);
    try {
      window.localStorage.removeItem(STORAGE_KEYS.recoveryReady);
    } catch {
      // Ignore storage failures.
    }
  }, [clearTimer, disconnect]);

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
      history,
      historyDegraded,
      namesByAddress,
      guardians,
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
      dismissError,
    }),
    [
      phase,
      vault,
      address,
      name,
      assets,
      primary,
      history,
      historyDegraded,
      namesByAddress,
      guardians,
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
