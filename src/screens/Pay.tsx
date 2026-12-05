import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  addressFromBytes,
  IntentStatus,
  type IntentInfo,
} from "@mabed/sdk";

import { PageHeader } from "../components/PageHeader.tsx";
import { IconBack, IconCheck, IconWarning } from "../components/icons.tsx";
import { Button, EmptyState, Modal, Spinner } from "../components/ui.tsx";
import { formatBaseUnits, shortAddress } from "../core/format.ts";
import { humanizeError } from "../core/errors.ts";
import { useI18n } from "../i18n/index.tsx";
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

export function Pay() {
  const { t, lang } = useI18n();
  const { intentId } = useParams();
  const navigate = useNavigate();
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
  const [busy, setBusy] = useState(false);
  const [action, setAction] = useState<"settle" | "refund" | "cancel" | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [error, setError] = useState<string>();

  const load = async () => {
    if (!intentId) return;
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

  const runAction = async () => {
    if (!intentId || !action) return;
    setActionBusy(true);
    setError(undefined);
    try {
      if (action === "settle") await settle(intentId);
      if (action === "refund") await refund(intentId);
      if (action === "cancel") await cancel(intentId);
      setAction(null);
      await load();
    } catch (cause) {
      setError(humanizeError(cause, t));
    } finally {
      setActionBusy(false);
    }
  };

  const payNow = async () => {
    if (!intentId || !coin) return;
    setBusy(true);
    setError(undefined);
    try {
      await pay({ intentId, amount: coin.amount, denom: coin.denom });
      await load();
    } catch (cause) {
      setError(humanizeError(cause, t));
    } finally {
      setBusy(false);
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
        <PageHeader title={t("pay.title")} subtitle={t("pay.notFound")} />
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
    <div className="page page--narrow">
      <PageHeader
        title={t("pay.title")}
        subtitle={t("pay.subtitle")}
        actions={
          <button className="back-link" onClick={() => navigate(-1)}>
            <IconBack size={17} />
            {t("common.back")}
          </button>
        }
      />

      <div className={`pay-card pay-card--${tone}`}>
        <div className="pay-card__status">
          <span className="pay-card__status-dot" />
          {statusLabel}
        </div>
        <div className="pay-card__amount">{amountLabel}</div>
        <div className="pay-card__payee">
          <span>{t("pay.from")}</span>
          <strong>{payeeLabel}</strong>
        </div>
        {intent.memo ? <div className="pay-card__memo">{intent.memo}</div> : null}

        <div className="pay-card__details">
          <div className="review__row">
            <span>{t("send.asset")}</span>
            <strong>{symbol}</strong>
          </div>
          {intent.orderId ? (
            <div className="review__row">
              <span>{t("pay.order")}</span>
              <strong className="mono">{intent.orderId}</strong>
            </div>
          ) : null}
          <div className="review__row">
            <span>{t("home.network")}</span>
            <strong>devnet</strong>
          </div>
        </div>

        {error ? (
          <div className="banner banner--error">
            <IconWarning size={16} />
            <span>{error}</span>
          </div>
        ) : null}

        {canPay ? (
          <Button
            variant="primary"
            size="md"
            className="btn--full"
            loading={busy}
            onClick={() => void payNow()}
          >
            {busy ? t("pay.paying") : t("pay.pay")}
          </Button>
        ) : intent.status === IntentStatus.INTENT_STATUS_PAID && isOwn ? (
          <>
            <div className="pay-card__note">
              <IconCheck size={17} />
              {t("pay.paidText")}
            </div>
            <div className="pay-card__actions">
              <Button variant="primary" size="md" onClick={() => setAction("settle")}>
                {t("pay.settle")}
              </Button>
              <Button variant="ghost" size="md" onClick={() => setAction("refund")}>
                {t("pay.refund")}
              </Button>
            </div>
          </>
        ) : intent.status === IntentStatus.INTENT_STATUS_OPEN && isOwn ? (
          <>
            <div className="pay-card__note">{t("pay.self")}</div>
            <Button variant="ghost" size="md" className="btn--full" onClick={() => setAction("cancel")}>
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

        <Button variant="ghost" size="sm" className="btn--full" onClick={() => navigate("/")}>
          {t("common.done")}
        </Button>
      </div>

      <Modal
        open={action !== null}
        onClose={() => setAction(null)}
        title={
          action === "settle"
            ? t("pay.settle")
            : action === "refund"
              ? t("pay.refund")
              : t("pay.cancel")
        }
        subtitle={
          action === "settle"
            ? t("pay.confirmSettle")
            : action === "refund"
              ? t("pay.confirmRefund")
              : t("pay.confirmCancel")
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setAction(null)} disabled={actionBusy}>
              {t("common.cancel")}
            </Button>
            <Button
              variant={action === "refund" || action === "cancel" ? "danger" : "primary"}
              loading={actionBusy}
              onClick={() => void runAction()}
            >
              {action === "settle"
                ? t("pay.settle")
                : action === "refund"
                  ? t("pay.refund")
                  : t("pay.cancel")}
            </Button>
          </>
        }
      >
        <div className="review">
          <div className="review__row">
            <span>{t("pay.amount")}</span>
            <strong>{amountLabel}</strong>
          </div>
          <div className="review__row">
            <span>{t("pay.memo")}</span>
            <strong>{intent.memo || "—"}</strong>
          </div>
        </div>
      </Modal>
    </div>
  );
}
