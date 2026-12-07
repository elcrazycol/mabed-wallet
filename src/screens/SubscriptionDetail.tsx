import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { IconWarning } from "../components/icons.tsx";
import { Button, Spinner } from "../components/ui.tsx";
import { everyLabel, statusLabel } from "../components/subscriptionLabels.ts";
import {
  displayStatus,
  effectiveSpent,
  periodEndsAt,
  type SubscriptionChargeView,
} from "../core/subscriptions.ts";
import {
  formatBaseUnits,
  formatDate,
  formatDateTime,
  shortAddress,
} from "../core/format.ts";
import { humanizeError } from "../core/errors.ts";
import { useI18n } from "../i18n/index.tsx";
import { useToast } from "../state/toast.tsx";
import { useWallet } from "../state/wallet.tsx";

export function SubscriptionDetail() {
  const { t, lang } = useI18n();
  const toast = useToast();
  const navigate = useNavigate();
  const { id = "" } = useParams();
  const {
    subscriptions,
    subscriptionCharges,
    loading,
    nameForAddress,
    revokeSubscription,
  } = useWallet();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const subscription = subscriptions.find((item) => item.id === id);

  if (!subscription) {
    return (
      <div className="page page--narrow">
        {loading ? (
          <div className="subscription-loading">
            <Spinner size={20} />
          </div>
        ) : (
          <>
            <p className="hint">{t("subscriptions.notFound")}</p>
            <Button
              variant="ghost"
              size="md"
              className="btn--full"
              onClick={() => navigate("/subscriptions")}
            >
              {t("subscriptions.title")}
            </Button>
          </>
        )}
      </div>
    );
  }

  const charges = subscriptionCharges[subscription.id] ?? [];
  const spent = effectiveSpent(subscription);
  const limit = BigInt(subscription.limit || "0");
  const spentValue = BigInt(spent || "0");
  const progress =
    limit > 0n ? Math.min(100, Number((spentValue * 100n) / limit)) : 0;
  const payeeName = nameForAddress(subscription.payee);
  const label = payeeName
    ? `@${payeeName}`
    : shortAddress(subscription.payee);
  const nextAt = periodEndsAt(subscription);
  const status = displayStatus(subscription);
  const active = status === "active";
  // The chain expires mandates lazily; a lapsed mandate is still revocable so
  // it can stop counting toward the owner's quota.
  const revokable = subscription.status === "active";
  const amount = formatBaseUnits(
    subscription.limit,
    subscription.decimals,
    lang,
  );
  const spentLabel = `${formatBaseUnits(
    spentValue.toString(),
    subscription.decimals,
    lang,
  )} ${subscription.symbol}`;
  const totalLabel = `${formatBaseUnits(
    subscription.totalSpent,
    subscription.decimals,
    lang,
  )} ${subscription.symbol}`;

  const nextLabel = nextAt
    ? nextAt <= Date.now() / 1000
      ? t("subscriptions.nextNow")
      : formatDateTime(new Date(nextAt * 1000).toISOString(), lang)
    : "—";

  const revoke = async () => {
    setBusy(true);
    setError(undefined);
    try {
      await revokeSubscription(subscription.id);
      setConfirm(false);
      toast.show(t("subscriptions.revokedToast"), "success");
    } catch (cause) {
      setError(humanizeError(cause, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page page--narrow subscription-detail">
      <div className="send-form">
        <section className="subscription-island">
        <div className="subscription-island__head">
          <span className="send-island__label">
            {t("subscriptions.payee")}
          </span>
          {!active ? (
            <span className={`subscription-status is-${status}`}>
              {statusLabel(status, t)}
            </span>
          ) : null}
        </div>
        <span className="subscription-payee">{label}</span>
        <span className="subscription-address mono">
          {subscription.payee}
        </span>
      </section>

      <section className="subscription-island subscription-island--amount">
        <span className="send-island__label">
          {t("subscriptions.amount")}
        </span>
        <div className="subscription-amount-row">
          <div className="subscription-amount-main">
            <div className="subscription-amount">
              {amount}
              <span>{subscription.symbol}</span>
            </div>
            <span className="subscription-every">
              {everyLabel(subscription.periodSeconds, t)}
            </span>
            {active ? (
              <span className="subscription-spent">
                {t("subscriptions.spentPeriod", { amount: spentLabel })}
              </span>
            ) : null}
          </div>
          {active ? <SpendRing percent={progress} /> : null}
        </div>
      </section>

      <section className="subscription-island">
        <span className="send-island__label">
          {t("subscriptions.details")}
        </span>
        <div className="subscription-facts">
          {active ? (
            <Fact label={t("subscriptions.nextCharge")} value={nextLabel} />
          ) : null}
          <Fact
            label={t("subscriptions.until")}
            value={
              subscription.expiresAt
                ? formatDate(
                    new Date(subscription.expiresAt * 1000).toISOString(),
                    lang,
                  )
                : t("subscriptions.noExpiry")
            }
          />
          <Fact label={t("subscriptions.totalSpent")} value={totalLabel} />
          <Fact
            label={t("subscriptions.chargeCountLabel")}
            value={String(subscription.chargeCount)}
          />
          <Fact
            label={t("subscriptions.createdAt")}
            value={formatDate(
              new Date(subscription.createdAt * 1000).toISOString(),
              lang,
            )}
          />
          {subscription.memo ? (
            <Fact label={t("subscriptions.memo")} value={subscription.memo} />
          ) : null}
          <Fact
            label={t("subscriptions.orderId")}
            value={subscription.orderId}
            mono
          />
        </div>
      </section>

      <section className="subscription-island">
        <span className="send-island__label">
          {t("subscriptions.chargesTitle")}
        </span>
        {charges.length === 0 ? (
          <p className="subscription-empty">{t("subscriptions.noCharges")}</p>
        ) : (
          <div className="subscription-charges">
            {charges.map((charge) => (
              <ChargeRow
                key={`${charge.id}-${charge.height}`}
                charge={charge}
                lang={lang}
              />
            ))}
          </div>
        )}
      </section>
      </div>

      {revokable ? (
        <div className="subscription-revoke">
          {error ? (
            <div className="banner banner--error">
              <IconWarning size={16} />
              <span>{error}</span>
            </div>
          ) : null}
          {confirm ? (
            <div className="subscription-island">
              <p className="hint">{t("subscriptions.revokeConfirm")}</p>
              <div className="subscription-revoke__actions">
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => setConfirm(false)}
                >
                  {t("common.cancel")}
                </Button>
                <Button
                  variant="danger"
                  size="md"
                  loading={busy}
                  onClick={() => void revoke()}
                >
                  {t("subscriptions.revoke")}
                </Button>
              </div>
            </div>
          ) : (
            <button
              className="text-link text-link--danger"
              type="button"
              onClick={() => setConfirm(true)}
            >
              {t("subscriptions.revoke")}
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}

function SpendRing({ percent }: { percent: number }) {
  const size = 64;
  const stroke = 5;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const value = Math.max(0, Math.min(100, percent));
  const offset = circumference * (1 - value / 100);
  // Green while there is room, amber past half, red at the edge.
  const color =
    value <= 50
      ? "var(--positive)"
      : value <= 75
        ? `color-mix(in oklab, var(--positive) ${100 - ((value - 50) / 25) * 100}%, var(--warning) ${((value - 50) / 25) * 100}%)`
        : `color-mix(in oklab, var(--warning) ${100 - ((value - 75) / 25) * 100}%, var(--negative) ${((value - 75) / 25) * 100}%)`;
  return (
    <span className="subscription-ring" aria-hidden="true">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          className="subscription-ring__track"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
        />
        <circle
          className="subscription-ring__value-arc"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ stroke: color }}
        />
      </svg>
      <span className="subscription-ring__label">{Math.round(value)}%</span>
    </span>
  );
}

function Fact({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="subscription-fact">
      <span className="subscription-fact__label">{label}</span>
      <span className={`subscription-fact__value ${mono ? "mono" : ""}`}>
        {value}
      </span>
    </div>
  );
}

function ChargeRow({
  charge,
  lang,
}: {
  charge: SubscriptionChargeView;
  lang: "ru" | "en";
}) {
  return (
    <div className="subscription-charge">
      <span className="subscription-charge__date">
        {formatDateTime(new Date(charge.chargedAt * 1000).toISOString(), lang)}
      </span>
      <span className="subscription-charge__amount">
        −{formatBaseUnits(charge.amount, charge.decimals, lang)}{" "}
        {charge.symbol}
      </span>
    </div>
  );
}
