import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { PageHeader } from "../components/PageHeader.tsx";
import { IconRepeat, IconWarning } from "../components/icons.tsx";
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
        <PageHeader title={t("subscriptions.title")} />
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
    limit > 0n
      ? Math.min(100, Number((spentValue * 100n) / limit))
      : 0;
  const payeeName = nameForAddress(subscription.payee);
  const payee = payeeName ? `@${payeeName}` : shortAddress(subscription.payee);
  const nextAt = periodEndsAt(subscription);
  const status = displayStatus(subscription);
  const active = status === "active";
  // The chain expires mandates lazily; a lapsed mandate is still revocable so
  // it can stop counting toward the owner's quota.
  const revokable = subscription.status === "active";
  const amountLabel = `${formatBaseUnits(
    subscription.limit,
    subscription.decimals,
    lang,
  )} ${subscription.symbol}`;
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
      <PageHeader
        title={t("subscriptions.detailTitle")}
        actions={
          <span
            className={`badge ${
              active ? "badge--active" : "badge--muted"
            }`}
          >
            {statusLabel(status, t)}
          </span>
        }
      />

      <section className="subscription-hero">
        <div className="subscription-hero__payee">
          <span className="subscription-row__mark">
            <IconRepeat size={19} />
          </span>
          <span>
            <strong>
              {payeeName ? `@${payeeName}` : subscription.payee}
            </strong>
            {payeeName ? (
              <span className="mono">{subscription.payee}</span>
            ) : null}
          </span>
        </div>
        <div className="subscription-hero__amount">
          {amountLabel}
          <span>{everyLabel(subscription.periodSeconds, t)}</span>
        </div>
        {active ? (
          <div className="subscription-progress">
            <div className="subscription-progress__bar">
              <span style={{ width: `${progress}%` }} />
            </div>
            <div className="subscription-progress__meta">
              <span>
                {t("subscriptions.spent")}: {spentLabel}
              </span>
              <span>
                {t("subscriptions.limit")}: {amountLabel}
              </span>
            </div>
          </div>
        ) : null}
      </section>

      <section className="section section--flush">
        <div className="subscription-facts">
          <Fact
            label={t("subscriptions.nextCharge")}
            value={active ? nextLabel : "—"}
          />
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

      <section className="section">
        <div className="section__head">
          <h2 className="section__title">{t("subscriptions.chargesTitle")}</h2>
          <span className="section__meta">
            {subscription.chargeCount}
          </span>
        </div>
        {charges.length === 0 ? (
          <p className="hint">{t("subscriptions.noCharges")}</p>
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

      {revokable ? (
        <div className="subscription-revoke">
          {error ? (
            <div className="banner banner--error">
              <IconWarning size={16} />
              <span>{error}</span>
            </div>
          ) : null}
          {confirm ? (
            <>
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
            </>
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

function Fact({
  label,
  value,
  secondary,
  mono = false,
}: {
  label: string;
  value: string;
  secondary?: string;
  mono?: boolean;
}) {
  return (
    <div className="subscription-fact">
      <span className="subscription-fact__label">{label}</span>
      <span
        className={`subscription-fact__value ${mono ? "mono" : ""}`}
      >
        {value}
        {secondary ? (
          <span className="subscription-fact__secondary">{secondary}</span>
        ) : null}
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
      <span className="subscription-charge__mark">
        <IconRepeat size={15} />
      </span>
      <span className="subscription-charge__main">
        <span className="subscription-charge__date">
          {formatDateTime(
            new Date(charge.chargedAt * 1000).toISOString(),
            lang,
          )}
        </span>
      </span>
      <span className="subscription-charge__amount">
        −
        {formatBaseUnits(charge.amount, charge.decimals, lang)}{" "}
        {charge.symbol}
      </span>
    </div>
  );
}
