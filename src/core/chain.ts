import { Bip39 } from "@cosmjs/crypto";
import {
  addressToBytes,
  claimName as sdkClaimName,
  connectIndexer,
  connectMabed,
  connectMabedQueries,
  createIntent,
  nameOf,
  payIntent,
  releaseName as sdkReleaseName,
  resolveName,
  transfer,
  type IndexerClient,
  type MabedContext,
  type MabedQueries,
  type NameInfo,
} from "@mabed/sdk";

import { randomBytes } from "./base64.ts";
import { config } from "./config.ts";
import { formatBaseUnits, subdenomOf, type Lang } from "./format.ts";

export interface Asset {
  denom: string;
  symbol: string;
  name: string;
  decimals: number;
  amount: string;
}

export interface WalletConnection {
  ctx: MabedContext;
  queries: MabedQueries;
}

export function newMnemonic(): string {
  return Bip39.encode(randomBytes(32)).toString();
}

export async function connectWallet(mnemonic: string): Promise<WalletConnection> {
  const [ctx, queries] = await Promise.all([
    connectMabed({ rpc: config.rpc, mnemonic }),
    connectMabedQueries(config.rpc),
  ]);
  return { ctx, queries };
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
