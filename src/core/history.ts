import {
  moduleAddress,
  type IndexedIntent,
  type IndexedTransfer,
  type IndexerClient,
} from "@mabed/sdk";

export type HistoryKind =
  | "sent"
  | "received"
  | "request"
  | "request_paid"
  | "request_settled"
  | "request_refunded"
  | "request_cancelled"
  | "request_expired"
  | "intent_paid"
  | "transfer";

export interface HistoryItem {
  id: string;
  kind: HistoryKind;
  height: number;
  blockTime: string;
  amount?: string;
  denom?: string;
  memo?: string;
  counterparty?: string;
  orderId?: string;
  intentId?: string;
  status?: string;
}

export interface HistoryResult {
  items: HistoryItem[];
  degraded: boolean;
}

// Module transfers are protocol plumbing: fees, escrow custody, staking pools.
// User-facing history shows transfers between people; intent and escrow events
// carry the meaningful module flows separately.
const MODULE_ADDRESSES = new Set(
  [
    "fee_collector",
    "distribution",
    "mint",
    "bonded_tokens_pool",
    "not_bonded_tokens_pool",
    "gov",
    "payments",
    "tokenfactory",
    "nftfactory",
    "apps",
    "names",
  ].map((name) => moduleAddress(name)),
);

function transferItem(
  transfer: IndexedTransfer,
  address: string,
): HistoryItem {
  const sent = transfer.sender === address;
  return {
    id: transfer.id,
    kind: sent ? "sent" : "received",
    height: transfer.height,
    blockTime: transfer.block_time,
    amount: transfer.amount,
    denom: denomFromAmount(transfer.amount),
    memo: transfer.memo,
    counterparty: sent ? transfer.recipient : transfer.sender,
    orderId: transfer.order_id,
  };
}

function intentItem(intent: IndexedIntent, address: string): HistoryItem | undefined {
  const payee = intent.payee === address;
  const base = {
    id: `intent-${intent.intent_id}`,
    height: intent.updated_height || intent.created_height,
    blockTime:
      intent.settled_at ??
      intent.expired_at ??
      intent.cancelled_at ??
      intent.refunded_at ??
      intent.paid_at ??
      intent.created_at ??
      new Date().toISOString(),
    amount: intent.amount,
    denom: intent.denom || denomFromAmount(intent.amount),
    memo: intent.memo,
    counterparty: payee ? intent.payer : intent.payee,
    orderId: intent.order_id,
    intentId: intent.intent_id,
    status: intent.status,
  };
  switch (intent.status) {
    case "OPEN":
      return payee ? { ...base, kind: "request" } : undefined;
    case "PAID":
      return payee
        ? { ...base, kind: "request_paid" }
        : { ...base, kind: "intent_paid" };
    case "SETTLED":
      return payee
        ? { ...base, kind: "request_settled" }
        : { ...base, kind: "intent_paid" };
    case "REFUNDED":
      return { ...base, kind: "request_refunded" };
    case "CANCELLED":
      return { ...base, kind: "request_cancelled" };
    case "EXPIRED":
      return { ...base, kind: "request_expired" };
    default:
      return undefined;
  }
}

function denomFromAmount(amount: string | undefined): string | undefined {
  if (!amount) return undefined;
  const match = /^([0-9]+)([a-zA-Z][a-zA-Z0-9/:._-]*)$/.exec(amount);
  return match?.[2];
}

export async function loadHistory(
  indexer: IndexerClient,
  address: string,
  limit = 60,
): Promise<HistoryResult> {
  try {
    const [transfers, intents] = await Promise.all([
      indexer.transfers({ address, limit }),
      indexer.intents({ address, limit }),
    ]);
    const userTransfers = transfers.filter(
      (item) =>
        !MODULE_ADDRESSES.has(item.sender) &&
        !MODULE_ADDRESSES.has(item.recipient),
    );
    const items = [
      ...userTransfers.map((item) => transferItem(item, address)),
      ...intents
        .map((item) => intentItem(item, address))
        .filter((item): item is HistoryItem => Boolean(item)),
    ];
    items.sort((a, b) => {
      const byTime = new Date(b.blockTime).getTime() - new Date(a.blockTime).getTime();
      return byTime !== 0 ? byTime : b.height - a.height;
    });
    return { items, degraded: false };
  } catch {
    return { items: [], degraded: true };
  }
}
