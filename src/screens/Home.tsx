import { useNavigate } from "react-router-dom";

import { ActivityRow } from "../components/ActivityRow.tsx";
import { AssetRow } from "../components/AssetRow.tsx";
import {
  IconChevron,
  IconPlus,
  IconReceive,
  IconRefresh,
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

function assetCountLabel(count: number, lang: "ru" | "en"): string {
  if (lang === "en") return `${count} ${count === 1 ? "asset" : "assets"}`;
  if (count === 1) return "1 актив";
  if (count >= 2 && count <= 4) return `${count} актива`;
  return `${count} активов`;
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
  const initial = name?.name?.[0]?.toUpperCase() ?? "M";
  const notice = !name
    ? {
        title: t("people.ownName"),
        text: "Выберите имя, чтобы получать переводы без длинного адреса.",
        action: t("people.claim"),
        to: "/people",
        icon: <IconPlus size={19} />,
      }
    : !recoveryReady
      ? {
          title: t("recovery.banner"),
          text: "Один файл и пароль. Без них доступ с нового устройства не вернуть.",
          action: t("home.recoveryAction"),
          to: "/settings/recovery",
          icon: <IconWarning size={19} />,
        }
      : undefined;

  return (
    <div className="page home">
      <div className="home-top">
        <div>
          <p className="greeting">{t(greetingKey(new Date().getHours()))}</p>
          <h1 className="home-title">
            {name ? `@${name.name}` : t("home.yourMoney")}
          </h1>
        </div>
        <button
          className="icon-btn"
          onClick={() => void refresh()}
          aria-label={t("home.refresh")}
        >
          {loading ? <Spinner size={17} /> : <IconRefresh size={18} />}
        </button>
      </div>

      <section className="hero" aria-label={t("home.balance")}>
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
              <IconChevron size={13} />
            </label>
          ) : (
            <span className="hero__asset">{primary?.symbol ?? "MBD"}</span>
          )}
        </div>
        <div className="hero__amount">
          {primary ? formatBaseUnits(primary.amount, primary.decimals, lang) : "0"}
          <span>{primary?.symbol ?? "MBD"}</span>
        </div>
        <div className="hero__meta">{assetCountLabel(assets.length, lang)}</div>
      </section>

      <nav className="action-dock" aria-label={t("home.yourMoney")}>
        <button className="dock-action" onClick={() => navigate("/send")}>
          <span className="dock-action__icon">
            <IconSend size={21} />
          </span>
          <span>{t("actions.send")}</span>
        </button>
        <button className="dock-action" onClick={() => navigate("/receive")}>
          <span className="dock-action__icon dock-action__icon--receive">
            <IconReceive size={21} />
          </span>
          <span>{t("actions.receive")}</span>
        </button>
        <button className="dock-action" onClick={() => navigate("/request")}>
          <span className="dock-action__icon dock-action__icon--request">
            <IconRequest size={21} />
          </span>
          <span>{t("actions.request")}</span>
        </button>
      </nav>

      {notice ? (
        <button className="notice" onClick={() => navigate(notice.to)}>
          <span className="notice__icon">{notice.icon}</span>
          <span className="notice__text">
            <strong>{notice.title}</strong>
            <span>{notice.text}</span>
          </span>
          <span className="notice__action">
            {notice.action}
            <IconChevron size={15} />
          </span>
        </button>
      ) : null}

      <div className="home-grid">
        <div className="home-main">
          <section className="section">
            <div className="section__head">
              <h2 className="section__title">{t("home.assets")}</h2>
              <span className="section__meta">{assetCountLabel(assets.length, lang)}</span>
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
              <div className="inline-warning">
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

        <aside className="home-aside">
          <div className="profile-summary">
            <div className="profile-summary__head">
              <span className="avatar avatar--large">{initial}</span>
              <div>
                <strong className="profile-summary__name">
                  {name ? `@${name.name}` : "Без @ника"}
                </strong>
                <span className="profile-summary__address">
                  {shortAddress(address ?? "")}
                </span>
              </div>
            </div>
            <div className={`status-line ${recoveryReady ? "is-ok" : "is-warn"}`}>
              <span className="status-line__dot" />
              {recoveryReady ? "Доступ сохранён" : "Нет файла восстановления"}
            </div>
            <div className="profile-summary__actions">
              <Button variant="secondary" size="sm" onClick={() => navigate("/people")}>
                {name ? "Профиль" : t("people.claim")}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate("/settings/recovery")}
              >
                {recoveryReady ? "Файл готов" : t("home.recoveryAction")}
              </Button>
            </div>
          </div>

          <div className="network-summary">
            <span className="network-summary__dot" />
            <div>
              <strong>devnet</strong>
              <span>mabed-devnet-1</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
