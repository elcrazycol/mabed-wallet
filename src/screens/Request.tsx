import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { PageHeader } from "../components/PageHeader.tsx";
import { QRCodeView } from "../components/QRCodeView.tsx";
import { IconCheck, IconShare, IconWarning } from "../components/icons.tsx";
import { Button, CopyButton, EmptyState, Field } from "../components/ui.tsx";
import { formatBaseUnits, parseAmount, sanitizeAmountInput } from "../core/format.ts";
import { humanizeError } from "../core/errors.ts";
import { buildWebIntentLink, shareLink } from "../core/links.ts";
import { useI18n } from "../i18n/index.tsx";
import { useWallet } from "../state/wallet.tsx";
import { useToast } from "../state/toast.tsx";

export function Request() {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const toast = useToast();
  const { assets, request } = useWallet();
  const [amount, setAmount] = useState("");
  const [denom, setDenom] = useState(assets[0]?.denom ?? "umbd");
  const [memo, setMemo] = useState("");
  const [ttl, setTtl] = useState(3600);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [created, setCreated] = useState<{ intentId: string; hash: string }>();

  const asset = assets.find((value) => value.denom === denom) ?? assets[0];
  const amountBase = useMemo(() => {
    if (!asset) return undefined;
    try {
      return parseAmount(amount, asset.decimals);
    } catch {
      return undefined;
    }
  }, [amount, asset]);
  const amountError = amount
    ? !amountBase
      ? t("errors.amount")
      : BigInt(amountBase) === 0n
        ? t("send.amountZero")
        : undefined
    : undefined;

  const create = async () => {
    setError(undefined);
    if (!asset || !amountBase || BigInt(amountBase) === 0n) {
      setError(t("errors.amount"));
      return;
    }
    setBusy(true);
    try {
      const result = await request({
        amount: amountBase,
        denom: asset.denom,
        memo,
        ttlSeconds: ttl,
      });
      setCreated(result);
    } catch (cause) {
      setError(humanizeError(cause, t));
    } finally {
      setBusy(false);
    }
  };

  const link = created ? buildWebIntentLink(created.intentId) : "";

  if (assets.length === 0) {
    return (
      <div className="page page--narrow">
        <PageHeader title={t("request.title")} />
        <EmptyState
          title={t("request.noAssets")}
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
      <PageHeader title={t("request.title")} />

      {created ? (
        <div className="created-card">
          <div className="created-card__head">
            <span className="created-card__icon">
              <IconCheck size={18} />
            </span>
            <div>
              <h2 className="created-card__title">{t("request.created")}</h2>
              <p className="created-card__text">{t("request.createdText")}</p>
            </div>
          </div>
          <QRCodeView value={link} size={196} />
          <div className="created-card__amount">
            {asset && amountBase
              ? `${formatBaseUnits(amountBase, asset.decimals, lang)} ${asset.symbol}`
              : ""}
          </div>
          {memo ? <div className="created-card__memo">{memo}</div> : null}
          <div className="created-card__actions">
            <CopyButton value={link} label={t("request.share")} />
            <Button
              variant="secondary"
              size="sm"
              onClick={async () => {
                try {
                  const result = await shareLink(
                    t("request.title"),
                    t("request.createdText"),
                    link,
                  );
                  if (result === "copied") toast.show(t("common.copied"), "success");
                } catch {
                  toast.show(t("errors.generic"), "error");
                }
              }}
            >
              <IconShare size={16} />
              {t("common.share")}
            </Button>
          </div>
          <div className="created-card__footer">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate(`/pay/${encodeURIComponent(created.intentId)}`)}
            >
              {t("request.open")}
            </Button>
            <Button variant="primary" size="sm" onClick={() => navigate("/")}>
              {t("common.done")}
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="send-form">
            <label
              className={`send-island send-island--amount ${
                amountError ? "is-error" : ""
              }`}
            >
              <span className="send-island__label">{t("request.amount")}</span>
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
              </span>
              <span className={`send-island__meta ${amountError ? "is-error" : ""}`}>
                {amountError || t("request.amountHint")}
              </span>
            </label>

            <label className="send-island">
              <span className="send-island__label">{t("send.asset")}</span>
              <select
                className="send-asset"
                value={asset?.denom ?? ""}
                onChange={(event) => {
                  const next = assets.find((value) => value.denom === event.target.value);
                  setDenom(event.target.value);
                  if (next) {
                    setAmount((current) =>
                      sanitizeAmountInput(
                        current.replace(",", "."),
                        next.decimals,
                        lang === "ru" ? "," : ".",
                      ),
                    );
                  }
                }}
              >
                {assets.map((value) => (
                  <option key={value.denom} value={value.denom}>
                    {value.symbol}
                  </option>
                ))}
              </select>
            </label>

            <label className="send-island">
              <span className="send-island__label">
                {t("request.memo")}
                <span className="send-island__optional">{t("common.optional")}</span>
              </span>
              <input
                className="send-island__input"
                value={memo}
                onChange={(event) => setMemo(event.target.value)}
                placeholder={t("request.memoPlaceholder")}
                maxLength={256}
              />
            </label>

            <label className="send-island">
              <span className="send-island__label">{t("request.ttl")}</span>
              <select
                className="send-asset"
                value={ttl}
                onChange={(event) => setTtl(Number(event.target.value))}
              >
                <option value={3600}>{t("request.ttl1h")}</option>
                <option value={86400}>{t("request.ttl24h")}</option>
                <option value={604800}>{t("request.ttl7d")}</option>
              </select>
            </label>
          </div>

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
            loading={busy}
            disabled={!amountBase || BigInt(amountBase) === 0n}
            onClick={() => void create()}
          >
            {busy ? t("request.creating") : t("request.create")}
          </Button>
        </>
      )}
    </div>
  );
}
