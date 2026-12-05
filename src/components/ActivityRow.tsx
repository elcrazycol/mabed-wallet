import { useNavigate } from "react-router-dom";

import { formatBaseUnits, relativeTime, shortAddress, subdenomOf } from "../core/format.ts";
import type { HistoryItem } from "../core/history.ts";
import type { Asset } from "../core/chain.ts";
import { useI18n } from "../i18n/index.tsx";
import { useWallet } from "../state/wallet.tsx";
import {
  IconArrowDownLeft,
  IconArrowUpRight,
  IconCheck,
  IconRequest,
  IconWarning,
} from "./icons.tsx";

function splitCoin(amount?: string): { base?: string; denom?: string } {
  if (!amount) return {};
  const match = /^([0-9]+)([a-zA-Z][a-zA-Z0-9/:._-]*)$/.exec(amount);
  return match ? { base: match[1], denom: match[2] } : {};
}

const outgoing: HistoryItem["kind"][] = ["sent", "intent_paid"];
const incoming: HistoryItem["kind"][] = ["received", "request_settled"];

export function ActivityRow({
  item,
  assets,
}: {
  item: HistoryItem;
  assets: Asset[];
}) {
  const { t, lang } = useI18n();
  const { address, nameForAddress } = useWallet();
  const navigate = useNavigate();

  const { base, denom } = splitCoin(item.amount);
  const asset = denom ? assets.find((value) => value.denom === denom) : undefined;
  const decimals = asset?.decimals ?? 6;
  const symbol = asset?.symbol ?? (denom ? subdenomOf(denom) : "");
  const amountLabel = base
    ? `${formatBaseUnits(base, decimals, lang)} ${symbol}`
    : "";

  const counterparty =
    item.counterparty === address
      ? t("activity.you")
      : nameForAddress(item.counterparty)
        ? `@${nameForAddress(item.counterparty)}`
        : item.counterparty
          ? shortAddress(item.counterparty)
          : t("activity.someone");

  let title = t("activity.transfer");
  switch (item.kind) {
    case "sent":
      title = t("activity.sentTo", { name: counterparty });
      break;
    case "received":
      title = t("activity.receivedFrom", { name: counterparty });
      break;
    case "request":
      title = t("activity.requestTitle");
      break;
    case "request_paid":
      title = t("activity.requestPaid");
      break;
    case "request_settled":
      title = t("activity.requestSettled");
      break;
    case "request_refunded":
      title = t("activity.requestRefunded");
      break;
    case "request_cancelled":
      title = t("activity.requestCancelled");
      break;
    case "request_expired":
      title = t("activity.requestExpired");
      break;
    case "intent_paid":
      title = t("activity.intentPaid");
      break;
  }

  const sign = outgoing.includes(item.kind)
    ? "−"
    : incoming.includes(item.kind)
      ? "+"
      : "";
  const failed =
    item.kind === "request_refunded" ||
    item.kind === "request_cancelled" ||
    item.kind === "request_expired";

  const icon = outgoing.includes(item.kind) ? (
    <IconArrowUpRight size={17} />
  ) : incoming.includes(item.kind) ? (
    <IconArrowDownLeft size={17} />
  ) : item.intentId ? (
    failed ? (
      <IconWarning size={17} />
    ) : (
      <IconRequest size={17} />
    )
  ) : (
    <IconCheck size={17} />
  );

  const time = relativeTime(item.blockTime, lang);

  const content = (
    <>
      <span className={`activity-row__icon activity-row__icon--${item.kind}`}>
        {icon}
      </span>
      <span className="activity-row__main">
        <span className="activity-row__title">{title}</span>
        <span className="activity-row__meta">
          {item.memo ? <span>{item.memo}</span> : null}
          <span>{time}</span>
        </span>
      </span>
      <span className="activity-row__right">
        {amountLabel ? (
          <span
            className={`activity-row__amount ${
              sign === "−" ? "is-out" : sign === "+" ? "is-in" : ""
            }`}
          >
            {sign}
            {amountLabel}
          </span>
        ) : null}
        {item.intentId ? <span className="activity-row__link">счёт</span> : null}
      </span>
    </>
  );

  if (item.intentId) {
    return (
      <button
        className="activity-row activity-row--button"
        onClick={() => navigate(`/pay/${encodeURIComponent(item.intentId!)}`)}
        type="button"
      >
        {content}
      </button>
    );
  }
  return <div className="activity-row">{content}</div>;
}
