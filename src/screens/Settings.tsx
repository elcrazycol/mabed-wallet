import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { PageHeader } from "../components/PageHeader.tsx";
import {
  IconChevron,
  IconLock,
  IconWarning,
} from "../components/icons.tsx";
import { Button, CopyButton, Modal } from "../components/ui.tsx";
import { config } from "../core/config.ts";
import { shortAddress } from "../core/format.ts";
import { useI18n, type Lang } from "../i18n/index.tsx";
import { useTheme, type Theme } from "../state/theme.tsx";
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
    <button className="settings-row" onClick={onClick} disabled={!onClick} type="button">
      <span className="settings-row__label">{label}</span>
      <span className={`settings-row__value ${mono ? "mono" : ""}`}>{value}</span>
      {onClick ? <IconChevron size={15} /> : null}
    </button>
  );
}

export function Settings() {
  const { t, lang, setLang } = useI18n();
  const { theme, setTheme } = useTheme();
  const {
    name,
    address,
    recoveryReady,
    lock,
    reset,
  } = useWallet();
  const navigate = useNavigate();
  const [confirmReset, setConfirmReset] = useState(false);

  const themeValue =
    theme === "system"
      ? t("settings.theme.system")
      : theme === "light"
        ? t("settings.theme.light")
        : t("settings.theme.dark");

  return (
    <div className="page page--narrow">
      <PageHeader
        title={t("settings.title")}
        subtitle={t("app.tagline")}
        actions={
          <Button variant="ghost" size="sm" onClick={lock}>
            <IconLock size={16} />
            {t("settings.lock")}
          </Button>
        }
      />

      <section className="section section--flush">
        <div className="section__head">
          <h2 className="section__title">{t("settings.profile")}</h2>
        </div>
        <div className="profile-card">
          <div className="profile-card__head">
            <span className="profile-card__label">{t("settings.account")}</span>
            <span className="badge badge--active">{config.chainId.replace("-devnet-1", " devnet")}</span>
          </div>
          <div className="profile-card__name">
            {name ? `@${name.name}` : t("settings.nameNone")}
          </div>
          <div className="profile-card__address mono">{address}</div>
          <div className="profile-card__actions">
            <CopyButton value={address ?? ""} label={t("settings.copyAddress")} />
            <Button variant="ghost" size="sm" onClick={() => navigate("/people")}>
              {name ? t("settings.nameAction") : t("people.claim")}
            </Button>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section__head">
          <h2 className="section__title">{t("settings.recovery")}</h2>
        </div>
        <div className="settings-card">
          <Row
            label={t("settings.recovery")}
            value={recoveryReady ? t("settings.recoveryReady") : t("settings.recoveryMissing")}
            onClick={() => navigate("/settings/recovery")}
          />
        </div>
      </section>

      <section className="section">
        <div className="section__head">
          <h2 className="section__title">{t("settings.network")}</h2>
        </div>
        <div className="settings-card">
          <Row label={t("settings.network")} value={config.chainId} mono />
          <Row label={t("settings.rpc")} value={config.rpc} mono />
          <Row label={t("settings.indexer")} value={config.indexer} mono />
          <Row label={t("settings.faucet")} value={config.faucet} mono />
        </div>
      </section>

      <section className="section">
        <div className="section__head">
          <h2 className="section__title">{t("settings.language")}</h2>
        </div>
        <div className="segmented">
          {(["ru", "en"] as Lang[]).map((value) => (
            <button
              key={value}
              className={`segmented__item ${lang === value ? "is-active" : ""}`}
              onClick={() => setLang(value)}
            >
              {value === "ru" ? "Русский" : "English"}
            </button>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section__head">
          <h2 className="section__title">{t("settings.theme")}</h2>
        </div>
        <div className="segmented segmented--three">
          {(["system", "light", "dark"] as Theme[]).map((value) => (
            <button
              key={value}
              className={`segmented__item ${theme === value ? "is-active" : ""}`}
              onClick={() => setTheme(value)}
            >
              {value === "system"
                ? t("settings.theme.system")
                : value === "light"
                  ? t("settings.theme.light")
                  : t("settings.theme.dark")}
            </button>
          ))}
        </div>
        <p className="hint">{themeValue}</p>
      </section>

      {config.insecureUnlock ? (
        <section className="section">
          <div className="banner banner--muted">
            <IconWarning size={16} />
            <span>
              {t("settings.dev")}: {t("settings.devUnlock")}
            </span>
          </div>
        </section>
      ) : null}

      <section className="section">
        <div className="section__head">
          <h2 className="section__title">{t("settings.about")}</h2>
        </div>
        <div className="settings-card">
          <Row label={t("settings.version")} value="0.0.1" />
          <button
            className="settings-row settings-row--danger"
            onClick={() => setConfirmReset(true)}
            type="button"
          >
            <span className="settings-row__label">{t("settings.reset")}</span>
          </button>
        </div>
      </section>

      <p className="hint hint--center">
        {t("app.name")} · {shortAddress(address ?? "")}
      </p>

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
