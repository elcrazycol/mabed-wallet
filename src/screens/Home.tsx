import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { ActivityRow } from "../components/ActivityRow.tsx";
import { AssetRow } from "../components/AssetRow.tsx";
import { DraggableCard } from "../components/DraggableCard.tsx";
import { HistorySheet } from "../components/HistorySheet.tsx";
import {
  IconChevron,
  IconHistory,
  IconPlus,
  IconReceive,
  IconRequest,
  IconSend,
  IconWarning,
} from "../components/icons.tsx";
import { Button, EmptyState } from "../components/ui.tsx";
import { formatBaseUnits, formatDateTime } from "../core/format.ts";
import type { HistoryItem } from "../core/history.ts";
import { useI18n } from "../i18n/index.tsx";
import { useWallet } from "../state/wallet.tsx";

function assetCountLabel(count: number, lang: "ru" | "en"): string {
  if (lang === "en") return `${count} ${count === 1 ? "asset" : "assets"}`;
  if (count === 1) return "1 актив";
  if (count >= 2 && count <= 4) return `${count} актива`;
  return `${count} активов`;
}

export function Home() {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [swipeIntent, setSwipeIntent] = useState<"up" | "down" | null>(null);
  const [selected, setSelected] = useState<HistoryItem>();
  const {
    name,
    assets,
    primary,
    history,
    historyDegraded,
    recoveryReady,
    pendingRecovery,
    cancelPendingRecovery,
  } = useWallet();
  const [cancelling, setCancelling] = useState(false);

  const recent = history.slice(0, 6);
  const notice = !name
    ? {
        title: t("people.ownName"),
        text: "Выберите имя, чтобы получать переводы без длинного адреса.",
        action: t("people.claim"),
        to: "/people",
        icon: <IconPlus size={19} />,
      }
    : !recoveryReady
      ? {
          title: t("recovery.banner"),
          text: "Один файл и пароль. Без них доступ с нового устройства не вернуть.",
          action: t("home.recoveryAction"),
          to: "/settings/recovery",
          icon: <IconWarning size={19} />,
        }
      : undefined;

  return (
    <div className="page home">
      <DraggableCard
        label={t("home.balance")}
        onIntentChange={setSwipeIntent}
        onSwipeUp={() => navigate("/send")}
        onSwipeDown={() => navigate("/receive")}
      >
        <div className="hero__amount">
          {primary ? formatBaseUnits(primary.amount, primary.decimals, lang) : "0"}
          <span>{primary?.symbol ?? "MBD"}</span>
        </div>
        <div className="hero__meta">{assetCountLabel(assets.length, lang)}</div>
      </DraggableCard>

      <nav className="quick-actions" aria-label={t("home.yourMoney")}>
        <button
          className={`quick-action ${swipeIntent === "up" ? "is-target" : ""}`}
          onClick={() => navigate("/send")}
        >
          <span className="quick-action__icon">
            <IconSend size={22} />
          </span>
          <span>{t("actions.send")}</span>
        </button>
        <button
          className={`quick-action ${swipeIntent === "down" ? "is-target" : ""}`}
          onClick={() => navigate("/receive")}
        >
          <span className="quick-action__icon">
            <IconReceive size={22} />
          </span>
          <span>{t("actions.receive")}</span>
        </button>
        <button className="quick-action" onClick={() => navigate("/request")}>
          <span className="quick-action__icon">
            <IconRequest size={22} />
          </span>
          <span>{t("actions.request")}</span>
        </button>
        <button className="quick-action" onClick={() => navigate("/activity")}>
          <span className="quick-action__icon">
            <IconHistory size={22} />
          </span>
          <span>{t("activity.title")}</span>
        </button>
      </nav>

      {pendingRecovery ? (
        <div className="notice notice--alert">
          <span className="notice__icon">
            <IconWarning size={19} />
          </span>
          <span className="notice__text">
            <strong>{t("recovery.pendingTitle")}</strong>
            <span>
              {t("recovery.pendingText", {
                date: formatDateTime(
                  new Date(pendingRecovery.executeAfter * 1000).toISOString(),
                  lang,
                ),
              })}
            </span>
          </span>
          <button
            className="notice__action"
            disabled={cancelling}
            onClick={async () => {
              setCancelling(true);
              try {
                await cancelPendingRecovery();
              } finally {
                setCancelling(false);
              }
            }}
          >
            {t("recovery.pendingCancel")}
            <IconChevron size={15} />
          </button>
        </div>
      ) : null}

      {notice ? (
        <button className="notice" onClick={() => navigate(notice.to)}>
          <span className="notice__icon">{notice.icon}</span>
          <span className="notice__text">
            <strong>{notice.title}</strong>
            <span>{notice.text}</span>
          </span>
          <span className="notice__action">
            {notice.action}
            <IconChevron size={15} />
          </span>
        </button>
      ) : null}

      <section className="section">
        <div className="section__head">
          <h2 className="section__title">{t("home.assets")}</h2>
          <span className="section__meta">{assetCountLabel(assets.length, lang)}</span>
        </div>
        {assets.length === 0 ? (
          <EmptyState
            title={t("home.noAssets")}
            text={t("send.noAssets")}
            action={
              <Button variant="secondary" size="sm" onClick={() => navigate("/receive")}>
                {t("actions.receive")}
              </Button>
            }
          />
        ) : (
          <div className="asset-list">
            {assets.map((asset) => (
              <AssetRow
                key={asset.denom}
                asset={asset}
                lang={lang}
                onClick={() =>
                  navigate(`/send?denom=${encodeURIComponent(asset.denom)}`)
                }
              />
            ))}
          </div>
        )}
      </section>

      <section className="section">
        <div className="section__head">
          <h2 className="section__title">{t("home.recent")}</h2>
          {history.length > 0 ? (
            <button className="text-link" onClick={() => navigate("/activity")}>
              {t("home.seeAll")}
            </button>
          ) : null}
        </div>
        {historyDegraded ? (
          <div className="inline-warning">
            <IconWarning size={16} />
            <span>{t("home.historyUnavailable")}</span>
          </div>
        ) : null}
        {recent.length === 0 ? (
          <EmptyState
            title={t("home.noActivity")}
            action={
              <Button variant="secondary" size="sm" onClick={() => navigate("/send")}>
                {t("actions.send")}
              </Button>
            }
          />
        ) : (
          <div className="history__list">
            {recent.map((item) => (
              <ActivityRow
                key={item.id}
                item={item}
                assets={assets}
                onOpen={setSelected}
              />
            ))}
          </div>
        )}
      </section>

      {selected ? (
        <HistorySheet
          item={selected}
          assets={assets}
          onClose={() => setSelected(undefined)}
        />
      ) : null}
    </div>
  );
}
