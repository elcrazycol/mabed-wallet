import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { AssetSelect } from "../components/AssetSelect.tsx";
import { PageHeader } from "../components/PageHeader.tsx";
import { IconArrowRight, IconCheck, IconScan } from "../components/icons.tsx";
import { useFeeQuote } from "../components/FeeQuote.tsx";
import { Button, EmptyState, Spinner } from "../components/ui.tsx";
import {
  addressFromBytes,
  addressToBytes,
  defaultFee,
  estimateTransfer,
  type NameInfo,
} from "mabed-sdk";
import {
  formatBaseUnits,
  parseAmount,
  sanitizeAmountInput,
  shortAddress,
} from "../core/format.ts";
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

export function Send() {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { address, assets, feeSponsor, sponsorPaused, resolveInput } = useWallet();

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
    if (!asset || !amount) return;
    const next = sanitizeAmountInput(
      amount.replace(",", "."),
      asset.decimals,
      lang === "ru" ? "," : ".",
    );
    if (next !== amount) setAmount(next);
  }, [amount, asset, lang]);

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
  const feeQuote =
    asset && recipientAddress
      ? (ctx: Parameters<typeof estimateTransfer>[0]) =>
          estimateTransfer(ctx, {
            to: recipientAddress,
            amount: amountBase ?? "1",
            denom: asset.denom,
            memo,
          })
      : undefined;
  const { estimate: feeEstimate } = useFeeQuote(
    feeQuote,
    [recipientAddress, asset?.denom, amountBase, memo],
    Boolean(asset && recipientAddress),
  );
  const feeDenom = feeEstimate?.feeDenom ?? "umbd";
  const feeAsset = assets.find((value) => value.denom === feeDenom);
  const feeBalance = BigInt(feeAsset?.amount ?? "0");
  const feeBase = BigInt(
    feeEstimate?.feeAmount ?? defaultFee().amount[0].amount,
  );
  const feeCovered = Boolean(feeSponsor) && !sponsorPaused;
  const sameFeeDenom = asset?.denom === feeDenom;
  const spendable = asset
    ? sameFeeDenom && !feeCovered
      ? BigInt(asset.amount) > feeBase
        ? BigInt(asset.amount) - feeBase
        : 0n
      : BigInt(asset.amount)
    : 0n;
  const overBalance =
    Boolean(asset) && amountBase ? amountValue > spendable : false;
  const feeShort =
    !feeCovered && !sameFeeDenom && feeBase > feeBalance
      ? feeBase - feeBalance
      : 0n;
  const feeShortLabel = `${formatBaseUnits(
    feeShort.toString(),
    feeAsset?.decimals ?? 6,
    lang,
  )} ${feeAsset?.symbol ?? (feeDenom === "umbd" ? "MBD" : feeDenom)}`;
  const amountError = overBalance
    ? t("send.insufficient")
    : amount && amountValue === 0n
      ? t("send.amountZero")
      : amountBase && feeShort > 0n
        ? t("send.feeInsufficient", { amount: feeShortLabel })
        : undefined;

  const canContinue =
    Boolean(asset) &&
    Boolean(recipientAddress) &&
    Boolean(amountBase) &&
    amountValue > 0n &&
    !overBalance &&
    feeShort === 0n &&
    !recipientError &&
    !resolving;
  const amountDisplay =
    asset && amountBase
      ? `${formatBaseUnits(amountBase, asset.decimals, lang)} ${asset.symbol}`
      : "";

  const changeAsset = (nextDenom: string) => {
    const next = assets.find((value) => value.denom === nextDenom);
    setDenom(nextDenom);
    if (next) {
      setAmount((current) =>
        sanitizeAmountInput(current.replace(",", "."), next.decimals, lang === "ru" ? "," : "."),
      );
    }
  };

  const maxAmount = () => {
    if (!asset) return;
    setAmount(
      formatBaseUnits(spendable.toString(), asset.decimals, "en").replace(
        /\s/g,
        "",
      ),
    );
  };

  const recipientHint = resolving
    ? t("send.checking")
    : recipientError
      ? recipientError
      : resolved
        ? `@${resolved.name}, ${shortAddress(addressFromBytes(resolved.owner))}`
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
    <>
      <div className="page page--narrow send-page">
      <div className="send-form">
        <label
          className={`send-island ${recipientError ? "is-error" : ""}`}
        >
          <span className="send-island__label">{t("send.recipient")}</span>
          <span className="send-island__row">
            <input
              className={`send-island__input ${addressOk ? "is-address" : ""}`}
              value={recipient}
              onChange={(event) => setRecipient(event.target.value)}
              placeholder={t("send.recipientPlaceholder")}
              aria-label={t("send.recipient")}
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
            <button
              className="send-island__scan"
              type="button"
              onClick={() => navigate("/scan")}
              aria-label={t("scan.open")}
            >
              <IconScan size={18} />
            </button>
          </span>
          {recipientHint ? (
            <span
              className={`send-island__meta ${recipientError ? "is-error" : ""}`}
            >
              {recipientHint}
            </span>
          ) : null}
        </label>

        <AssetSelect
          label={t("send.asset")}
          value={asset?.denom ?? ""}
          options={assets}
          onChange={changeAsset}
        />

        <label className={`send-island send-island--amount ${amountError ? "is-error" : ""}`}>
          <span className="send-island__label">{t("send.amount")}</span>
          <span className="send-amount">
            <input
              className="send-amount__input"
              value={amount}
              onChange={(event) =>
                asset &&
                setAmount(
                  sanitizeAmountInput(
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
                ? `${t("send.available")}: ${formatBaseUnits(spendable.toString(), asset.decimals, lang)} ${asset.symbol} · ${t("send.decimalsHint", { count: asset.decimals })}`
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
      </div>

      <div
        className={`send-dock ${canContinue ? "is-ready" : ""}`}
        aria-hidden={!canContinue}
      >
        <div className="send-dock__summary">
          <span className="send-dock__label">{t("send.dockLabel")}</span>
          <span className="send-dock__line">
            <strong>{amountDisplay}</strong>
            <span className="send-dock__to">→ {recipientLabel}</span>
          </span>
        </div>
        <button
          className="send-dock__action"
          type="button"
          tabIndex={canContinue ? 0 : -1}
          onClick={continueToReview}
        >
          {t("common.continue")}
          <IconArrowRight size={17} />
        </button>
      </div>
    </>
  );
}
