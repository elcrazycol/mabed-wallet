import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  addressFromBytes,
  defaultFee,
  estimateCancelIntent,
  estimatePayIntent,
  estimateRefundIntent,
  estimateSettleIntent,
  IntentStatus,
  type IntentInfo,
} from "mabed-sdk";

import { useFeeQuote } from "../components/FeeQuote.tsx";
import { NetworkFee } from "../components/NetworkFee.tsx";
import { SlideToConfirm } from "../components/SlideToConfirm.tsx";
import { IconWarning } from "../components/icons.tsx";
import { Button, EmptyState, Spinner } from "../components/ui.tsx";
import { formatBaseUnits, shortAddress } from "../core/format.ts";
import { humanizeError } from "../core/errors.ts";
import { useI18n } from "../i18n/index.tsx";
import { useToast } from "../state/toast.tsx";
import { useWallet } from "../state/wallet.tsx";

type PayAction = "settle" | "refund" | "cancel";

export function Pay() {
  const { t, lang } = useI18n();
  const { intentId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const {
    address,
    name,
    assets,
    feeSponsor,
    sponsorPaused,
    loadIntent,
    pay,
    settle,
    refund,
    cancel,
    nameForAddress,
  } = useWallet();
  const [intent, setIntent] = useState<IntentInfo>();
  const [loading, setLoading] = useState(true);
  const [action, setAction] = useState<PayAction | null>(null);
  const [error, setError] = useState<string>();

  const load = async () => {
    if (!intentId) return;
    setAction(null);
    setLoading(true);
    setError(undefined);
    try {
      setIntent(await loadIntent(intentId));
    } catch (cause) {
      setError(humanizeError(cause, t));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setAction(null);
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intentId]);

  const coin = intent?.amount[0];
  const asset = coin ? assets.find((value) => value.denom === coin.denom) : undefined;
  const decimals = asset?.decimals ?? 6;
  const symbol = asset?.symbol ?? (coin?.denom === "umbd" ? "MBD" : coin?.denom ?? "");
  const payeeAddress = intent ? addressFromBytes(intent.payee) : "";
  const payeeLabel =
    payeeAddress === address && name
      ? `@${name.name}`
      : nameForAddress(payeeAddress)
        ? `@${nameForAddress(payeeAddress)}`
        : shortAddress(payeeAddress);
  const isOwn = Boolean(intent && payeeAddress === address);
  const restrictedPayer =
    intent && intent.payer.length > 0
      ? addressFromBytes(intent.payer) !== address
      : false;
  const amountLabel = coin
    ? `${formatBaseUnits(coin.amount, decimals, lang)} ${symbol}`
    : "";

  const canPay =
    intent?.status === IntentStatus.INTENT_STATUS_OPEN && !isOwn && !restrictedPayer;
  const balanceBase = asset ? BigInt(asset.amount) : 0n;
  const amountBase = coin ? BigInt(coin.amount) : 0n;
  const canManage =
    intent?.status === IntentStatus.INTENT_STATUS_PAID && isOwn
      ? true
      : intent?.status === IntentStatus.INTENT_STATUS_OPEN && isOwn;

  const actionView = useMemo(() => {
    if (!action || !intent) return undefined;
    const allowed =
      action === "settle"
        ? intent.status === IntentStatus.INTENT_STATUS_PAID && isOwn
        : action === "refund"
          ? intent.status === IntentStatus.INTENT_STATUS_PAID && isOwn
          : intent.status === IntentStatus.INTENT_STATUS_OPEN && isOwn;
    if (!allowed) return undefined;
    if (action === "settle") {
      return {
        title: t("pay.settle"),
        text: t("pay.confirmSettle"),
        label: t("pay.slideSettle"),
        release: t("pay.releaseSettle"),
        sending: t("pay.settling"),
        toast: t("pay.settled"),
        tone: "brand" as const,
      };
    }
    if (action === "refund") {
      return {
        title: t("pay.refund"),
        text: t("pay.confirmRefund"),
        label: t("pay.slideRefund"),
        release: t("pay.releaseRefund"),
        sending: t("pay.refunding"),
        toast: t("pay.refunded"),
        tone: "danger" as const,
      };
    }
    if (action === "cancel") {
      return {
        title: t("pay.cancel"),
        text: t("pay.confirmCancel"),
        label: t("pay.slideCancel"),
        release: t("pay.releaseCancel"),
        sending: t("pay.cancelling"),
        toast: t("pay.cancelled"),
        tone: "danger" as const,
      };
    }
    return undefined;
  }, [action, intent, isOwn, t]);

  const payNow = async () => {
    if (!intentId || !coin) return;
    setError(undefined);
    try {
      await pay({ intentId, amount: coin.amount, denom: coin.denom });
      toast.show(t("pay.paid"), "success");
      await load();
    } catch (cause) {
      setError(humanizeError(cause, t));
      throw cause;
    }
  };

  const runAction = async () => {
    if (!intentId || !action || !actionView) return;
    setError(undefined);
    try {
      if (action === "settle") await settle(intentId);
      if (action === "refund") await refund(intentId);
      if (action === "cancel") await cancel(intentId);
      toast.show(actionView.toast, "success");
      setAction(null);
      await load();
    } catch (cause) {
      setError(humanizeError(cause, t));
      throw cause;
    }
  };

  const showFee = canPay || canManage || Boolean(actionView);
  const feeQuote =
    intentId && intent
      ? action === "settle"
        ? (ctx: Parameters<typeof estimateSettleIntent>[0]) =>
            estimateSettleIntent(ctx, intentId)
        : action === "refund"
          ? (ctx: Parameters<typeof estimateRefundIntent>[0]) =>
              estimateRefundIntent(ctx, intentId)
          : action === "cancel"
            ? (ctx: Parameters<typeof estimateCancelIntent>[0]) =>
                estimateCancelIntent(ctx, intentId)
            : canPay && coin
              ? (ctx: Parameters<typeof estimatePayIntent>[0]) =>
                  estimatePayIntent(ctx, {
                    intentId,
                    amount: coin.amount,
                    denom: coin.denom,
                  })
              : canManage
                ? (ctx: Parameters<typeof estimateSettleIntent>[0]) =>
                    estimateSettleIntent(ctx, intentId)
                : undefined
      : undefined;
  const { estimate: feeEstimate } = useFeeQuote(
    feeQuote,
    [action, intentId, coin?.amount, coin?.denom, canPay, canManage],
    showFee && Boolean(feeQuote),
  );
  const feeDenom = feeEstimate?.feeDenom ?? "umbd";
  const feeAsset = assets.find((value) => value.denom === feeDenom);
  const feeBalance = BigInt(feeAsset?.amount ?? "0");
  const feeBase = feeEstimate
    ? BigInt(feeEstimate.feeAmount)
    : BigInt(defaultFee().amount[0].amount);
  const sponsored = Boolean(feeSponsor) && !sponsorPaused;
  const sameDenom = coin?.denom === feeDenom;
  const amountShort =
    canPay && amountBase > balanceBase ? amountBase - balanceBase : 0n;
  const feeShort =
    canPay && !sponsored && !sameDenom && feeBase > feeBalance
      ? feeBase - feeBalance
      : 0n;
  const payable =
    amountBase + (canPay && !sponsored && sameDenom ? feeBase : 0n);
  const shortfall =
    canPay && sameDenom && payable > balanceBase
      ? payable - balanceBase
      : amountShort;
  const insufficient = shortfall > 0n || feeShort > 0n;
  const balanceLabel = `${formatBaseUnits(balanceBase.toString(), decimals, lang)} ${symbol}`;
  const shortfallLabel = `${formatBaseUnits(shortfall.toString(), decimals, lang)} ${symbol}`;
  const feeSymbol = feeAsset?.symbol ?? (feeDenom === "umbd" ? "MBD" : feeDenom);
  const feeShortLabel = `${formatBaseUnits(feeShort.toString(), feeAsset?.decimals ?? 6, lang)} ${feeSymbol}`;

  if (loading) {
    return (
      <div className="page page--narrow pay-page">
        <div className="loading-panel">
          <Spinner size={20} />
          {t("common.loading")}
        </div>
      </div>
    );
  }

  if (!intent) {
    return (
      <div className="page page--narrow pay-page">
        <EmptyState
          title={t("pay.notFound")}
          text={error}
          action={
            <Button variant="secondary" onClick={() => navigate("/")}>
              {t("common.done")}
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="page page--narrow pay-page">
      <section className="send-review pay-review">
        <div className="send-review__amount">{amountLabel}</div>

        <div className="pay-review__balance">
          <span className="pay-review__label">{t("pay.balance")}</span>
          <strong className={shortfall > 0n ? "is-error" : ""}>
            {balanceLabel}
          </strong>
          {shortfall > 0n ? (
            <span className="pay-review__short">
              {t("pay.shortBy", { amount: shortfallLabel })}
              <button
                className="text-link"
                type="button"
                onClick={() => navigate("/receive")}
              >
                {t("pay.receive")}
              </button>
            </span>
          ) : null}
          {feeShort > 0n ? (
            <span className="pay-review__short">
              {t("pay.feeShortBy", { amount: feeShortLabel })}
            </span>
          ) : null}
        </div>

        <div className="send-review__recipient">
          <span className="send-review__avatar">
            {payeeLabel.replace("@", "").slice(0, 1).toUpperCase()}
          </span>
          <span className="send-review__person">
            <strong>{payeeLabel}</strong>
            {payeeLabel.startsWith("@") ? (
              <small className="mono">{shortAddress(payeeAddress)}</small>
            ) : null}
          </span>
        </div>

        <div className="send-review__rows">
          <div className="send-review__row">
            <span>{t("send.asset")}</span>
            <strong>{symbol}</strong>
          </div>
          {intent.memo ? (
            <div className="send-review__row">
              <span>{t("pay.memo")}</span>
              <strong>{intent.memo}</strong>
            </div>
          ) : null}
          {intent.orderId ? (
            <div className="send-review__row">
              <span>{t("pay.order")}</span>
              <strong className="mono">{intent.orderId}</strong>
            </div>
          ) : null}
        </div>
      </section>

      {showFee && feeQuote ? (
        <NetworkFee estimate={feeEstimate} />
      ) : null}

      {!action ? (
        <>
          {intent.status === IntentStatus.INTENT_STATUS_PAID && isOwn ? (
            <div className="pay-actions">
              <Button
                variant="ghost"
                size="md"
                className="btn--full pay-accept"
                onClick={() => setAction("settle")}
              >
                {t("pay.settle")}
              </Button>
              <button
                className="text-link text-link--danger pay-refund"
                type="button"
                onClick={() => setAction("refund")}
              >
                {t("pay.refund")}
              </button>
            </div>
          ) : intent.status === IntentStatus.INTENT_STATUS_OPEN && isOwn ? (
            <>
              <p className="pay-state">{t("pay.self")}</p>
              <Button
                variant="ghost"
                size="md"
                className="btn--full pay-cancel"
                onClick={() => setAction("cancel")}
              >
                {t("pay.cancel")}
              </Button>
            </>
          ) : intent.status === IntentStatus.INTENT_STATUS_PAID ? (
            <p className="pay-state">{t("pay.waiting")}</p>
          ) : intent.status === IntentStatus.INTENT_STATUS_OPEN && restrictedPayer ? (
            <p className="pay-state">{t("pay.loginFirst")}</p>
          ) : null}
        </>
      ) : null}

      <div className="pay-footer">
        {error ? (
          <div className="banner banner--error">
            <IconWarning size={16} />
            <span>{error}</span>
          </div>
        ) : null}

        {actionView ? (
          <div className="pay-action">
            <div className="pay-action__head">
              <strong>{actionView.title}</strong>
              <button
                className="text-link"
                type="button"
                onClick={() => setAction(null)}
              >
                {t("common.cancel")}
              </button>
            </div>
            <p className="pay-action__text">{actionView.text}</p>
          </div>
        ) : null}

        {canPay ? (
          <SlideToConfirm
            label={insufficient ? t("pay.insufficientShort") : t("pay.slide")}
            releaseLabel={t("pay.release")}
            sendingLabel={t("pay.paying")}
            disabled={insufficient}
            onConfirm={payNow}
          />
        ) : actionView ? (
          <SlideToConfirm
            label={actionView.label}
            releaseLabel={actionView.release}
            sendingLabel={actionView.sending}
            tone={actionView.tone}
            onConfirm={runAction}
          />
        ) : canManage ? null : (
          <Button
            variant="ghost"
            size="md"
            className="btn--full pay-done"
            onClick={() => navigate("/")}
          >
            {t("common.done")}
          </Button>
        )}
      </div>
    </div>
  );
}
