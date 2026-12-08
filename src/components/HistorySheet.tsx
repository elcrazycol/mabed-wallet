import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";

import type { Asset, TxFeeInfo } from "../core/chain.ts";
import {
  formatBaseUnits,
  formatDateTime,
  shortAddress,
  subdenomOf,
} from "../core/format.ts";
import type { HistoryItem } from "../core/history.ts";
import { shareText } from "../core/links.ts";
import { useI18n } from "../i18n/index.tsx";
import { useToast } from "../state/toast.tsx";
import { useWallet } from "../state/wallet.tsx";
import {
  IconArrowDownLeft,
  IconArrowUpRight,
  IconBack,
  IconCheck,
  IconRepeat,
  IconRequest,
  IconShare,
  IconWarning,
} from "./icons.tsx";

const outgoing: HistoryItem["kind"][] = ["sent", "intent_paid"];
const incoming: HistoryItem["kind"][] = ["received", "request_settled"];

function splitCoin(amount?: string): { base?: string; denom?: string } {
  if (!amount) return {};
  const match = /^([0-9]+)([a-zA-Z][a-zA-Z0-9/:._-]*)$/.exec(amount);
  return match ? { base: match[1], denom: match[2] } : {};
}

function peekHeight(): number {
  return Math.min(350, Math.max(300, window.innerHeight * 0.43));
}

function fullHeight(): number {
  return window.innerHeight;
}

export function HistorySheet({
  item,
  assets,
  onClose,
}: {
  item: HistoryItem;
  assets: Asset[];
  onClose(): void;
}) {
  const { t, lang } = useI18n();
  const { address, nameForAddress, loadTxFee } = useWallet();
  const toast = useToast();
  const navigate = useNavigate();
  const [height, setHeight] = useState(peekHeight);
  const [dragging, setDragging] = useState(false);
  const [closing, setClosing] = useState(false);
  const [txFee, setTxFee] = useState<TxFeeInfo | null>();
  const heightRef = useRef(height);
  const dragRef = useRef({ startY: 0, startHeight: 0, moved: 0 });
  const bodyRef = useRef<HTMLDivElement>(null);
  const closingRef = useRef(false);
  const closeTimerRef = useRef<number | undefined>(undefined);

  const peek = peekHeight();
  const full = fullHeight();
  const expanded = height >= full - 2;

  const close = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    closeTimerRef.current = window.setTimeout(onClose, 280);
  };
  const showDetails = height > peek + 40;

  useEffect(() => {
    heightRef.current = height;
  }, [height]);

  useEffect(() => {
    if (!item.txHash || !outgoing.includes(item.kind)) {
      setTxFee(null);
      return;
    }
    let cancelled = false;
    setTxFee(undefined);
    loadTxFee(item.txHash)
      .then((next) => {
        if (!cancelled) setTxFee(next ?? null);
      })
      .catch(() => {
        if (!cancelled) setTxFee(null);
      });
    return () => {
      cancelled = true;
    };
  }, [item.txHash, item.kind, loadTxFee]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onClose]);

  useEffect(() => {
    const onResize = () => {
      setHeight((current) => Math.min(current, fullHeight()));
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const setSheetHeight = (next: number) => {
    heightRef.current = next;
    setHeight(next);
  };

  const toggle = () => {
    const next = heightRef.current >= fullHeight() - 2 ? peekHeight() : fullHeight();
    setSheetHeight(next);
    if (next >= fullHeight() - 2) {
      window.setTimeout(() => bodyRef.current?.scrollTo({ top: 0 }), 260);
    }
  };

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Best-effort for synthetic events.
    }
    dragRef.current = {
      startY: event.clientY,
      startHeight: heightRef.current,
      moved: 0,
    };
    setDragging(true);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    const delta = dragRef.current.startY - event.clientY;
    dragRef.current.moved = Math.max(dragRef.current.moved, Math.abs(delta));
    const next = Math.min(full, Math.max(140, dragRef.current.startHeight + delta));
    setSheetHeight(next);
  };

  const onPointerUp = () => {
    setDragging(false);
    if (dragRef.current.moved < 6) {
      toggle();
      return;
    }
    if (heightRef.current < peek * 0.78) {
      close();
      return;
    }
    const next = heightRef.current > (peek + full) / 2 ? full : peek;
    setSheetHeight(next);
    if (next === full) {
      window.setTimeout(() => bodyRef.current?.scrollTo({ top: 0 }), 260);
    }
  };

  const { base, denom } = splitCoin(item.amount);
  const asset = denom ? assets.find((value) => value.denom === denom) : undefined;
  const decimals = asset?.decimals ?? 6;
  const symbol = asset?.symbol ?? (denom ? subdenomOf(denom) : "");
  const amountLabel = base
    ? `${formatBaseUnits(base, decimals, lang)} ${symbol}`.trim()
    : "";

  const isOut = outgoing.includes(item.kind);
  const isIn = incoming.includes(item.kind);
  const sign = isOut ? "−" : isIn ? "+" : "";
  const failed =
    item.kind === "request_refunded" ||
    item.kind === "request_cancelled" ||
    item.kind === "request_expired";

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

  const icon = isOut ? (
    <IconArrowUpRight size={24} />
  ) : isIn ? (
    <IconArrowDownLeft size={24} />
  ) : item.intentId ? (
    failed ? (
      <IconWarning size={24} />
    ) : (
      <IconRequest size={24} />
    )
  ) : (
    <IconCheck size={24} />
  );

  const canRepeat =
    !item.intentId &&
    Boolean(item.counterparty) &&
    Boolean(base && denom) &&
    (item.kind === "sent" || item.kind === "received");
  const humanAmount =
    base && denom ? formatBaseUnits(base, decimals, "en").replace(/\s/g, "") : "";

  const repeat = () => {
    if (!item.counterparty || !denom) return;
    navigate(
      `/send?to=${encodeURIComponent(item.counterparty)}&amount=${encodeURIComponent(
        humanAmount,
      )}&denom=${encodeURIComponent(denom)}`,
    );
    onClose();
  };

  const share = async () => {
    const text = [title, amountLabel, formatDateTime(item.blockTime, lang)]
      .filter(Boolean)
      .join(" · ");
    try {
      const result = await shareText(t("activity.share"), text);
      if (result === "copied") toast.show(t("activity.copied"), "success");
    } catch {
      toast.show(t("errors.generic"), "error");
    }
  };

  const partyLabel = isOut
    ? t("activity.recipient")
    : isIn
      ? t("activity.sender")
      : t("activity.counterparty");

  const dateLabel = formatDateTime(item.blockTime, lang);
  const feeAsset = txFee?.amount[0]
    ? assets.find((value) => value.denom === txFee.amount[0].denom)
    : undefined;
  const feeDecimals = feeAsset?.decimals ?? 6;
  const feeSymbol =
    feeAsset?.symbol ??
    (txFee?.amount[0]?.denom === "umbd"
      ? "MBD"
      : subdenomOf(txFee?.amount[0]?.denom ?? ""));
  const feeLabel = txFee?.amount.length
    ? txFee.amount
        .map(
          (coin) =>
            `${formatBaseUnits(coin.amount, feeDecimals, lang)} ${feeSymbol}`,
        )
        .join(" + ")
    : "";
  const feeSponsor = txFee?.granter
    ? nameForAddress(txFee.granter)
      ? `@${nameForAddress(txFee.granter)}`
      : shortAddress(txFee.granter)
    : "";

  return createPortal(
    <div
      className={`tx-backdrop ${closing ? "is-closing" : ""}`}
      onPointerDown={close}
    >
      <div
        className={`tx-sheet ${dragging ? "is-dragging" : ""} ${
          expanded ? "is-expanded" : ""
        } ${closing ? "is-closing" : ""}`}
        style={{ height }}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onPointerDown={(event) => event.stopPropagation()}
      >
        <div
          className="tx-sheet__handle"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <span className="tx-sheet__grabber" />
        </div>

        {expanded && !closing ? (
          <button
            className="back-arrow tx-sheet__close is-back"
            type="button"
            aria-label={t("common.back")}
            onClick={() => setSheetHeight(peek)}
          >
            <IconBack size={22} />
          </button>
        ) : null}

        <div className="tx-sheet__body" ref={bodyRef}>
          <div className="tx-hero">
            <span
              className={`tx-hero__icon ${
                isIn ? "is-in" : isOut ? "is-out" : "is-request"
              }`}
            >
              {icon}
            </span>
            {amountLabel ? (
              <div className={`tx-hero__amount ${isIn ? "is-in" : ""}`}>
                {sign}
                {amountLabel}
              </div>
            ) : null}
            <div className="tx-hero__title">{title}</div>
            {item.memo ? <div className="tx-hero__memo">{item.memo}</div> : null}
          </div>

          <div className="tx-actions">
            {canRepeat ? (
              <button className="tx-action" type="button" onClick={repeat}>
                <span className="tx-action__icon">
                  <IconRepeat size={18} />
                </span>
                <span>{t("activity.repeat")}</span>
              </button>
            ) : null}
            {item.intentId ? (
              <button
                className="tx-action"
                type="button"
                onClick={() => {
                  navigate(`/pay/${encodeURIComponent(item.intentId!)}`);
                  onClose();
                }}
              >
                <span className="tx-action__icon">
                  <IconRequest size={18} />
                </span>
                <span>{t("activity.openIntent")}</span>
              </button>
            ) : null}
            <button className="tx-action" type="button" onClick={() => void share()}>
              <span className="tx-action__icon">
                <IconShare size={18} />
              </span>
              <span>{t("activity.share")}</span>
            </button>
          </div>

          {showDetails && item.counterparty ? (
            <div className="tx-party">
              <span className="tx-party__label">{partyLabel}</span>
              {nameForAddress(item.counterparty) ? (
                <span className="tx-party__name">
                  @{nameForAddress(item.counterparty)}
                </span>
              ) : null}
              <strong className="tx-party__address mono">
                {item.counterparty}
              </strong>
            </div>
          ) : null}

          {showDetails ? (
          <div className="tx-details">
            {amountLabel ? (
              <div className="tx-detail">
                <span>{t("pay.amount")}</span>
                <strong>{amountLabel}</strong>
              </div>
            ) : null}
            {isOut && item.txHash ? (
              <div className="tx-detail">
                <span>
                  {t("fee.network")}
                  {txFee?.granter && feeSponsor ? (
                    <small className="tx-detail__note">
                      {t("fee.paidBy", { sponsor: feeSponsor })}
                    </small>
                  ) : null}
                </span>
                <strong>
                  {txFee === undefined ? "…" : feeLabel || "—"}
                </strong>
              </div>
            ) : null}
            <div className="tx-detail">
              <span>{t("activity.date")}</span>
              <strong>{dateLabel}</strong>
            </div>
            {item.memo ? (
              <div className="tx-detail">
                <span>{t("pay.memo")}</span>
                <strong>{item.memo}</strong>
              </div>
            ) : null}
            {item.orderId ? (
              <div className="tx-detail">
                <span>{t("pay.order")}</span>
                <strong className="mono">{item.orderId}</strong>
              </div>
            ) : null}
            <div className="tx-detail">
              <span>{t("activity.block")}</span>
              <strong>{item.height}</strong>
            </div>
            <div className="tx-detail">
              <span>{t("activity.id")}</span>
              <strong className="mono">{item.id}</strong>
            </div>
          </div>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}
