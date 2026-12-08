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
  // A path link works as an OS/universal link and is redirected into the hash
  // router on load. Older `#/send` links keep working.
  return `${config.origin}/send?${query.toString()}`;
}

export function buildWebIntentLink(intentId: string): string {
  return `${config.origin}/pay/${encodeURIComponent(intentId)}`;
}

/** The in-app route for a parsed payment target. */
export function routeForTarget(target: PaymentTarget): string {
  if (target.kind === "intent") {
    return `/pay/${encodeURIComponent(target.intentId)}`;
  }
  const query = new URLSearchParams({ to: target.address });
  if (target.amount) query.set("amount", target.amount);
  if (target.denom) query.set("denom", target.denom);
  if (target.memo) query.set("memo", target.memo);
  return `/send?${query.toString()}`;
}

/** The in-app hash path for a parsed payment target. */
export function pathForTarget(target: PaymentTarget): string {
  return `/#${routeForTarget(target)}`;
}

/**
 * Rewrites path-based and `mbd:` links into the app's hash routes. Call this
 * before the router mounts so universal links and native-scheme launches land
 * on the right screen.
 */
export function normalizeDeepLink(): void {
  const { protocol, pathname, search, hash, href, origin } = window.location;
  if (/^(web\+)?mbd:$/i.test(protocol)) {
    const target = parsePaymentTarget(href);
    if (target) window.location.replace(pathForTarget(target));
    return;
  }
  if (hash) return;

  const params = new URLSearchParams(search);
  const raw = params.get("mbd") ?? params.get("target");
  if (raw) {
    const target = parsePaymentTarget(raw);
    if (target) {
      window.location.replace(pathForTarget(target));
      return;
    }
  }

  if (pathname === "/send" || pathname.endsWith("/send")) {
    const target = parsePaymentTarget(`${origin}${pathname}${search}`);
    if (target) window.location.replace(pathForTarget(target));
    return;
  }
  if (/\/pay\/[^/]+$/.test(pathname)) {
    const target = parsePaymentTarget(`${origin}${pathname}${search}`);
    if (target) window.location.replace(pathForTarget(target));
  }
}

export function buildMabedIntentUri(intentId: string): string {
  return `mbd:pay?intent=${encodeURIComponent(intentId)}`;
}

/** Parses both `mbd:` links and wallet web links. */
export function parsePaymentTarget(raw: string): PaymentTarget | undefined {
  const input = raw.trim();
  if (!input) return undefined;

  if (/^(web\+)?mbd:/i.test(input)) {
    const rest = input.replace(/^(web\+)?mbd:/i, "").replace(/^\/+/, "");
    const [pathRaw, queryRaw = ""] = rest.split("?", 2);
    const query = new URLSearchParams(queryRaw);
    if (pathRaw === "pay" || pathRaw.startsWith("pay/")) {
      const intentId = query.get("intent") ?? pathRaw.slice(4);
      return intentId ? { kind: "intent", intentId } : undefined;
    }
    if (pathRaw === "send") {
      const to = query.get("to");
      return to
        ? {
            kind: "address",
            address: to,
            amount: query.get("amount") ?? undefined,
            denom: query.get("denom") ?? undefined,
            memo: query.get("memo") ?? undefined,
          }
        : undefined;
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
    const path = url.pathname.replace(/\/+$/, "");
    const payMatch = path.match(/\/pay\/([^/]+)$/);
    if (payMatch) {
      return { kind: "intent", intentId: decodeURIComponent(payMatch[1]) };
    }
    if (path === "/send" || path.endsWith("/send")) {
      const to = url.searchParams.get("to");
      if (to) {
        return {
          kind: "address",
          address: to,
          amount: url.searchParams.get("amount") ?? undefined,
          denom: url.searchParams.get("denom") ?? undefined,
          memo: url.searchParams.get("memo") ?? undefined,
        };
      }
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
  if (/^@[a-z0-9_]{3,20}$/i.test(input)) {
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
