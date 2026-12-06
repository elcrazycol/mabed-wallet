import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { PageHeader } from "../components/PageHeader.tsx";
import { IconCheck } from "../components/icons.tsx";
import { Button, EmptyState, Spinner } from "../components/ui.tsx";
import { addressFromBytes, addressToBytes, type NameInfo } from "@mabed/sdk";
import { formatBaseUnits, parseAmount, shortAddress } from "../core/format.ts";
import { humanizeError } from "../core/errors.ts";
import {
  readSendFormDraft,
  saveSendFormDraft,
  type SendFormDraft,
  type SendReviewDraft,
} from "../core/sendDraft.ts";
import { useI18n } from "../i18n/index.tsx";
import { useWallet } from "../state/wallet.tsx";

const addressPattern = /^mbd1[a-z0-9]{20,}$/;

/** Keeps digits and one decimal separator, and limits the fractional part. */
function sanitizeAmount(value: string, decimals: number, separator = "."): string {
  let clean = value
    .replace(/\s/g, "")
    .replace(/,/g, ".")
    .replace(/[^\d.]/g, "");
  const dot = clean.indexOf(".");
  if (dot !== -1) {
    clean = `${clean.slice(0, dot + 1)}${clean.slice(dot + 1).replace(/\./g, "")}`;
  }
  const [whole = "", fraction = ""] = clean.split(".");
  const limited = fraction.slice(0, decimals);
  if (dot === -1) return whole;
  return `${whole || "0"}${separator}${limited}`;
}

export function Send() {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { address, assets, resolveInput } = useWallet();

  const [initial] = useState<SendFormDraft | undefined>(() => {
    if (params.toString()) {
      return {
        recipient: params.get("to") ?? "",
        amount: params.get("amount") ?? "",
        denom: params.get("denom") ?? "",
        memo: params.get("memo") ?? "",
      };
    }
    return readSendFormDraft();
  });

  const [recipient, setRecipient] = useState(initial?.recipient ?? "");
  const [resolved, setResolved] = useState<NameInfo>();
  const [resolving, setResolving] = useState(false);
  const [recipientError, setRecipientError] = useState<string>();
  const [addressOk, setAddressOk] = useState(false);
  const [amount, setAmount] = useState(initial?.amount ?? "");
  const [denom, setDenom] = useState(initial?.denom ?? assets[0]?.denom ?? "umbd");
  const [memo, setMemo] = useState(initial?.memo ?? "");

  const asset = assets.find((value) => value.denom === denom) ?? assets[0];

  useEffect(() => {
    if (assets.length > 0 && !assets.some((value) => value.denom === denom)) {
      setDenom(assets[0].denom);
    }
  }, [assets, denom]);

  useEffect(() => {
    const clean = recipient.trim();
    setResolved(undefined);
    setAddressOk(false);
    setRecipientError(undefined);
    setResolving(false);

    if (!clean || clean === "@") return;

    if (clean.startsWith("@")) {
      if (clean.length < 4) return;
      let cancelled = false;
      setResolving(true);
      const timer = window.setTimeout(async () => {
        try {
          const found = await resolveInput(clean);
          if (cancelled) return;
          if (!found) {
            setRecipientError(t("send.nameNotFound"));
            return;
          }
          if (addressFromBytes(found.owner) === address) {
            setRecipientError(t("send.self"));
            return;
          }
          setResolved(found);
        } catch (cause) {
          if (!cancelled) setRecipientError(humanizeError(cause, t));
        } finally {
          if (!cancelled) setResolving(false);
        }
      }, 350);
      return () => {
        cancelled = true;
        window.clearTimeout(timer);
      };
    }

    if (!clean.startsWith("mbd1")) {
      if ("mbd1".startsWith(clean)) return;
      setRecipientError(t("send.invalidRecipient"));
      return;
    }
    if (clean.length < 8) return;
    if (clean === address) {
      setRecipientError(t("send.self"));
      return;
    }
    if (!addressPattern.test(clean)) {
      setRecipientError(t("send.invalidRecipient"));
      return;
    }
    try {
      addressToBytes(clean);
      setAddressOk(true);
    } catch {
      setRecipientError(t("send.invalidRecipient"));
    }
  }, [recipient, address, resolveInput, t]);

  const recipientAddress = resolved
    ? addressFromBytes(resolved.owner)
    : addressOk
      ? recipient.trim()
      : "";
  const recipientLabel = resolved
    ? `@${resolved.name}`
    : recipientAddress
      ? shortAddress(recipientAddress)
      : "";

  const amountBase = useMemo(() => {
    if (!asset) return undefined;
    try {
      return parseAmount(amount, asset.decimals);
    } catch {
      return undefined;
    }
  }, [amount, asset]);

  const amountValue = amountBase ? BigInt(amountBase) : 0n;
  const overBalance =
    Boolean(asset) && amountBase ? amountValue > BigInt(asset!.amount) : false;
  const amountError = overBalance
    ? t("send.insufficient")
    : amount && amountValue === 0n
      ? t("send.amountZero")
      : undefined;

  const canContinue =
    Boolean(asset) &&
    Boolean(recipientAddress) &&
    Boolean(amountBase) &&
    amountValue > 0n &&
    !overBalance &&
    !recipientError &&
    !resolving;

  const changeAsset = (nextDenom: string) => {
    const next = assets.find((value) => value.denom === nextDenom);
    setDenom(nextDenom);
    if (next) {
      setAmount((current) =>
        sanitizeAmount(current.replace(",", "."), next.decimals, lang === "ru" ? "," : "."),
      );
    }
  };

  const maxAmount = () => {
    if (!asset) return;
    setAmount(formatBaseUnits(asset.amount, asset.decimals, "en").replace(/\s/g, ""));
  };

  const recipientHint = resolving
    ? t("send.checking")
    : recipientError
      ? recipientError
      : resolved
        ? `@${resolved.name}, ${shortAddress(addressFromBytes(resolved.owner))}`
        : addressOk
          ? t("send.addressOk")
          : null;

  const continueToReview = () => {
    if (!asset || !amountBase || !recipientAddress || !canContinue) return;
    saveSendFormDraft({
      recipient,
      amount,
      denom: asset.denom,
      memo,
    });
    const draft: SendReviewDraft = {
      recipient,
      amount,
      denom: asset.denom,
      memo,
      to: recipientAddress,
      label: recipientLabel,
      amountBase,
      symbol: asset.symbol,
      decimals: asset.decimals,
    };
    navigate("/send/confirm", { state: draft });
  };

  if (assets.length === 0) {
    return (
      <div className="page">
        <PageHeader title={t("send.title")} />
        <EmptyState
          title={t("send.noAssets")}
          action={
            <Button variant="secondary" onClick={() => navigate("/receive")}>
              {t("actions.receive")}
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="page page--narrow">
      <PageHeader title={t("send.title")} />

      <div className="send-form">
        <label
          className={`send-island ${
            recipientError ? "is-error" : resolved || addressOk ? "is-valid" : ""
          }`}
        >
          <span className="send-island__label">{t("send.recipient")}</span>
          <span className="send-island__row">
            <input
              className={`send-island__input ${addressOk ? "is-address" : ""}`}
              value={recipient}
              onChange={(event) => setRecipient(event.target.value)}
              placeholder={t("send.recipientPlaceholder")}
              spellCheck={false}
              autoCapitalize="none"
              autoCorrect="off"
              aria-invalid={Boolean(recipientError)}
            />
            {resolving ? (
              <Spinner size={16} />
            ) : resolved || addressOk ? (
              <IconCheck size={16} />
            ) : null}
          </span>
          {recipientHint ? (
            <span
              className={`send-island__meta ${
                recipientError
                  ? "is-error"
                  : resolved || addressOk
                    ? "is-valid"
                    : ""
              }`}
            >
              {recipientHint}
            </span>
          ) : null}
        </label>

        <label className="send-island">
          <span className="send-island__label">{t("send.asset")}</span>
          <select
            className="send-asset"
            value={asset?.denom ?? ""}
            onChange={(event) => changeAsset(event.target.value)}
          >
            {assets.map((value) => (
              <option key={value.denom} value={value.denom}>
                {value.symbol}
              </option>
            ))}
          </select>
          {asset ? (
            <span className="send-island__meta">
              {t("send.available")}: {formatBaseUnits(asset.amount, asset.decimals, lang)}{" "}
              {asset.symbol}
            </span>
          ) : null}
        </label>

        <label className={`send-island send-island--amount ${amountError ? "is-error" : ""}`}>
          <span className="send-island__label">{t("send.amount")}</span>
          <span className="send-amount">
            <input
              className="send-amount__input"
              value={amount}
              onChange={(event) =>
                asset &&
                setAmount(
                  sanitizeAmount(
                    event.target.value,
                    asset.decimals,
                    lang === "ru" ? "," : ".",
                  ),
                )
              }
              placeholder="0"
              inputMode="decimal"
              autoComplete="off"
              aria-invalid={Boolean(amountError)}
            />
            <span className="send-amount__symbol">{asset?.symbol}</span>
            <button className="send-amount__max" type="button" onClick={maxAmount}>
              MAX
            </button>
          </span>
          <span className={`send-island__meta ${amountError ? "is-error" : ""}`}>
            {amountError
              ? amountError
              : asset
                ? `${t("send.available")}: ${formatBaseUnits(asset.amount, asset.decimals, lang)} ${asset.symbol} · ${t("send.decimalsHint", { count: asset.decimals })}`
                : null}
          </span>
        </label>

        <label className="send-island">
          <span className="send-island__label">
            {t("send.memo")}
            <span className="send-island__optional">{t("common.optional")}</span>
          </span>
          <input
            className="send-island__input"
            value={memo}
            onChange={(event) => setMemo(event.target.value)}
            placeholder={t("send.memoPlaceholder")}
            maxLength={256}
          />
        </label>
      </div>

      <Button
        variant="primary"
        size="md"
        className="btn--full"
        loading={resolving}
        disabled={!canContinue}
        onClick={continueToReview}
      >
        {t("common.continue")}
      </Button>
    </div>
  );
}
