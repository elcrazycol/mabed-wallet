import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { PageHeader } from "../components/PageHeader.tsx";
import { IconBack, IconCheck, IconWarning } from "../components/icons.tsx";
import { Button, EmptyState, Field, Modal } from "../components/ui.tsx";
import { addressFromBytes, type NameInfo } from "@mabed/sdk";
import { formatBaseUnits, parseAmount, shortAddress } from "../core/format.ts";
import { humanizeError } from "../core/errors.ts";
import { useI18n } from "../i18n/index.tsx";
import { useWallet } from "../state/wallet.tsx";

const addressPattern = /^mbd1[a-z0-9]{20,}$/;

export function Send() {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { address, assets, send, resolveInput } = useWallet();

  const [recipient, setRecipient] = useState(params.get("to") ?? "");
  const [resolved, setResolved] = useState<NameInfo>();
  const [resolving, setResolving] = useState(false);
  const [amount, setAmount] = useState(params.get("amount") ?? "");
  const [denom, setDenom] = useState(
    params.get("denom") ?? assets[0]?.denom ?? "umbd",
  );
  const [memo, setMemo] = useState(params.get("memo") ?? "");
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [success, setSuccess] = useState<string>();

  const asset = assets.find((value) => value.denom === denom) ?? assets[0];
  const recipientAddress = resolved
    ? addressFromBytes(resolved.owner)
    : recipient.trim();
  const recipientLabel = resolved
    ? `@${resolved.name}`
    : recipientAddress
      ? shortAddress(recipientAddress)
      : "";

  useEffect(() => {
    if (!denom && assets[0]) setDenom(assets[0].denom);
  }, [assets, denom]);

  const amountBase = useMemo(() => {
    if (!asset) return undefined;
    try {
      return parseAmount(amount, asset.decimals);
    } catch {
      return undefined;
    }
  }, [amount, asset]);

  const overBalance =
    asset && amountBase ? BigInt(amountBase) > BigInt(asset.amount) : false;

  const resolve = async () => {
    setError(undefined);
    setResolved(undefined);
    const clean = recipient.trim();
    if (!clean.startsWith("@")) return;
    setResolving(true);
    try {
      const found = await resolveInput(clean);
      if (!found) {
        setError(t("send.nameNotFound"));
        return;
      }
      setResolved(found);
    } catch (cause) {
      setError(humanizeError(cause, t));
    } finally {
      setResolving(false);
    }
  };

  const validate = async () => {
    setError(undefined);
    const clean = recipient.trim();
    if (!clean) {
      setError(t("send.invalidRecipient"));
      return;
    }
    let target = clean;
    let nameRecord = resolved;
    if (clean.startsWith("@")) {
      if (!nameRecord) {
        setResolving(true);
        try {
          nameRecord = await resolveInput(clean);
        } catch (cause) {
          setError(humanizeError(cause, t));
          return;
        } finally {
          setResolving(false);
        }
      }
      if (!nameRecord) {
        setError(t("send.nameNotFound"));
        return;
      }
      setResolved(nameRecord);
      target = addressFromBytes(nameRecord.owner);
    }
    if (!clean.startsWith("@") && !addressPattern.test(clean)) {
      setError(t("send.invalidRecipient"));
      return;
    }
    if (target === address) {
      setError(t("send.self"));
      return;
    }
    if (!asset) {
      setError(t("send.noAssets"));
      return;
    }
    if (!amountBase || BigInt(amountBase) === 0n) {
      setError(t("errors.amount"));
      return;
    }
    if (overBalance) {
      setError(t("send.insufficient"));
      return;
    }
    setReview(true);
  };

  const confirm = async () => {
    if (!asset || !amountBase) return;
    setBusy(true);
    setError(undefined);
    try {
      const result = await send({
        to: recipientAddress,
        amount: amountBase,
        denom: asset.denom,
        memo,
      });
      setReview(false);
      setSuccess(result.hash);
    } catch (cause) {
      setReview(false);
      setError(humanizeError(cause, t));
    } finally {
      setBusy(false);
    }
  };

  if (assets.length === 0) {
    return (
      <div className="page">
        <PageHeader
          title={t("send.title")}
          subtitle={t("send.subtitle")}
          actions={
            <button className="back-link" onClick={() => navigate("/")}>
              <IconBack size={17} />
              {t("common.back")}
            </button>
          }
        />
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
      <PageHeader
        title={t("send.title")}
        subtitle={t("send.subtitle")}
        actions={
          <button className="back-link" onClick={() => navigate(-1)}>
            <IconBack size={17} />
            {t("common.back")}
          </button>
        }
      />

      <div className="form-card">
        <Field label={t("send.recipient")}>
          <div className="input-with-action">
            <input
              className="input"
              value={recipient}
              onChange={(event) => {
                setRecipient(event.target.value);
                setResolved(undefined);
              }}
              onBlur={() => void resolve()}
              placeholder="@anna или mbd1…"
              spellCheck={false}
              autoCapitalize="none"
            />
            {recipient.startsWith("@") && resolving ? (
              <span className="input-suffix">…</span>
            ) : null}
          </div>
          {resolved ? (
            <span className="resolved-hint">
              <IconCheck size={14} />
              @{resolved.name} · {shortAddress(addressFromBytes(resolved.owner))}
            </span>
          ) : null}
        </Field>

        <Field label={t("send.asset")}>
          <select
            className="input"
            value={asset?.denom ?? ""}
            onChange={(event) => setDenom(event.target.value)}
          >
            {assets.map((value) => (
              <option key={value.denom} value={value.denom}>
                {value.symbol} · {formatBaseUnits(value.amount, value.decimals, lang)}
              </option>
            ))}
          </select>
        </Field>

        <Field
          label={t("send.amount")}
          hint={
            asset
              ? `Доступно ${formatBaseUnits(asset.amount, asset.decimals, lang)} ${asset.symbol}`
              : undefined
          }
          error={overBalance ? t("send.insufficient") : undefined}
        >
          <div className="amount-input">
            <input
              className="input input--amount"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder={t("send.amountPlaceholder")}
              inputMode="decimal"
              autoComplete="off"
            />
            <button
              className="amount-input__max"
              type="button"
              onClick={() =>
                asset && setAmount(formatBaseUnits(asset.amount, asset.decimals, "en"))
              }
            >
              MAX
            </button>
            <span className="amount-input__symbol">{asset?.symbol}</span>
          </div>
        </Field>

        <Field label={t("send.memo")} hint={t("common.optional")}>
          <input
            className="input"
            value={memo}
            onChange={(event) => setMemo(event.target.value)}
            placeholder={t("send.memoPlaceholder")}
            maxLength={256}
          />
        </Field>

        {error ? (
          <div className="banner banner--error">
            <IconWarning size={16} />
            <span>{error}</span>
          </div>
        ) : null}

        <Button
          variant="primary"
          size="md"
          className="btn--full"
          loading={resolving}
          onClick={() => void validate()}
        >
          {t("send.review")}
        </Button>
      </div>

      <Modal
        open={review}
        onClose={() => setReview(false)}
        title={t("send.confirmTitle")}
        subtitle={t("send.confirmText")}
        footer={
          <>
            <Button variant="ghost" onClick={() => setReview(false)} disabled={busy}>
              {t("common.cancel")}
            </Button>
            <Button variant="primary" loading={busy} onClick={() => void confirm()}>
              {t("send.button")}
            </Button>
          </>
        }
      >
        <div className="review">
          <div className="review__row">
            <span>{t("send.recipient")}</span>
            <strong>{recipientLabel}</strong>
          </div>
          <div className="review__row">
            <span>{t("send.amount")}</span>
            <strong>
              {asset && amountBase
                ? `${formatBaseUnits(amountBase, asset.decimals, lang)} ${asset.symbol}`
                : ""}
            </strong>
          </div>
          {memo ? (
            <div className="review__row">
              <span>{t("send.memo")}</span>
              <strong>{memo}</strong>
            </div>
          ) : null}
          <div className="review__row review__row--muted">
            <span>{t("home.network")}</span>
            <strong>devnet</strong>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(success)}
        onClose={() => navigate("/activity")}
        title={t("send.success")}
        subtitle={t("send.successText")}
        footer={
          <>
            <Button variant="ghost" onClick={() => navigate("/")}>
              {t("common.done")}
            </Button>
            <Button variant="primary" onClick={() => navigate("/activity")}>
              {t("home.seeAll")}
            </Button>
          </>
        }
      >
        <div className="mono hash-box">{success}</div>
      </Modal>
    </div>
  );
}
