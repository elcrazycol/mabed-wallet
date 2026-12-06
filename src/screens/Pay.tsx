import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  addressFromBytes,
  IntentStatus,
  type IntentInfo,
} from "@mabed/sdk";

import { PageHeader } from "../components/PageHeader.tsx";
import { SlideToConfirm } from "../components/SlideToConfirm.tsx";
import { IconCheck, IconWarning } from "../components/icons.tsx";
import { Button, EmptyState, Spinner } from "../components/ui.tsx";
import { formatBaseUnits, shortAddress } from "../core/format.ts";
import { humanizeError } from "../core/errors.ts";
import { useI18n } from "../i18n/index.tsx";
import { useToast } from "../state/toast.tsx";
import { useWallet } from "../state/wallet.tsx";

function statusKey(status: IntentStatus) {
  switch (status) {
    case IntentStatus.INTENT_STATUS_OPEN:
      return "pay.open" as const;
    case IntentStatus.INTENT_STATUS_PAID:
      return "pay.paid" as const;
    case IntentStatus.INTENT_STATUS_SETTLED:
      return "pay.settled" as const;
    case IntentStatus.INTENT_STATUS_REFUNDED:
      return "pay.refunded" as const;
    case IntentStatus.INTENT_STATUS_CANCELLED:
      return "pay.cancelled" as const;
    case IntentStatus.INTENT_STATUS_EXPIRED:
      return "pay.expired" as const;
    default:
      return "pay.open" as const;
  }
}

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

  const statusLabel = intent ? t(statusKey(intent.status)) : "";
  const tone =
    intent?.status === IntentStatus.INTENT_STATUS_PAID ||
    intent?.status === IntentStatus.INTENT_STATUS_SETTLED
      ? "paid"
      : intent?.status === IntentStatus.INTENT_STATUS_OPEN
        ? "open"
        : "closed";
  const canPay =
    intent?.status === IntentStatus.INTENT_STATUS_OPEN && !isOwn && !restrictedPayer;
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

  if (loading) {
    return (
      <div className="page page--narrow">
        <div className="loading-panel">
          <Spinner size={20} />
          {t("common.loading")}
        </div>
      </div>
    );
  }

  if (!intent) {
    return (
      <div className="page page--narrow">
        <PageHeader title={t("pay.title")} />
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
      <PageHeader title={t("pay.title")} />

      <section className={`send-review pay-review pay-review--${tone}`}>
        <div className="pay-review__top">
          <span className={`pay-status pay-status--${tone}`}>
            <span className="pay-status__dot" />
            {statusLabel}
          </span>
          <span className="pay-review__network">devnet</span>
        </div>

        <div className="send-review__amount">{amountLabel}</div>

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
          <div className="send-review__row">
            <span>{t("home.network")}</span>
            <strong>devnet</strong>
          </div>
        </div>
      </section>

      {!action ? (
        <>
          {intent.status === IntentStatus.INTENT_STATUS_PAID && isOwn ? (
            <>
              <div className="pay-card__note">
                <IconCheck size={17} />
                {t("pay.paidText")}
              </div>
              <div className="pay-card__actions">
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => setAction("settle")}
                >
                  {t("pay.settle")}
                </Button>
                <Button
                  variant="ghost"
                  size="md"
                  onClick={() => setAction("refund")}
                >
                  {t("pay.refund")}
                </Button>
              </div>
            </>
          ) : intent.status === IntentStatus.INTENT_STATUS_OPEN && isOwn ? (
            <>
              <div className="pay-card__note">{t("pay.self")}</div>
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
            <div className="pay-card__note">
              <IconCheck size={17} />
              {t("pay.waiting")}
            </div>
          ) : intent.status === IntentStatus.INTENT_STATUS_SETTLED && isOwn ? (
            <div className="pay-card__note">
              <IconCheck size={17} />
              {t("pay.settledNote")}
            </div>
          ) : intent.status === IntentStatus.INTENT_STATUS_OPEN && restrictedPayer ? (
            <div className="pay-card__note">{t("pay.loginFirst")}</div>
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
            label={t("pay.slide")}
            releaseLabel={t("pay.release")}
            sendingLabel={t("pay.paying")}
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
            className="btn--full"
            onClick={() => navigate("/")}
          >
            {t("common.done")}
          </Button>
        )}
      </div>
    </div>
  );
}
