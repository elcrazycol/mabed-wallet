import type { TranslationKey } from "../i18n/ru.ts";

export type Translate = (
  key: TranslationKey,
  params?: Record<string, string | number>,
) => string;

/**
 * SDK, WebAuthn and fetch errors are precise but user-hostile. Map the common
 * ones to short product language and keep the original as a fallback.
 */
export function humanizeError(cause: unknown, t: Translate): string {
  const message =
    cause instanceof Error ? cause.message : typeof cause === "string" ? cause : "";
  const lower = message.toLowerCase();

  if (!message) return t("errors.unknown");
  if (lower.includes("insufficient") || lower.includes("not enough")) {
    return t("errors.noFunds");
  }
  if (lower.includes("name is already taken") || lower.includes("name taken")) {
    return t("errors.nameTaken");
  }
  if (lower.includes("reserved")) return t("errors.nameReserved");
  if (lower.includes("invalid name") || lower.includes("length must be")) {
    return t("errors.nameInvalid");
  }
  if (lower.includes("cooldown")) return t("errors.cooldown");
  if (lower.includes("faucet")) return t("errors.faucet");
  if (lower.includes("failed to fetch") || lower.includes("networkerror")) {
    return t("errors.network");
  }
  if (lower.includes("indexer")) return t("errors.indexer");
  if (
    lower.includes("biometric") ||
    lower.includes("passkey") ||
    lower.includes("authenticator") ||
    lower.includes("assertion")
  ) {
    return t("errors.biometric");
  }
  if (lower.includes("unable to authenticate") || lower.includes("operation-specific")) {
    return t("errors.wrongPassphrase");
  }
  if (lower.includes("address mismatch")) return t("errors.addressMismatch");
  if (lower.includes("not a mabed") || lower.includes("unsupported recovery")) {
    return t("errors.invalidFile");
  }
  if (lower.includes("account has not been") || lower.includes("account does not exist")) {
    return t("errors.accountMissing");
  }
  if (lower.includes("invalid address") || lower.includes("bech32")) {
    return t("errors.invalidAddress");
  }
  if (lower.includes("too many decimals") || lower.includes("invalid amount")) {
    return t("errors.amount");
  }
  if (lower.includes("rejected") || lower.includes("code ")) {
    return t("errors.tx");
  }
  return message;
}
