import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { PageHeader } from "../components/PageHeader.tsx";
import { QRCodeView } from "../components/QRCodeView.tsx";
import { IconBack, IconCheck, IconShare, IconWarning } from "../components/icons.tsx";
import { Button, CopyButton, EmptyState, Field } from "../components/ui.tsx";
import { formatBaseUnits, parseAmount } from "../core/format.ts";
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
        <PageHeader title={t("request.title")} subtitle={t("request.subtitle")} />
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
      <PageHeader
        title={t("request.title")}
        subtitle={t("request.subtitle")}
        actions={
          <button className="back-link" onClick={() => navigate(-1)}>
            <IconBack size={17} />
            {t("common.back")}
          </button>
        }
      />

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
        <div className="form-card">
          <Field label={t("request.amount")}>
            <div className="amount-input">
              <input
                className="input input--amount"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder={t("send.amountPlaceholder")}
                inputMode="decimal"
              />
              <span className="amount-input__symbol">{asset?.symbol}</span>
            </div>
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

          <Field label={t("request.memo")} hint={t("common.optional")}>
            <input
              className="input"
              value={memo}
              onChange={(event) => setMemo(event.target.value)}
              placeholder={t("request.memoPlaceholder")}
              maxLength={256}
            />
          </Field>

          <Field label={t("request.ttl")}>
            <select
              className="input"
              value={ttl}
              onChange={(event) => setTtl(Number(event.target.value))}
            >
              <option value={3600}>{t("request.ttl1h")}</option>
              <option value={86400}>{t("request.ttl24h")}</option>
              <option value={604800}>{t("request.ttl7d")}</option>
            </select>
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
            loading={busy}
            onClick={() => void create()}
          >
            {busy ? t("request.creating") : t("request.create")}
          </Button>
        </div>
      )}
    </div>
  );
}
