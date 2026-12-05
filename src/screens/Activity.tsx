import { useMemo, useState } from "react";

import { ActivityRow } from "../components/ActivityRow.tsx";
import { PageHeader } from "../components/PageHeader.tsx";
import { IconRefresh, IconWarning } from "../components/icons.tsx";
import { Button, EmptyState, Spinner } from "../components/ui.tsx";
import { formatDate } from "../core/format.ts";
import type { HistoryItem } from "../core/history.ts";
import { useI18n } from "../i18n/index.tsx";
import { useWallet } from "../state/wallet.tsx";

type Filter = "all" | "in" | "out" | "requests";

const incoming: HistoryItem["kind"][] = ["received", "request_settled"];
const outgoing: HistoryItem["kind"][] = ["sent", "intent_paid"];

export function Activity() {
  const { t, lang } = useI18n();
  const { assets, history, historyDegraded, refresh, loading } = useWallet();
  const [filter, setFilter] = useState<Filter>("all");

  const filtered = useMemo(() => {
    if (filter === "all") return history;
    if (filter === "in") return history.filter((item) => incoming.includes(item.kind));
    if (filter === "out") return history.filter((item) => outgoing.includes(item.kind));
    return history.filter((item) => item.intentId);
  }, [filter, history]);

  const groups = useMemo(() => {
    const map = new Map<string, HistoryItem[]>();
    for (const item of filtered) {
      const key = formatDate(item.blockTime, lang);
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
    return [...map.entries()];
  }, [filtered, lang]);

  return (
    <div className="page">
      <PageHeader
        title={t("activity.title")}
        subtitle={t("activity.subtitle")}
        actions={
          <button
            className="icon-btn"
            onClick={() => void refresh()}
            aria-label={t("home.refresh")}
          >
            {loading ? <Spinner size={17} /> : <IconRefresh size={18} />}
          </button>
        }
      />

      <div className="segmented segmented--four">
        {(
          [
            ["all", t("common.all")],
            ["in", t("activity.in")],
            ["out", t("activity.out")],
            ["requests", t("activity.requests")],
          ] as [Filter, string][]
        ).map(([value, label]) => (
          <button
            key={value}
            className={`segmented__item ${filter === value ? "is-active" : ""}`}
            onClick={() => setFilter(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {historyDegraded ? (
        <div className="banner banner--muted">
          <IconWarning size={16} />
          <span>{t("activity.degraded")}</span>
        </div>
      ) : null}

      {filtered.length === 0 ? (
        <EmptyState title={t("activity.empty")} />
      ) : (
        <div className="history">
          {groups.map(([date, items]) => (
            <section className="history__group" key={date}>
              <h2 className="history__date">{date}</h2>
              <div className="list list--activity">
                {items.map((item) => (
                  <ActivityRow key={item.id} item={item} assets={assets} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
