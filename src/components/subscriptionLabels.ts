import type { TranslationKey } from "../i18n/index.tsx";
import type { SubscriptionStatus } from "../core/subscriptions.ts";

type Translate = (
  key: TranslationKey,
  params?: Record<string, string | number>,
) => string;

export const DAY = 24 * 60 * 60;
export const WEEK = 7 * DAY;
export const MONTH = 30 * DAY;

export const PERIOD_OPTIONS = [
  { seconds: DAY, key: "subscriptions.day" },
  { seconds: WEEK, key: "subscriptions.week" },
  { seconds: MONTH, key: "subscriptions.month" },
] as const satisfies readonly { seconds: number; key: TranslationKey }[];

export const DURATION_OPTIONS = [
  { seconds: MONTH, key: "subscriptions.month1" },
  { seconds: 3 * MONTH, key: "subscriptions.month3" },
  { seconds: 6 * MONTH, key: "subscriptions.month6" },
  { seconds: 0, key: "subscriptions.forever" },
] as const satisfies readonly { seconds: number; key: TranslationKey }[];

export function everyLabel(seconds: number, t: Translate): string {
  if (seconds === DAY) return t("subscriptions.perDay");
  if (seconds === WEEK) return t("subscriptions.perWeek");
  if (seconds === MONTH) return t("subscriptions.perMonth");
  return t("subscriptions.perCustom", { days: Math.round(seconds / DAY) });
}

export function statusLabel(status: SubscriptionStatus, t: Translate): string {
  switch (status) {
    case "revoked":
      return t("subscriptions.statusRevoked");
    case "expired":
      return t("subscriptions.statusExpired");
    default:
      return t("subscriptions.statusActive");
  }
}
