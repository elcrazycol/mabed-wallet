import { useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  IconCheck,
  IconChevron,
} from "../components/icons.tsx";
import { PageHeader } from "../components/PageHeader.tsx";
import { Button, CopyButton, Modal } from "../components/ui.tsx";
import { config } from "../core/config.ts";
import { humanizeError } from "../core/errors.ts";
import { formatBaseUnits, shortAddress } from "../core/format.ts";
import { useI18n, type Lang, type TranslationKey } from "../i18n/index.tsx";
import { useTheme, type Theme } from "../state/theme.tsx";
import { useToast } from "../state/toast.tsx";
import { useWallet } from "../state/wallet.tsx";

type Picker = "lang" | "theme" | "fee";

function Row({
  label,
  value,
  note,
  onClick,
  chevron = true,
  danger = false,
}: {
  label: string;
  value?: string;
  note?: string;
  onClick?: () => void;
  chevron?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      className={`settings-row ${danger ? "settings-row--danger" : ""}`}
      onClick={onClick}
      disabled={!onClick}
      type="button"
    >
      <span className="settings-row__text">
        <span className="settings-row__label">{label}</span>
        {note ? <small className="settings-row__note">{note}</small> : null}
      </span>
      {value ? <span className="settings-row__value">{value}</span> : null}
      {onClick && chevron ? <IconChevron size={15} /> : null}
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
  const navigate = useNavigate();
  const activeSubscriptions = subscriptions.filter(
    (item) => item.status === "active",
  ).length;

  const [picker, setPicker] = useState<Picker | null>(null);
  const [sponsorOpen, setSponsorOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [sponsorBusy, setSponsorBusy] = useState(false);
  const [sponsorError, setSponsorError] = useState<string>();

  const feeOption = feeOptions.find((option) => option.denom === feeDenom);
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
  const initial = name?.name?.[0]?.toUpperCase() ?? "M";

  const feeLocked = Boolean(feeSponsor) && !sponsorPaused;
  const languageLabel = lang === "ru" ? "Русский" : "English";
  const themeLabel =
    theme === "system"
      ? t("settings.theme.system")
      : theme === "light"
        ? t("settings.theme.light")
        : t("settings.theme.dark");

  const askSponsor = async () => {
    setSponsorBusy(true);
    setSponsorError(undefined);
    try {
      const grant = await requestSponsor();
      toast.show(
        grant ? t("settings.sponsorGranted") : t("settings.sponsorNone"),
        grant ? "success" : "error",
      );
      setSponsorOpen(false);
    } catch (cause) {
      setSponsorError(humanizeError(cause, t));
    } finally {
      setSponsorBusy(false);
    }
  };

  const pickerTitle =
    picker === "lang"
      ? t("settings.language")
      : picker === "theme"
        ? t("settings.theme")
        : t("settings.fee");

  const pickerOptions =
    picker === "lang"
      ? [
          { value: "ru", label: "Русский", apply: () => setLang("ru" as Lang) },
          { value: "en", label: "English", apply: () => setLang("en" as Lang) },
        ]
      : picker === "theme"
        ? [
            {
              value: "system",
              label: t("settings.theme.system"),
              apply: () => setTheme("system" as Theme),
            },
            {
              value: "light",
              label: t("settings.theme.light"),
              apply: () => setTheme("light" as Theme),
            },
            {
              value: "dark",
              label: t("settings.theme.dark"),
              apply: () => setTheme("dark" as Theme),
            },
          ]
        : feeOptions.map((option) => ({
            value: option.denom,
            label: option.symbol,
            note: option.name,
            apply: () => chooseFeeDenom(option.denom),
          }));

  const pickerValue =
    picker === "lang" ? lang : picker === "theme" ? theme : feeDenom;

  return (
    <div className="page page--narrow settings-page">
      <PageHeader title={t("settings.title")} />

      <section className="settings-island settings-profile">
        <div className="settings-profile__top">
          <span className="avatar avatar--large">{initial}</span>
          <div className="settings-profile__identity">
            <span className="settings-profile__label">
              {t("settings.account")}
            </span>
            <strong className="settings-profile__name">
              {name ? `@${name.name}` : t("settings.nameNone")}
            </strong>
            <span className="settings-profile__address mono">{address}</span>
          </div>
        </div>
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
        <div className="settings-island settings-island--rows">
          <Row
            label={t("subscriptions.title")}
            value={activeSubscriptionsLabel(activeSubscriptions, t)}
            onClick={() => navigate("/subscriptions")}
          />
          <Row
            label={t("settings.fee")}
            value={feeOption?.symbol ?? feeDenom}
            note={
              feeLocked
                ? t("settings.feeSponsored")
                : t("settings.feeHint")
            }
            onClick={feeLocked ? undefined : () => setPicker("fee")}
          />
          <Row
            label={t("settings.sponsor")}
            value={feeSponsor ? sponsorLabel : t("settings.sponsorNoneValue")}
            note={
              feeSponsor
                ? [sponsorLimit, sponsorUntil].filter(Boolean).join(" · ")
                : t("settings.sponsorNone")
            }
            onClick={() => setSponsorOpen(true)}
          />
        </div>
      </section>

      <section className="section">
        <div className="section__head">
          <h2 className="section__title">{t("settings.security")}</h2>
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
          <h2 className="section__title">{t("settings.app")}</h2>
        </div>
        <div className="settings-island settings-island--rows">
          <Row
            label={t("settings.language")}
            value={languageLabel}
            onClick={() => setPicker("lang")}
          />
          <Row
            label={t("settings.theme")}
            value={themeLabel}
            onClick={() => setPicker("theme")}
          />
          <Row label={t("settings.version")} value="0.0.1" />
        </div>
      </section>

      <section className="section">
        <div className="section__head">
          <h2 className="section__title">{t("settings.session")}</h2>
        </div>
        <div className="settings-island settings-island--rows">
          <Row
            label={t("settings.lock")}
            onClick={lock}
            chevron={false}
          />
          <Row
            label={t("settings.reset")}
            onClick={() => setConfirmReset(true)}
            chevron={false}
            danger
          />
        </div>
      </section>

      <Modal
        open={picker !== null}
        onClose={() => setPicker(null)}
        title={pickerTitle}
      >
        <div className="picker-list">
          {pickerOptions.map((option) => {
            const active = option.value === pickerValue;
            return (
              <button
                key={option.value}
                className={`picker-option ${active ? "is-active" : ""}`}
                type="button"
                onClick={() => {
                  option.apply();
                  setPicker(null);
                }}
              >
                <span className="picker-option__text">
                  <strong>{option.label}</strong>
                  {"note" in option && option.note ? (
                    <small>{option.note}</small>
                  ) : null}
                </span>
                {active ? <IconCheck size={17} /> : null}
              </button>
            );
          })}
        </div>
      </Modal>

      <Modal
        open={sponsorOpen}
        onClose={() => {
          setSponsorOpen(false);
          setSponsorError(undefined);
        }}
        title={t("settings.sponsor")}
      >
        {feeSponsor ? (
          <div className="sponsor-summary">
            <span className="sponsor-summary__label">
              {t("settings.sponsorWho", { sponsor: sponsorLabel })}
            </span>
            <strong className="sponsor-summary__value">
              {[sponsorLimit, sponsorUntil].filter(Boolean).join(" · ")}
            </strong>
            <Button
              variant={sponsorPaused ? "primary" : "secondary"}
              size="md"
              className="btn--full"
              onClick={() => {
                setSponsorPaused(!sponsorPaused);
                setSponsorOpen(false);
              }}
            >
              {sponsorPaused
                ? t("settings.sponsorEnable")
                : t("settings.sponsorDisable")}
            </Button>
            <p className="hint">{t("settings.sponsorNote")}</p>
          </div>
        ) : (
          <div className="sponsor-summary">
            <p className="hint">{t("settings.sponsorNone")}</p>
            {config.faucetEnabled ? (
              <Button
                variant="primary"
                size="md"
                className="btn--full"
                loading={sponsorBusy}
                onClick={() => void askSponsor()}
              >
                {sponsorBusy
                  ? t("settings.sponsorRequesting")
                  : t("settings.sponsorRequest")}
              </Button>
            ) : null}
          </div>
        )}
        {sponsorError ? <p className="hint hint--error">{sponsorError}</p> : null}
      </Modal>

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
