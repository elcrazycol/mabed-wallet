import {
  addressFromBytes,
  addressToBytes,
  createMandate as sdkCreateMandate,
  revokeMandate as sdkRevokeMandate,
  type MabedContext,
  type MabedQueries,
} from "@mabed/sdk";

import { newOrderId } from "./chain.ts";
import { subdenomOf } from "./format.ts";

export type SubscriptionStatus = "active" | "revoked" | "expired";

export interface SubscriptionView {
  id: string;
  owner: string;
  payee: string;
  denom: string;
  symbol: string;
  decimals: number;
  /** Maximum that can be charged per billing period, in base units. */
  limit: string;
  periodSeconds: number;
  maxCharges: number;
  spentInPeriod: string;
  totalSpent: string;
  chargeCount: number;
  status: SubscriptionStatus;
  createdAt: number;
  expiresAt: number;
  revokedAt: number;
  periodStart: number;
  orderId: string;
  memo: string;
  appId: string;
}

export interface SubscriptionChargeView {
  id: string;
  mandateId: string;
  amount: string;
  denom: string;
  symbol: string;
  decimals: number;
  chargedAt: number;
  height: number;
}

export interface CreateSubscriptionInput {
  payee: string;
  /** Limit per period, in base units. */
  amount: string;
  periodSeconds: number;
  /** 0 means no expiry. */
  durationSeconds: number;
  memo?: string;
  /** Merchant-side idempotency key from a subscription link. */
  orderId?: string;
}

const DENOM_DECIMALS: Record<string, number> = { umbd: 6 };

export function denomDecimals(denom: string): number {
  return DENOM_DECIMALS[denom] ?? 6;
}

function statusOf(value: number): SubscriptionStatus {
  if (value === 2) return "revoked";
  if (value === 3) return "expired";
  return "active";
}

function mapMandate(mandate: {
  mandateId: string;
  owner: Uint8Array;
  payee: Uint8Array;
  denom: string;
  limitPerPeriod: string;
  periodSeconds: number;
  maxCharges: number;
  memo: string;
  appId: string;
  orderId: string;
  status: number;
  createdAt: number;
  expiresAt: number;
  periodStart: number;
  spentInPeriod: string;
  totalSpent: string;
  chargeCount: number;
  revokedAt: number;
}): SubscriptionView {
  const denom = mandate.denom || "umbd";
  return {
    id: mandate.mandateId,
    owner: addressFromBytes(mandate.owner),
    payee: addressFromBytes(mandate.payee),
    denom,
    symbol: subdenomOf(denom),
    decimals: denomDecimals(denom),
    limit: mandate.limitPerPeriod || "0",
    periodSeconds: Number(mandate.periodSeconds),
    maxCharges: Number(mandate.maxCharges),
    spentInPeriod: mandate.spentInPeriod || "0",
    totalSpent: mandate.totalSpent || "0",
    chargeCount: Number(mandate.chargeCount),
    status: statusOf(Number(mandate.status)),
    createdAt: Number(mandate.createdAt),
    expiresAt: Number(mandate.expiresAt),
    revokedAt: Number(mandate.revokedAt),
    periodStart: Number(mandate.periodStart),
    orderId: mandate.orderId,
    memo: mandate.memo,
    appId: mandate.appId,
  };
}

export async function loadSubscriptions(
  queries: MabedQueries,
  address: string,
): Promise<SubscriptionView[]> {
  const response = await queries.payments.MandatesByOwner({
    owner: addressToBytes(address),
    status: 0,
  });
  return response.mandates
    .map(mapMandate)
    .sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id));
}

export async function loadSubscriptionCharges(
  queries: MabedQueries,
  mandateId: string,
): Promise<SubscriptionChargeView[]> {
  const response = await queries.payments.MandateCharges({ mandateId });
  return response.charges
    .map((charge) => {
      const denom = charge.amount?.denom || "umbd";
      return {
        id: charge.orderId,
        mandateId: charge.mandateId,
        amount: charge.amount?.amount || "0",
        denom,
        symbol: subdenomOf(denom),
        decimals: denomDecimals(denom),
        chargedAt: Number(charge.chargedAt),
        height: Number(charge.height),
      };
    })
    .sort((a, b) => b.height - a.height || b.chargedAt - a.chargedAt);
}

/** Spent amount right now: the chain rolls the period on the next charge. */
export function effectiveSpent(
  subscription: SubscriptionView,
  now = Math.floor(Date.now() / 1000),
): string {
  if (subscription.periodSeconds <= 0) return subscription.spentInPeriod;
  const periodEnd = subscription.periodStart + subscription.periodSeconds;
  if (now >= periodEnd) return "0";
  return subscription.spentInPeriod;
}

/** Expiry is enforced by the chain lazily; present it as soon as it passes. */
export function displayStatus(
  subscription: SubscriptionView,
  now = Math.floor(Date.now() / 1000),
): SubscriptionStatus {
  if (
    subscription.status === "active" &&
    subscription.expiresAt > 0 &&
    subscription.expiresAt <= now
  ) {
    return "expired";
  }
  return subscription.status;
}

/** When the current billing window ends and the limit is available again. */
export function periodEndsAt(subscription: SubscriptionView): number {
  if (subscription.periodSeconds <= 0) return 0;
  return (subscription.periodStart || subscription.createdAt) +
    subscription.periodSeconds;
}

export interface CreateSubscriptionResult {
  mandateId: string;
  orderId: string;
  code: number;
  rawLog?: string;
}

export async function createSubscriptionOnChain(
  ctx: MabedContext,
  input: CreateSubscriptionInput,
): Promise<CreateSubscriptionResult> {
  const orderId = input.orderId?.trim() || newOrderId("sub");
  const expiresAt =
    input.durationSeconds > 0
      ? Math.floor(Date.now() / 1000) + input.durationSeconds
      : 0;
  const result = await sdkCreateMandate(ctx, {
    payee: input.payee,
    limitPerPeriod: input.amount,
    periodSeconds: input.periodSeconds,
    memo: input.memo,
    orderId,
    expiresAt,
  });
  return {
    mandateId: result.mandateId,
    orderId,
    code: result.response.code,
    rawLog: result.response.rawLog,
  };
}

export async function revokeSubscriptionOnChain(
  ctx: MabedContext,
  mandateId: string,
): Promise<{ code: number; rawLog?: string }> {
  const response = await sdkRevokeMandate(ctx, mandateId);
  return { code: response.code, rawLog: response.rawLog };
}

// ---------------------------------------------------------------------------
// Charge notifications
// ---------------------------------------------------------------------------

type SeenCharges = Record<string, number>;

function seenKey(address: string): string {
  return `mabed.wallet.mandate-seen.v1.${address}`;
}

/** Undefined means this device has never seen this account's charges. */
export function readSeenCharges(address: string): SeenCharges | undefined {
  try {
    const raw = window.localStorage.getItem(seenKey(address));
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as SeenCharges;
    return parsed && typeof parsed === "object" ? parsed : undefined;
  } catch {
    return undefined;
  }
}

export function writeSeenCharges(address: string, seen: SeenCharges): void {
  try {
    window.localStorage.setItem(seenKey(address), JSON.stringify(seen));
  } catch {
    // Notification bookkeeping is best-effort.
  }
}

export function clearSeenCharges(address: string): void {
  try {
    window.localStorage.removeItem(seenKey(address));
  } catch {
    // Ignore storage failures.
  }
}
