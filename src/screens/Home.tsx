import { useNavigate } from "react-router-dom";

import { ActivityRow } from "../components/ActivityRow.tsx";
import { AssetRow } from "../components/AssetRow.tsx";
import { PageHeader } from "../components/PageHeader.tsx";
import {
  IconChevron,
  IconPlus,
  IconReceive,
  IconRequest,
  IconSend,
  IconWarning,
} from "../components/icons.tsx";
import { Button, EmptyState, Spinner } from "../components/ui.tsx";
import { formatBaseUnits, shortAddress } from "../core/format.ts";
import { useI18n } from "../i18n/index.tsx";
import { useWallet } from "../state/wallet.tsx";

function greetingKey(hour: number) {
  if (hour < 11) return "home.morning" as const;
  if (hour < 18) return "home.day" as const;
  return "home.evening" as const;
}

export function Home() {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const {
    name,
    address,
    assets,
    primary,
    history,
    historyDegraded,
    recoveryReady,
    loading,
    refresh,
    setPrimaryDenom,
  } = useWallet();

  const recent = history.slice(0, 6);

  return (
    <div className="page">
      <PageHeader
        eyebrow={t(greetingKey(new Date().getHours()))}
        title={t("home.yourMoney")}
        subtitle={
          name
            ? `@${name.name} · ${t("home.network")} devnet`
            : `${shortAddress(address ?? "")} · ${t("home.network")} devnet`
        }
        actions={
          <Button variant="ghost" size="sm" onClick={() => void refresh()}>
            {loading ? <Spinner size={15} /> : null}
            {t("home.refresh")}
          </Button>
        }
      />

      {!recoveryReady ? (
        <button
          className="banner banner--warm banner--button"
          onClick={() => navigate("/settings/recovery")}
        >
          <IconWarning size={18} />
          <span className="banner__text">
            <strong>{t("recovery.banner")}</strong>
            <span>{t("recovery.bannerText")}</span>
          </span>
          <span className="banner__action">
            {t("home.recoveryAction")}
            <IconChevron size={15} />
          </span>
        </button>
      ) : null}

      {!name ? (
        <button
          className="banner banner--plain banner--button"
          onClick={() => navigate("/people")}
        >
          <IconPlus size={18} />
          <span className="banner__text">
            <strong>{t("people.ownName")}</strong>
            <span>{t("people.nameRules")}</span>
          </span>
          <span className="banner__action">
            {t("people.claim")}
            <IconChevron size={15} />
          </span>
        </button>
      ) : null}

      <section className="hero">
        <div className="hero__top">
          <span className="hero__label">{t("home.balance")}</span>
          {assets.length > 1 ? (
            <label className="hero__switch">
              <span className="sr-only">{t("send.asset")}</span>
              <select
                value={primary?.denom ?? "umbd"}
                onChange={(event) => setPrimaryDenom(event.target.value)}
              >
                {assets.map((asset) => (
                  <option key={asset.denom} value={asset.denom}>
                    {asset.symbol}
                  </option>
                ))}
              </select>
              <IconChevron size={14} />
            </label>
          ) : null}
        </div>
        <div className="hero__amount">
          {primary
            ? formatBaseUnits(primary.amount, primary.decimals, lang)
            : "0"}
          <span>{primary?.symbol ?? "MBD"}</span>
        </div>
        <div className="hero__meta">
          {assets.length > 0
            ? `${assets.length} ${assets.length === 1 ? "актив" : "актива"} · ${t("home.unlocked")}`
            : t("home.noAssets")}
        </div>

        <div className="hero__actions">
          <button className="action" onClick={() => navigate("/send")}>
            <span className="action__icon">
              <IconSend size={20} />
            </span>
            <span>{t("actions.send")}</span>
          </button>
          <button className="action" onClick={() => navigate("/receive")}>
            <span className="action__icon">
              <IconReceive size={20} />
            </span>
            <span>{t("actions.receive")}</span>
          </button>
          <button className="action" onClick={() => navigate("/request")}>
            <span className="action__icon">
              <IconRequest size={20} />
            </span>
            <span>{t("actions.request")}</span>
          </button>
        </div>
      </section>

      <section className="section">
        <div className="section__head">
          <h2 className="section__title">{t("home.assets")}</h2>
          <span className="muted">{assets.length}</span>
        </div>
        {assets.length === 0 ? (
          <EmptyState
            title={t("home.noAssets")}
            text={t("send.noAssets")}
            action={
              <Button variant="secondary" size="sm" onClick={() => navigate("/receive")}>
                {t("actions.receive")}
              </Button>
            }
          />
        ) : (
          <div className="list list--card">
            {assets.map((asset) => (
              <AssetRow
                key={asset.denom}
                asset={asset}
                lang={lang}
                onClick={() =>
                  navigate(`/send?denom=${encodeURIComponent(asset.denom)}`)
                }
              />
            ))}
          </div>
        )}
      </section>

      <section className="section">
        <div className="section__head">
          <h2 className="section__title">{t("home.recent")}</h2>
          {history.length > 0 ? (
            <button className="text-link" onClick={() => navigate("/activity")}>
              {t("home.seeAll")}
            </button>
          ) : null}
        </div>
        {historyDegraded ? (
          <div className="banner banner--muted">
            <IconWarning size={16} />
            <span>{t("home.historyUnavailable")}</span>
          </div>
        ) : null}
        {recent.length === 0 ? (
          <EmptyState
            title={t("home.noActivity")}
            action={
              <Button variant="secondary" size="sm" onClick={() => navigate("/send")}>
                {t("actions.send")}
              </Button>
            }
          />
        ) : (
          <div className="list list--activity">
            {recent.map((item) => (
              <ActivityRow key={item.id} item={item} assets={assets} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
