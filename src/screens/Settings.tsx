import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { PageHeader } from "../components/PageHeader.tsx";
import {
  IconChevron,
  IconLock,
  IconWarning,
} from "../components/icons.tsx";
import { Segmented, type SegmentedOption } from "../components/Segmented.tsx";
import { Button, CopyButton, Modal } from "../components/ui.tsx";
import { config } from "../core/config.ts";
import { useI18n, type Lang, type TranslationKey } from "../i18n/index.tsx";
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
    lock,
    reset,
  } = useWallet();
  const activeSubscriptions = subscriptions.filter(
    (item) => item.status === "active",
  ).length;
  const navigate = useNavigate();
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="page page--narrow">
      <PageHeader
        title={t("settings.title")}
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
          <h2 className="section__title">{t("settings.payments")}</h2>
        </div>
        <div className="settings-card">
          <Row
            label={t("subscriptions.title")}
            value={activeSubscriptionsLabel(activeSubscriptions, t)}
            onClick={() => navigate("/subscriptions")}
          />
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
        <Segmented<Lang>
          value={lang}
          onChange={setLang}
          options={
            [
              { value: "ru", label: "Русский" },
              { value: "en", label: "English" },
            ] satisfies SegmentedOption<Lang>[]
          }
        />
      </section>

      <section className="section">
        <div className="section__head">
          <h2 className="section__title">{t("settings.theme")}</h2>
        </div>
        <Segmented<Theme>
          value={theme}
          onChange={setTheme}
          className="segmented--three"
          options={
            [
              { value: "system", label: t("settings.theme.system") },
              { value: "light", label: t("settings.theme.light") },
              { value: "dark", label: t("settings.theme.dark") },
            ] satisfies SegmentedOption<Theme>[]
          }
        />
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
