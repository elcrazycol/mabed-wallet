import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { IconChevron } from "../components/icons.tsx";
import { Button, CopyButton, Modal } from "../components/ui.tsx";
import { config } from "../core/config.ts";
import { humanizeError } from "../core/errors.ts";
import { formatBaseUnits, shortAddress } from "../core/format.ts";
import { useI18n, type Lang, type TranslationKey } from "../i18n/index.tsx";
import { useTheme, type Theme } from "../state/theme.tsx";
import { useToast } from "../state/toast.tsx";
import { useWallet } from "../state/wallet.tsx";

function Row({
  label,
  value,
  onClick,
  mono = false,
}: {
  label: string;
  value: string;
  onClick?: () => void;
  mono?: boolean;
}) {
  return (
    <button
      className="settings-row"
      onClick={onClick}
      disabled={!onClick}
      type="button"
    >
      <span className="settings-row__label">{label}</span>
      <span className={`settings-row__value ${mono ? "mono" : ""}`}>
        {value}
      </span>
      {onClick ? <IconChevron size={15} /> : null}
    </button>
  );
}

function activeSubscriptionsLabel(
  count: number,
  t: (key: TranslationKey, params?: Record<string, string | number>) => string,
): string {
  if (count <= 0) return t("subscriptions.settingsNone");
  if (count === 1) return t("subscriptions.settingsCountOne");
  if (count < 5) return t("subscriptions.settingsCountFew", { count });
  return t("subscriptions.settingsCountMany", { count });
}

export function Settings() {
  const { t, lang, setLang } = useI18n();
  const { theme, setTheme } = useTheme();
  const {
    name,
    address,
    guardians,
    recoveryReady,
    subscriptions,
    feeOptions,
    feeDenom,
    chooseFeeDenom,
    feeSponsor,
    sponsorPaused,
    setSponsorPaused,
    requestSponsor,
    nameForAddress,
    lock,
    reset,
  } = useWallet();
  const toast = useToast();
  const activeSubscriptions = subscriptions.filter(
    (item) => item.status === "active",
  ).length;
  const navigate = useNavigate();
  const [confirmReset, setConfirmReset] = useState(false);
  const [sponsorBusy, setSponsorBusy] = useState(false);
  const [sponsorError, setSponsorError] = useState<string>();

  const sponsorLabel = feeSponsor
    ? nameForAddress(feeSponsor.granter)
      ? `@${nameForAddress(feeSponsor.granter)}`
      : shortAddress(feeSponsor.granter)
    : "";
  const sponsorLimit = feeSponsor?.spendLimit?.length
    ? feeSponsor.spendLimit
        .map(
          (coin) =>
            `${formatBaseUnits(coin.amount, 6, lang)} ${
              coin.denom === "umbd" ? "MBD" : coin.denom
            }`,
        )
        .join(" + ")
    : "";
  const sponsorUntil = feeSponsor?.expiration
    ? new Intl.DateTimeFormat(lang === "ru" ? "ru-RU" : "en-US", {
        day: "numeric",
        month: "long",
      }).format(new Date(feeSponsor.expiration))
    : "";

  const askSponsor = async () => {
    setSponsorBusy(true);
    setSponsorError(undefined);
    try {
      const grant = await requestSponsor();
      toast.show(
        grant ? t("settings.sponsorGranted") : t("settings.sponsorNone"),
        grant ? "success" : "error",
      );
    } catch (cause) {
      setSponsorError(humanizeError(cause, t));
    } finally {
      setSponsorBusy(false);
    }
  };

  return (
    <div className="page page--narrow settings-page">
      <section className="settings-island settings-profile">
        <span className="send-island__label">{t("settings.account")}</span>
        <span className="settings-profile__name">
          {name ? `@${name.name}` : t("settings.nameNone")}
        </span>
        <span className="settings-profile__address mono">{address}</span>
        <div className="settings-profile__actions">
          <CopyButton value={address ?? ""} label={t("settings.copyAddress")} />
          <button
            className="text-link"
            type="button"
            onClick={() => navigate("/people")}
          >
            {name ? t("settings.nameAction") : t("people.claim")}
          </button>
        </div>
      </section>

      <section className="section">
        <div className="section__head">
          <h2 className="section__title">{t("settings.payments")}</h2>
        </div>
        <div className="send-form">
          <div className="settings-island settings-island--rows">
            <Row
              label={t("subscriptions.title")}
              value={activeSubscriptionsLabel(activeSubscriptions, t)}
              onClick={() => navigate("/subscriptions")}
            />
          </div>
          <div className="settings-island">
            <span className="send-island__label">{t("settings.fee")}</span>
            <div className="choice-row">
              {feeOptions.map((option) => (
                <button
                  key={option.denom}
                  type="button"
                  className={`choice ${feeDenom === option.denom ? "is-active" : ""}`}
                  aria-pressed={feeDenom === option.denom}
                  disabled={Boolean(feeSponsor) && !sponsorPaused}
                  onClick={() => chooseFeeDenom(option.denom)}
                >
                  {option.symbol}
                </button>
              ))}
            </div>
            <p className="hint">
              {feeSponsor && !sponsorPaused
                ? t("settings.feeSponsored")
                : t("settings.feeHint")}
            </p>
          </div>
          <div className="settings-island">
            <span className="send-island__label">{t("settings.sponsor")}</span>
            {feeSponsor ? (
              <>
                <span className="settings-sponsor__who">
                  {t("settings.sponsorWho", { sponsor: sponsorLabel })}
                </span>
                <p className="hint">
                  {sponsorLimit
                    ? t("settings.sponsorRemaining", { amount: sponsorLimit })
                    : null}
                  {sponsorLimit && sponsorUntil ? " · " : null}
                  {sponsorUntil
                    ? t("settings.sponsorUntil", { date: sponsorUntil })
                    : null}
                </p>
                <button
                  className="text-link"
                  type="button"
                  onClick={() => setSponsorPaused(!sponsorPaused)}
                >
                  {sponsorPaused
                    ? t("settings.sponsorEnable")
                    : t("settings.sponsorDisable")}
                </button>
                <p className="hint">{t("settings.sponsorNote")}</p>
              </>
            ) : (
              <>
                <p className="hint">{t("settings.sponsorNone")}</p>
                {config.faucetEnabled ? (
                  <button
                    className="text-link"
                    type="button"
                    onClick={() => void askSponsor()}
                    disabled={sponsorBusy}
                  >
                    {sponsorBusy
                      ? t("settings.sponsorRequesting")
                      : t("settings.sponsorRequest")}
                  </button>
                ) : null}
              </>
            )}
            {sponsorError ? (
              <p className="hint hint--error">{sponsorError}</p>
            ) : null}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section__head">
          <h2 className="section__title">{t("settings.recovery")}</h2>
        </div>
        <div className="settings-island settings-island--rows">
          <Row
            label={t("settings.recovery")}
            value={
              recoveryReady
                ? t("settings.recoveryReady")
                : t("settings.recoveryMissing")
            }
            onClick={() => navigate("/settings/recovery")}
          />
          <Row
            label={t("settings.guardians")}
            value={
              guardians && guardians.guardians.length > 0
                ? t("settings.guardiansValue", {
                    threshold: guardians.threshold,
                    count: guardians.guardians.length,
                  })
                : t("settings.guardiansNone")
            }
            onClick={() => navigate("/settings/guardians")}
          />
        </div>
      </section>

      <section className="section">
        <div className="section__head">
          <h2 className="section__title">{t("settings.appearance")}</h2>
        </div>
        <div className="send-form">
          <div className="settings-island">
            <span className="send-island__label">
              {t("settings.language")}
            </span>
            <div className="choice-row">
              {(
                [
                  ["ru", "Русский"],
                  ["en", "English"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  className={`choice ${lang === value ? "is-active" : ""}`}
                  type="button"
                  aria-pressed={lang === value}
                  onClick={() => setLang(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="settings-island">
            <span className="send-island__label">{t("settings.theme")}</span>
            <div className="choice-row">
              {(
                [
                  ["system", t("settings.theme.system")],
                  ["light", t("settings.theme.light")],
                  ["dark", t("settings.theme.dark")],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  className={`choice ${theme === value ? "is-active" : ""}`}
                  type="button"
                  aria-pressed={theme === value}
                  onClick={() => setTheme(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section__head">
          <h2 className="section__title">{t("settings.about")}</h2>
        </div>
        <div className="settings-island settings-island--rows">
          <Row label={t("settings.version")} value="0.0.1" />
        </div>
      </section>

      <div className="settings-actions">
        <button className="text-link" type="button" onClick={lock}>
          {t("settings.lock")}
        </button>
        <button
          className="text-link text-link--danger"
          type="button"
          onClick={() => setConfirmReset(true)}
        >
          {t("settings.reset")}
        </button>
      </div>

      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title={t("settings.reset")}
        subtitle={t("settings.resetConfirm")}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmReset(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                setConfirmReset(false);
                await reset();
              }}
            >
              {t("settings.reset")}
            </Button>
          </>
        }
      >
        <p className="hint">{t("recovery.bannerText")}</p>
      </Modal>
    </div>
  );
}
