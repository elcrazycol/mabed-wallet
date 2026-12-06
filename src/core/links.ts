import { config } from "./config.ts";

export interface AddressTarget {
  kind: "address";
  address: string;
  amount?: string;
  denom?: string;
  memo?: string;
}

export interface IntentTarget {
  kind: "intent";
  intentId: string;
}

export type PaymentTarget = AddressTarget | IntentTarget;

export interface AddressLinkOptions {
  amount?: string;
  denom?: string;
  memo?: string;
}

export function buildMabedUri(
  address: string,
  options: AddressLinkOptions = {},
): string {
  const query = new URLSearchParams();
  if (options.amount) query.set("amount", options.amount);
  if (options.denom) query.set("denom", options.denom);
  if (options.memo) query.set("memo", options.memo);
  const suffix = query.toString();
  return `mbd:${address}${suffix ? `?${suffix}` : ""}`;
}

export function buildWebSendLink(
  address: string,
  options: AddressLinkOptions = {},
): string {
  const query = new URLSearchParams({ to: address });
  if (options.amount) query.set("amount", options.amount);
  if (options.denom) query.set("denom", options.denom);
  if (options.memo) query.set("memo", options.memo);
  return `${config.origin}/#/send?${query.toString()}`;
}

export function buildWebIntentLink(intentId: string): string {
  return `${config.origin}/#/pay/${encodeURIComponent(intentId)}`;
}

export function buildMabedIntentUri(intentId: string): string {
  return `mbd:pay?intent=${encodeURIComponent(intentId)}`;
}

/** Parses both `mbd:` links and wallet web links. */
export function parsePaymentTarget(raw: string): PaymentTarget | undefined {
  const input = raw.trim();
  if (!input) return undefined;

  if (/^mbd:/i.test(input)) {
    const rest = input.slice(4).replace(/^\/+/, "");
    const [pathRaw, queryRaw = ""] = rest.split("?", 2);
    const query = new URLSearchParams(queryRaw);
    if (pathRaw === "pay" || pathRaw.startsWith("pay/")) {
      const intentId = query.get("intent") ?? pathRaw.slice(4);
      return intentId ? { kind: "intent", intentId } : undefined;
    }
    const address = pathRaw.replace(/^\/+/, "");
    if (!address) return undefined;
    return {
      kind: "address",
      address,
      amount: query.get("amount") ?? undefined,
      denom: query.get("denom") ?? undefined,
      memo: query.get("memo") ?? undefined,
    };
  }

  try {
    const url = new URL(input, config.origin);
    const hash = url.hash.replace(/^#/, "");
    const [pathRaw, queryRaw = ""] = hash.split("?", 2);
    const query = new URLSearchParams(queryRaw);
    if (pathRaw.startsWith("/pay/")) {
      return {
        kind: "intent",
        intentId: decodeURIComponent(pathRaw.slice("/pay/".length)),
      };
    }
    if (pathRaw === "/send" || pathRaw === "send") {
      const to = query.get("to");
      if (!to) return undefined;
      return {
        kind: "address",
        address: to,
        amount: query.get("amount") ?? undefined,
        denom: query.get("denom") ?? undefined,
        memo: query.get("memo") ?? undefined,
      };
    }
    const parts = url.pathname.split("/").filter(Boolean);
    const last = parts[parts.length - 1];
    if (last?.startsWith("mbd1")) {
      return { kind: "address", address: last };
    }
  } catch {
    // Fall through: a bare mbd1 address is a valid target.
  }
  if (/^mbd1[a-z0-9]+$/i.test(input)) {
    return { kind: "address", address: input };
  }
  return undefined;
}

export async function shareLink(
  title: string,
  text: string,
  url: string,
): Promise<"shared" | "copied"> {
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url });
      return "shared";
    } catch {
      // User cancelled or sharing failed; fall back to clipboard.
    }
  }
  await copyText(url);
  return "copied";
}

export async function copyText(value: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return;
    } catch {
      // Permission denied or an insecure context; use the legacy fallback.
    }
  }
  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  textarea.remove();
}


export async function shareText(
  title: string,
  text: string,
): Promise<"shared" | "copied"> {
  if (navigator.share) {
    try {
      await navigator.share({ title, text });
      return "shared";
    } catch {
      // User cancelled or sharing failed; fall back to clipboard.
    }
  }
  await copyText(text);
  return "copied";
}
