import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { PageHeader } from "../components/PageHeader.tsx";
import { IconChevron, IconPlus, IconRefresh, IconRepeat, IconWarning } from "../components/icons.tsx";
import { Button, EmptyState, Spinner } from "../components/ui.tsx";
import {
  everyLabel,
  statusLabel,
} from "../components/subscriptionLabels.ts";
import {
  displayStatus,
  periodEndsAt,
  type SubscriptionView,
} from "../core/subscriptions.ts";
import { formatBaseUnits, formatDate } from "../core/format.ts";
import { useI18n } from "../i18n/index.tsx";
import { useWallet } from "../state/wallet.tsx";

export function Subscriptions() {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const {
    subscriptions,
    subscriptionsError,
    refreshSubscriptions,
    nameForAddress,
  } = useWallet();
  const [refreshing, setRefreshing] = useState(false);

  const active = subscriptions.filter(
    (item) => displayStatus(item) === "active",
  );
  const ended = subscriptions.filter(
    (item) => displayStatus(item) !== "active",
  );

  const refresh = async () => {
    setRefreshing(true);
    try {
      await refreshSubscriptions();
    } finally {
      setRefreshing(false);
    }
  };

  const row = (subscription: SubscriptionView) => {
    const name = nameForAddress(subscription.payee);
    const label = name ? `@${name}` : subscription.payee;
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
        <span className="subscription-row__mark">
          <IconRepeat size={19} />
        </span>
        <span className="subscription-row__main">
          <span className="subscription-row__name">{label}</span>
          <span className="subscription-row__meta">
            {limit} · {everyLabel(subscription.periodSeconds, t)}
          </span>
          <span className="subscription-row__meta">{expiry}</span>
        </span>
        <span className="subscription-row__end">
          {next ? (
            <span className="subscription-row__next">
              <span>{t("subscriptions.nextShort")}</span>
              {next}
            </span>
          ) : (
            <span className="badge badge--muted">
              {statusLabel(status, t)}
            </span>
          )}
          <IconChevron size={16} />
        </span>
      </button>
    );
  };

  return (
    <div className="page page--narrow">
      <PageHeader
        title={t("subscriptions.title")}
        actions={
          <div className="subscription-head-actions">
            <button
              className="activity-refresh"
              type="button"
              onClick={() => void refresh()}
              aria-label={t("home.refresh")}
            >
              {refreshing ? <Spinner size={17} /> : <IconRefresh size={18} />}
            </button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate("/subscriptions/new")}
            >
              <IconPlus size={15} />
              {t("subscriptions.new")}
            </Button>
          </div>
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
