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
        className="subscription-row"
        type="button"
        onClick={() => navigate(`/subscriptions/${subscription.id}`)}
      >
        <span className="subscription-row__main">
          <span className="subscription-row__name">{label}</span>
          <span className="subscription-row__meta">
            {everyLabel(subscription.periodSeconds, t)} ·{" "}
            {isActive ? expiry : statusLabel(status, t)}
          </span>
        </span>
        <span className="subscription-row__end">
          <span className="subscription-row__amount">{limit}</span>
          {next ? (
            <span className="subscription-row__next">{next}</span>
          ) : null}
        </span>
      </button>
    );
  };

  return (
    <div className="page page--narrow">
      <PageHeader
        title={t("subscriptions.title")}
        actions={
          <button
            className="text-link"
            type="button"
            onClick={() => navigate("/subscriptions/new")}
          >
            {t("subscriptions.add")}
          </button>
        }
      />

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
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate("/subscriptions/new")}
            >
              {t("subscriptions.emptyAction")}
            </Button>
          }
        />
      ) : (
        <>
          {active.length > 0 ? (
            <section className="section">
              <div className="section__head">
                <h2 className="section__title">{t("subscriptions.active")}</h2>
              </div>
              <div className="subscription-list">{active.map(row)}</div>
            </section>
          ) : null}
          {ended.length > 0 ? (
            <section className="section">
              <div className="section__head">
                <h2 className="section__title">{t("subscriptions.ended")}</h2>
              </div>
              <div className="subscription-list">{ended.map(row)}</div>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
