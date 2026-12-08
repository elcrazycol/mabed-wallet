import { Bip39 } from "@cosmjs/crypto";
import { AuthInfo, TxRaw } from "cosmjs-types/cosmos/tx/v1beta1/tx";
import {
  addressFromBytes,
  addressFromMnemonic,
  addressFromPubkey,
  addressToBytes,
  claimName as sdkClaimName,
  connectIndexer,
  connectMabed,
  connectMabedQueries,
  createIntent,
  defaultFee,
  estimateSetGuardians,
  loadFeeGrants,
  loadFeeParams,
  loadMinGasPrice,
  nameOf,
  payIntent,
  releaseName as sdkReleaseName,
  resolveName,
  setFeeAsset,
  setFeeGranter,
  setGasPrice,
  setGuardians as sdkSetGuardians,
  transfer,
  usableFeeGrant,
  type FeeAsset,
  type FeeEstimate,
  type FeeGrantInfo,
  type IndexerClient,
  type MabedContext,
  type MabedQueries,
  type NameInfo,
} from "mabed-sdk";

export type { FeeGrantInfo } from "mabed-sdk";

import { randomBytes } from "./base64.ts";
import { config, STORAGE_KEYS } from "./config.ts";
import { formatBaseUnits, subdenomOf, type Lang } from "./format.ts";
import { readRecoveryFile, type RecoveryFile } from "./vault.ts";

export interface Asset {
  denom: string;
  symbol: string;
  name: string;
  decimals: number;
  amount: string;
}

export interface TxFeeInfo {
  amount: { denom: string; amount: string }[];
  gasLimit: string;
  gasUsed: number;
  /** Present when a fee grant paid the transaction. */
  granter?: string;
}

/** Decodes the fee and gas of an already indexed transaction. */
export async function loadTxFee(
  ctx: MabedContext,
  hash: string,
): Promise<TxFeeInfo | undefined> {
  const tx = await ctx.client.getTx(hash);
  if (!tx) return undefined;
  const raw = TxRaw.decode(tx.tx);
  const auth = AuthInfo.decode(raw.authInfoBytes);
  const fee = auth.fee;
  return {
    amount: (fee?.amount ?? []).map((coin) => ({
      denom: coin.denom,
      amount: String(coin.amount),
    })),
    gasLimit: String(fee?.gasLimit ?? tx.gasWanted),
    gasUsed: Number(tx.gasUsed),
    granter: fee?.granter || undefined,
  };
}

export interface WalletConnection {
  ctx: MabedContext;
  queries: MabedQueries;
}

/** A fee asset the wallet can use, with display metadata and its umbd price. */
export interface FeeOption {
  denom: string;
  symbol: string;
  name: string;
  decimals: number;
  priceUmbd?: string;
}

/** Reads the fee asset the user picked, if any. */
export function readFeePreference(): FeeAsset | undefined {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.feeAsset);
    if (!raw) return undefined;
    const value = JSON.parse(raw) as Partial<FeeAsset>;
    if (!value.denom) return undefined;
    return {
      denom: value.denom,
      priceUmbd: value.priceUmbd,
      decimals: value.decimals,
    };
  } catch {
    return undefined;
  }
}

/** Persists the fee asset preference, or clears it when set to umbd. */
export function writeFeePreference(asset: FeeAsset | undefined): void {
  try {
    if (!asset || asset.denom === "umbd") {
      window.localStorage.removeItem(STORAGE_KEYS.feeAsset);
      return;
    }
    window.localStorage.setItem(STORAGE_KEYS.feeAsset, JSON.stringify(asset));
  } catch {
    // Ignore storage failures; the selection still applies to this session.
  }
}

/** Lists assets the chain accepts for fees and the wallet can actually spend. */
export async function loadFeeOptions(
  queries: MabedQueries,
  assets: Asset[],
): Promise<FeeOption[]> {
  let tokens: { denom: string; priceUmbd: string }[] = [];
  try {
    const params = await loadFeeParams(queries);
    tokens = params.feeTokens;
  } catch {
    tokens = [];
  }
  const options: FeeOption[] = [
    {
      denom: "umbd",
      symbol: "MBD",
      name: "Mabed",
      decimals: 6,
      priceUmbd: "1",
    },
  ];
  for (const token of tokens) {
    const asset = assets.find((value) => value.denom === token.denom);
    if (!asset) continue;
    options.push({
      denom: asset.denom,
      symbol: asset.symbol,
      name: asset.name,
      decimals: asset.decimals,
      priceUmbd: token.priceUmbd,
    });
  }
  return options;
}

export function newMnemonic(): string {
  return Bip39.encode(randomBytes(32)).toString();
}

export async function connectWallet(
  mnemonic: string,
  signingAddress?: string,
): Promise<WalletConnection> {
  const [ctx, queries] = await Promise.all([
    connectMabed({
      rpc: config.rpc,
      mnemonic,
      signingAddress,
      autoFee: true,
      feeAsset: readFeePreference(),
    }),
    connectMabedQueries(config.rpc),
  ]);
  // The fee must satisfy the node's current minimum gas price. A zero price is
  // treated as unset so the wallet still shows a real fee on dev networks.
  try {
    const price = await loadMinGasPrice(queries);
    if (price && Number(price) > 0) setGasPrice(ctx, price);
  } catch {
    // Keep the SDK default when the node does not expose its config.
  }
  return { ctx, queries };
}

/** Returns a grant that can cover the default network fee. */
export async function loadFeeSponsor(
  queries: MabedQueries,
  address: string,
): Promise<FeeGrantInfo | undefined> {
  try {
    const grants = await loadFeeGrants(queries, address);
    const fee = defaultFee();
    return usableFeeGrant(grants, fee.amount[0].amount, fee.amount[0].denom);
  } catch {
    return undefined;
  }
}

/** Whether the user chose to pay fees from their own balance. */
export function readSponsorPaused(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEYS.sponsorPaused) === "1";
  } catch {
    return false;
  }
}

export function writeSponsorPaused(paused: boolean): void {
  try {
    if (paused) window.localStorage.setItem(STORAGE_KEYS.sponsorPaused, "1");
    else window.localStorage.removeItem(STORAGE_KEYS.sponsorPaused);
  } catch {
    // Ignore storage failures; the choice still applies to this session.
  }
}

/**
 * Applies the best usable fee grant to a signing context. Returns the grant
 * even when the user paused sponsorship, so the UI can offer to re-enable it.
 */
export async function applyFeeSponsor(
  ctx: MabedContext,
  queries: MabedQueries,
  address: string,
  active = true,
): Promise<FeeGrantInfo | undefined> {
  const sponsor = await loadFeeSponsor(queries, address);
  setFeeGranter(ctx, active ? sponsor?.granter : undefined);
  return sponsor;
}

/** Requests a fee allowance from the dev faucet without sending funds. */
export async function requestFeeSponsor(
  address: string,
): Promise<{ tx_hash?: string; exists?: boolean }> {
  const response = await fetch(`${config.faucet}/sponsor`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ address }),
  });
  const body = (await response.json().catch(() => ({}))) as {
    error?: string;
    tx_hash?: string;
    exists?: boolean;
    retry_after_seconds?: number;
  };
  if (!response.ok) {
    if (body.error === "address cooldown" || body.error === "ip cooldown") {
      throw new Error(
        `faucet cooldown: try again in ${body.retry_after_seconds ?? 60}s`,
      );
    }
    throw new Error(body.error ?? `sponsor HTTP ${response.status}`);
  }
  return { tx_hash: body.tx_hash, exists: body.exists };
}

export async function accountExists(
  queries: MabedQueries,
  address: string,
): Promise<boolean> {
  try {
    const response = await queries.accounts.Account({
      address: addressToBytes(address),
    });
    return Boolean(response.account);
  } catch {
    return false;
  }
}

export async function loadAssets(
  queries: MabedQueries,
  address: string,
): Promise<Asset[]> {
  const coins = await queries.bank.allBalances(address);
  const out: Asset[] = [];
  for (const coin of coins) {
    const asset = await describeAsset(queries, coin.denom, coin.amount);
    out.push(asset);
  }
  out.sort((a, b) => {
    if (a.denom === "umbd") return -1;
    if (b.denom === "umbd") return 1;
    return a.symbol.localeCompare(b.symbol);
  });
  return out;
}

const metadataCache = new Map<string, Omit<Asset, "amount">>();

async function describeAsset(
  queries: MabedQueries,
  denom: string,
  amount: string,
): Promise<Asset> {
  if (denom === "umbd") {
    return {
      denom,
      symbol: "MBD",
      name: "Mabed",
      decimals: 6,
      amount,
    };
  }
  const cached = metadataCache.get(denom);
  if (cached) return { ...cached, amount };
  try {
    const meta = await queries.bank.denomMetadata(denom);
    const displayUnit =
      meta.denomUnits.find((unit) => unit.denom === meta.display) ??
      meta.denomUnits[meta.denomUnits.length - 1];
    const described = {
      denom,
      symbol: meta.symbol || displayUnit?.denom || subdenomOf(denom),
      name: meta.name || meta.display || subdenomOf(denom),
      decimals: displayUnit?.exponent ?? 6,
    };
    metadataCache.set(denom, described);
    return { ...described, amount };
  } catch {
    const fallback = {
      denom,
      symbol: subdenomOf(denom),
      name: subdenomOf(denom),
      decimals: 6,
    };
    metadataCache.set(denom, fallback);
    return { ...fallback, amount };
  }
}

export interface GuardianView {
  address: string;
  pubkey: Uint8Array;
}

export interface GuardianPolicyView {
  guardians: GuardianView[];
  threshold: number;
  timelockSeconds: number;
}

export async function loadGuardianPolicy(
  queries: MabedQueries,
  address: string,
): Promise<GuardianPolicyView | undefined> {
  try {
    const response = await queries.accounts.Account({
      address: addressToBytes(address),
    });
    const policy = response.account?.guardians;
    if (!policy) return undefined;
    return {
      guardians: policy.keys.map((pubkey) => ({
        pubkey,
        address: addressFromPubkey(pubkey),
      })),
      threshold: policy.threshold,
      timelockSeconds: policy.timelockSeconds,
    };
  } catch {
    return undefined;
  }
}

/** Resolves a guardian by @name or address and reads their active key. */
export async function lookupGuardian(
  queries: MabedQueries,
  input: string,
): Promise<GuardianView> {
  const value = input.trim();
  if (!value) throw new Error("guardian is empty");
  let address = value;
  if (value.startsWith("@")) {
    const record = await resolveName(queries, value.slice(1));
    if (!record) throw new Error("guardian name not found");
    address = addressFromBytes(record.owner);
  }
  addressToBytes(address);
  const response = await queries.accounts.Account({
    address: addressToBytes(address),
  });
  const active = response.account?.keys.find((key) => key.role === 1);
  if (!active) throw new Error("guardian account not found");
  return { address, pubkey: active.pubkey };
}

export function estimateGuardianPolicy(
  ctx: MabedContext,
  policy: GuardianPolicyView,
): Promise<FeeEstimate> {
  return estimateSetGuardians(ctx, {
    keys: policy.guardians.map((guardian) => guardian.pubkey),
    threshold: policy.threshold,
    timelockSeconds: policy.timelockSeconds,
  });
}

export async function saveGuardianPolicy(
  ctx: MabedContext,
  policy: GuardianPolicyView,
): Promise<void> {
  const response = await sdkSetGuardians(ctx, {
    keys: policy.guardians.map((guardian) => guardian.pubkey),
    threshold: policy.threshold,
    timelockSeconds: policy.timelockSeconds,
  });
  if (response.code !== 0) {
    throw new Error(
      response.rawLog || `guardians failed with code ${response.code}`,
    );
  }
}

export interface RecoveryTarget {
  address: string;
  label?: string;
  guardians: GuardianView[];
  threshold: number;
  timelockSeconds: number;
}

/** Resolves an address or @name and reads its on-chain recovery policy. */
export async function loadRecoveryTarget(
  queries: MabedQueries,
  input: string,
): Promise<RecoveryTarget | undefined> {
  const value = input.trim();
  if (!value) return undefined;
  let address = value;
  let label: string | undefined;
  if (value.startsWith("@")) {
    const record = await resolveName(queries, value.slice(1));
    if (!record) return undefined;
    address = addressFromBytes(record.owner);
    label = `@${record.name}`;
  }
  try {
    addressToBytes(address);
  } catch {
    return undefined;
  }
  const response = await queries.accounts.Account({
    address: addressToBytes(address),
  });
  const account = response.account;
  if (!account || account.status !== 1) return undefined;
  const policy = account.guardians;
  if (!policy || policy.keys.length === 0 || policy.threshold === 0) {
    return undefined;
  }
  return {
    address,
    label,
    guardians: policy.keys.map((pubkey) => ({
      pubkey,
      address: addressFromPubkey(pubkey),
    })),
    threshold: policy.threshold,
    timelockSeconds: policy.timelockSeconds,
  };
}

export async function loadPendingRecovery(
  queries: MabedQueries,
  address: string,
) {
  try {
    const response = await queries.accounts.PendingRecovery({
      address: addressToBytes(address),
    });
    return response.request;
  } catch {
    return undefined;
  }
}

export interface RecoveryCheck {
  address: string;
  matches: boolean;
}

/** Decrypts a recovery file and proves which address its phrase controls. */
export async function checkRecoveryFile(
  file: RecoveryFile,
  passphrase: string,
): Promise<RecoveryCheck> {
  const mnemonic = await readRecoveryFile(file, passphrase);
  const address = await addressFromMnemonic(mnemonic);
  return { address, matches: address === file.address };
}

export async function loadName(
  queries: MabedQueries,
  address: string,
): Promise<NameInfo | undefined> {
  return nameOf(queries, address);
}

export async function resolveRecipient(
  queries: MabedQueries,
  input: string,
): Promise<NameInfo | undefined> {
  const clean = input.trim();
  if (!clean.startsWith("@")) return undefined;
  return resolveName(queries, clean.slice(1));
}

export async function claimName(
  ctx: MabedContext,
  name: string,
): Promise<void> {
  const response = await sdkClaimName(ctx, name);
  if (response.code !== 0) {
    throw new Error(response.rawLog || `claim failed with code ${response.code}`);
  }
}

export async function releaseName(
  ctx: MabedContext,
  name: string,
): Promise<void> {
  const response = await sdkReleaseName(ctx, name);
  if (response.code !== 0) {
    throw new Error(response.rawLog || `release failed with code ${response.code}`);
  }
}

export async function sendTransfer(
  ctx: MabedContext,
  input: {
    to: string;
    amount: string;
    denom: string;
    memo?: string;
  },
): Promise<{ hash: string; height: number }> {
  const response = await transfer(ctx, {
    to: input.to,
    amount: input.amount,
    denom: input.denom,
    memo: input.memo,
    orderId: newOrderId("send"),
  });
  if (response.code !== 0) {
    throw new Error(response.rawLog || `transfer failed with code ${response.code}`);
  }
  return { hash: response.transactionHash, height: response.height };
}

export interface CreatedRequest {
  intentId: string;
  hash: string;
}

export async function createRequest(
  ctx: MabedContext,
  input: {
    amount: string;
    denom: string;
    memo?: string;
    ttlSeconds?: number;
  },
): Promise<CreatedRequest> {
  const result = await createIntent(ctx, {
    amount: input.amount,
    denom: input.denom,
    memo: input.memo,
    orderId: newOrderId("req"),
    ttlSeconds: input.ttlSeconds ?? 3600,
    instant: true,
  });
  if (result.response.code !== 0) {
    throw new Error(
      result.response.rawLog || `request failed with code ${result.response.code}`,
    );
  }
  return { intentId: result.intentId, hash: result.response.transactionHash };
}

export async function payRequest(
  ctx: MabedContext,
  intentId: string,
  amount: string,
  denom: string,
): Promise<{ hash: string; height: number }> {
  const response = await payIntent(ctx, { intentId, amount, denom });
  if (response.code !== 0) {
    throw new Error(response.rawLog || `payment failed with code ${response.code}`);
  }
  return { hash: response.transactionHash, height: response.height };
}

export async function loadIntent(queries: MabedQueries, intentId: string) {
  const response = await queries.payments.Intent({ intentId });
  return response.intent;
}

export async function requestFaucet(address: string): Promise<{
  tx_hash: string;
  amount: string;
}> {
  const response = await fetch(`${config.faucet}/faucet`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ address }),
  });
  const body = (await response.json().catch(() => ({}))) as {
    error?: string;
    tx_hash?: string;
    amount?: string;
    retry_after_seconds?: number;
  };
  if (!response.ok) {
    if (body.error === "address cooldown" || body.error === "ip cooldown") {
      throw new Error(
        `faucet cooldown: try again in ${body.retry_after_seconds ?? 60}s`,
      );
    }
    throw new Error(body.error ?? `faucet HTTP ${response.status}`);
  }
  return { tx_hash: body.tx_hash ?? "", amount: body.amount ?? "" };
}

export function makeIndexer(url = config.indexer): IndexerClient {
  return connectIndexer(url);
}

export function newOrderId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function formatAssetAmount(asset: Asset, lang: Lang): string {
  return `${formatBaseUnits(asset.amount, asset.decimals, lang)} ${asset.symbol}`;
}

export function addressBytes(address: string): Uint8Array {
  return addressToBytes(address);
}
