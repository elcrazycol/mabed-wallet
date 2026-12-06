export type Lang = "ru" | "en";

/** Formats a base-unit integer (e.g. 1_250_000 with 6 decimals) for display. */
export function formatBaseUnits(
  base: string | bigint,
  decimals: number,
  lang: Lang = "ru",
): string {
  let value = typeof base === "bigint" ? base : BigInt(base || "0");
  const negative = value < 0n;
  if (negative) value = -value;
  const raw = value.toString().padStart(decimals + 1, "0");
  const whole = raw.slice(0, raw.length - decimals) || "0";
  const fraction =
    decimals > 0
      ? raw
          .slice(raw.length - decimals)
          .replace(/0+$/, "")
          .slice(0, 8)
      : "";
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const decimal = lang === "ru" ? "," : ".";
  return `${negative ? "−" : ""}${grouped}${fraction ? decimal + fraction : ""}`;
}

/** Parses a human amount into base units. Accepts comma or dot decimals. */
export function parseAmount(input: string, decimals: number): string {
  const clean = input.trim().replace(/\s|\u00a0/g, "").replace(",", ".");
  if (!/^\d*(\.\d*)?$/.test(clean) || clean === "" || clean === ".") {
    throw new Error("invalid amount");
  }
  const [wholeRaw = "0", fractionRaw = ""] = clean.split(".");
  if (fractionRaw.length > decimals) {
    throw new Error(`too many decimals (max ${decimals})`);
  }
  const whole = wholeRaw === "" ? "0" : wholeRaw;
  const fraction = fractionRaw.padEnd(decimals, "0");
  return BigInt(whole + fraction).toString();
}

export function shortAddress(address: string, head = 7, tail = 5): string {
  if (address.length <= head + tail + 1) return address;
  return `${address.slice(0, head)}…${address.slice(-tail)}`;
}

export function shortName(name: string, max = 18): string {
  return name.length > max ? `${name.slice(0, max - 1)}…` : name;
}

export function formatTime(iso: string | undefined, lang: Lang = "ru"): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(lang === "ru" ? "ru-RU" : "en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatDate(iso: string | undefined, lang: Lang = "ru"): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const today = new Date();
  const sameDay =
    date.getDate() === today.getDate() &&
    date.getMonth() === today.getMonth() &&
    date.getFullYear() === today.getFullYear();
  if (sameDay) {
    return lang === "ru" ? "Сегодня" : "Today";
  }
  return new Intl.DateTimeFormat(lang === "ru" ? "ru-RU" : "en-GB", {
    day: "numeric",
    month: "short",
  }).format(date);
}

export function relativeTime(iso: string | undefined, lang: Lang = "ru"): string {
  if (!iso) return "";
  const date = new Date(iso).getTime();
  if (Number.isNaN(date)) return "";
  const seconds = Math.max(0, Math.floor((Date.now() - date) / 1000));
  if (seconds < 60) return lang === "ru" ? "только что" : "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) {
    return lang === "ru" ? `${minutes} мин назад` : `${minutes}m ago`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return lang === "ru" ? `${hours} ч назад` : `${hours}h ago`;
  }
  return formatDate(iso, lang);
}

export function monogram(symbol: string): string {
  const clean = symbol.replace(/[^a-zA-Zа-яА-Я0-9]/g, "");
  return (clean[0] ?? "?").toUpperCase();
}

export function subdenomOf(denom: string): string {
  if (denom === "umbd") return "MBD";
  const parts = denom.split("/");
  return (parts[parts.length - 1] || denom).toUpperCase();
}

export function formatFee(amount: string, denom: string, decimals = 6): string {
  return `${formatBaseUnits(amount, decimals)} ${subdenomOf(denom)}`;
}


/**
 * Keeps digits and one decimal separator, and limits the fractional part to
 * the asset's precision. Used by amount inputs while typing.
 */
export function sanitizeAmountInput(
  value: string,
  decimals: number,
  separator = ".",
): string {
  let clean = value
    .replace(/\s/g, "")
    .replace(/,/g, ".")
    .replace(/[^\d.]/g, "");
  const dot = clean.indexOf(".");
  if (dot !== -1) {
    clean = `${clean.slice(0, dot + 1)}${clean.slice(dot + 1).replace(/\./g, "")}`;
  }
  const [whole = "", fraction = ""] = clean.split(".");
  const limited = fraction.slice(0, decimals);
  if (dot === -1) return whole;
  return `${whole || "0"}${separator}${limited}`;
}


export function formatDateTime(iso: string | undefined, lang: Lang = "ru"): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(lang === "ru" ? "ru-RU" : "en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
