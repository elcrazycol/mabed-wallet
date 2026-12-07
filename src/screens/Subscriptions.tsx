import { useNavigate } from "react-router-dom";

import { PageHeader } from "../components/PageHeader.tsx";
import { IconWarning } from "../components/icons.tsx";
import { Button, EmptyState } from "../components/ui.tsx";
import { everyLabel, statusLabel } from "../components/subscriptionLabels.ts";
import {
  displayStatus,
  periodEndsAt,
  type SubscriptionView,
} from "../core/subscriptions.ts";
import { formatBaseUnits, formatDate, shortAddress } from "../core/format.ts";
import { useI18n } from "../i18n/index.tsx";
import { useWallet } from "../state/wallet.tsx";

export function Subscriptions() {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const { subscriptions, subscriptionsError, nameForAddress } = useWallet();

  const active = subscriptions.filter(
    (item) => displayStatus(item) === "active",
  );
  const ended = subscriptions.filter(
    (item) => displayStatus(item) !== "active",
  );

  const row = (subscription: SubscriptionView) => {
    const name = nameForAddress(subscription.payee);
    const label = name ? `@${name}` : shortAddress(subscription.payee);
    const limit = `${formatBaseUnits(subscription.limit, subscription.decimals, lang)} ${subscription.symbol}`;
    const status = displayStatus(subscription);
    const isActive = status === "active";
    const nextAt = periodEndsAt(subscription);
    const next =
      isActive && nextAt > 0
        ? nextAt <= Date.now() / 1000
          ? t("subscriptions.nextNow")
          : formatDate(new Date(nextAt * 1000).toISOString(), lang)
        : undefined;
    const expiry = subscription.expiresAt
      ? t("subscriptions.rowUntil", {
          date: formatDate(
            new Date(subscription.expiresAt * 1000).toISOString(),
            lang,
          ),
        })
      : t("subscriptions.noExpiry");

    return (
      <button
        key={subscription.id}
        className="subscription-card"
        type="button"
        onClick={() => navigate(`/subscriptions/${subscription.id}`)}
      >
        <span className="subscription-card__top">
          <span className="subscription-card__name">{label}</span>
          <span className="subscription-card__amount">{limit}</span>
        </span>
        <span className="subscription-card__bottom">
          <span className="subscription-card__meta">
            {everyLabel(subscription.periodSeconds, t)} ·{" "}
            {isActive ? expiry : statusLabel(status, t)}
          </span>
          {next ? (
            <span className="subscription-card__next">{next}</span>
          ) : null}
        </span>
      </button>
    );
  };

  return (
    <div className="page page--narrow">
      <PageHeader title={t("subscriptions.title")} />

      {subscriptionsError ? (
        <div className="banner banner--muted">
          <IconWarning size={16} />
          <span>{t("subscriptions.loadError")}</span>
        </div>
      ) : null}

      {subscriptions.length === 0 ? (
        <EmptyState
          title={t("subscriptions.emptyTitle")}
          text={t("subscriptions.emptyText")}
        />
      ) : (
        <>
          {active.length > 0 ? (
            <section className="section">
              <div className="section__head">
                <h2 className="section__title">{t("subscriptions.active")}</h2>
              </div>
              <div className="send-form">{active.map(row)}</div>
            </section>
          ) : null}
          {ended.length > 0 ? (
            <section className="section">
              <div className="section__head">
                <h2 className="section__title">{t("subscriptions.ended")}</h2>
              </div>
              <div className="send-form">{ended.map(row)}</div>
            </section>
          ) : null}
        </>
      )}

      <Button
        variant="ghost"
        size="md"
        className="btn--full request-create"
        onClick={() => navigate("/subscriptions/new")}
      >
        {t("subscriptions.create")}
      </Button>
    </div>
  );
}
