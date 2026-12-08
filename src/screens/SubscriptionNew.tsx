import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { FeeQuote } from "../components/FeeQuote.tsx";
import { PageHeader } from "../components/PageHeader.tsx";
import { IconWarning } from "../components/icons.tsx";
import { Button } from "../components/ui.tsx";
import { estimateCreateMandate } from "mabed-sdk";
import {
  DURATION_OPTIONS,
  PERIOD_OPTIONS,
} from "../components/subscriptionLabels.ts";
import { humanizeError } from "../core/errors.ts";
import {
  formatBaseUnits,
  parseAmount,
  sanitizeAmountInput,
} from "../core/format.ts";
import { useI18n, type TranslationKey } from "../i18n/index.tsx";
import { useToast } from "../state/toast.tsx";
import { useWallet } from "../state/wallet.tsx";

export function SubscriptionNew() {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const toast = useToast();
  const { assets, createSubscription } = useWallet();

  const linkedPayee = searchParams.get("payee")?.trim() ?? "";
  const linkedLimit = searchParams.get("limit") ?? "";
  const linkedPeriod = Number(searchParams.get("period") ?? "");
  const linkedOrder = searchParams.get("order")?.trim() ?? "";
  const linkedMemo = searchParams.get("memo") ?? "";
  const fromLink = Boolean(linkedPayee);
  const decimalSeparator = lang === "ru" ? "," : ".";

  const [payee, setPayee] = useState(linkedPayee);
  const [amount, setAmount] = useState(() =>
    linkedLimit.replace(".", decimalSeparator),
  );
  const [periodSeconds, setPeriodSeconds] = useState(() =>
    PERIOD_OPTIONS.some((option) => option.seconds === linkedPeriod)
      ? linkedPeriod
      : PERIOD_OPTIONS[1].seconds,
  );
  const [durationSeconds, setDurationSeconds] = useState(
    DURATION_OPTIONS[1].seconds,
  );
  const [memo, setMemo] = useState(linkedMemo);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const asset = assets.find((value) => value.denom === "umbd");
  const decimals = asset?.decimals ?? 6;
  const symbol = asset?.symbol ?? "MBD";

  const amountBase = useMemo(() => {
    try {
      return parseAmount(amount, decimals);
    } catch {
      return undefined;
    }
  }, [amount, decimals]);
  const amountError = amount
    ? !amountBase
      ? t("errors.amount")
      : BigInt(amountBase) === 0n
        ? t("send.amountZero")
        : undefined
    : undefined;
  const create = async () => {
    setError(undefined);
    if (!payee.trim()) {
      setError(t("subscriptions.payeeInvalid"));
      return;
    }
    if (!amountBase || BigInt(amountBase) === 0n) {
      setError(t("errors.amount"));
      return;
    }
    setBusy(true);
    try {
      const result = await createSubscription({
        payee,
        amount: amountBase,
        periodSeconds,
        durationSeconds,
        memo: memo.trim() || undefined,
        orderId: linkedOrder || undefined,
      });
      toast.show(t("subscriptions.createdToast"), "success");
      navigate(`/subscriptions/${result.mandateId}`);
    } catch (cause) {
      setError(
        subscriptionError(cause, t),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page page--narrow subscription-new">
      <PageHeader title={t("subscriptions.new")} />

      {fromLink ? (
        <div className="send-island subscription-request">
          <span className="send-island__label">
            {t("subscriptions.requestTitle")}
          </span>
          <span className="subscription-request__name">
            {linkedMemo || payee}
          </span>
          <span className="send-island__meta">
            {t("subscriptions.requestHint")}
          </span>
        </div>
      ) : null}

      <div className="send-form">
        <label className="send-island">
          <span className="send-island__label">{t("subscriptions.payee")}</span>
          <input
            className="send-island__input"
            value={payee}
            onChange={(event) => setPayee(event.target.value)}
            placeholder={t("subscriptions.payeePlaceholder")}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />
        </label>

        <label
          className={`send-island send-island--amount ${
            amountError ? "is-error" : ""
          }`}
        >
          <span className="send-island__label">{t("subscriptions.amount")}</span>
          <span className="send-amount">
            <input
              className="send-amount__input"
              value={amount}
              onChange={(event) =>
                setAmount(
                  sanitizeAmountInput(
                    event.target.value,
                    decimals,
                    lang === "ru" ? "," : ".",
                  ),
                )
              }
              placeholder="0"
              inputMode="decimal"
              autoComplete="off"
              aria-invalid={Boolean(amountError)}
            />
            <span className="send-amount__symbol">{symbol}</span>
          </span>
          <span
            className={`send-island__meta ${amountError ? "is-error" : ""}`}
          >
            {amountError || t("subscriptions.amountHint")}
          </span>
        </label>

        <div className="send-island">
          <span className="send-island__label">{t("subscriptions.period")}</span>
          <div className="choice-row">
            {PERIOD_OPTIONS.map((option) => (
              <button
                key={option.seconds}
                type="button"
                className={`choice ${
                  periodSeconds === option.seconds ? "is-active" : ""
                }`}
                aria-pressed={periodSeconds === option.seconds}
                onClick={() => setPeriodSeconds(option.seconds)}
              >
                {t(option.key)}
              </button>
            ))}
          </div>
        </div>

        <div className="send-island">
          <span className="send-island__label">{t("subscriptions.duration")}</span>
          <div className="choice-row">
            {DURATION_OPTIONS.map((option) => (
              <button
                key={option.seconds}
                type="button"
                className={`choice ${
                  durationSeconds === option.seconds ? "is-active" : ""
                }`}
                aria-pressed={durationSeconds === option.seconds}
                onClick={() => setDurationSeconds(option.seconds)}
              >
                {t(option.key)}
              </button>
            ))}
          </div>
        </div>

        <label className="send-island">
          <span className="send-island__label">
            {t("subscriptions.memo")}
            <span className="send-island__optional">{t("common.optional")}</span>
          </span>
          <input
            className="send-island__input"
            value={memo}
            onChange={(event) => setMemo(event.target.value)}
            placeholder={t("subscriptions.memoPlaceholder")}
            maxLength={256}
          />
        </label>
      </div>

      {amountBase && payee ? (
        <FeeQuote
          quote={(ctx) =>
            estimateCreateMandate(ctx, {
              payee,
              limitPerPeriod: amountBase,
              periodSeconds,
              memo: memo.trim() || undefined,
              orderId: linkedOrder || "quote",
            })
          }
          deps={[payee, amountBase, periodSeconds, memo, linkedOrder]}
        />
      ) : null}

      <Button
        variant="ghost"
        size="md"
        className="btn--full request-create"
        loading={busy}
        disabled={!amountBase || BigInt(amountBase) === 0n || !payee.trim()}
        onClick={() => void create()}
      >
        {busy ? t("subscriptions.creating") : t("subscriptions.create")}
      </Button>
    </div>
  );
}

function subscriptionError(
  cause: unknown,
  t: (key: TranslationKey, params?: Record<string, string | number>) => string,
): string {
  const message = cause instanceof Error ? cause.message : "";
  if (message === "subscriptions-payee-not-found") {
    return t("subscriptions.payeeNotFound");
  }
  if (message === "subscriptions-payee-invalid") {
    return t("subscriptions.payeeInvalid");
  }
  return humanizeError(cause, t);
}
