import { NavLink, Outlet } from "react-router-dom";

import { shortAddress } from "../core/format.ts";
import { useI18n } from "../i18n/index.tsx";
import { useWallet } from "../state/wallet.tsx";
import { IconLock, IconMore, IconPeople, IconWallet } from "./icons.tsx";

const navItems = [
  { to: "/", labelKey: "nav.wallet" as const, icon: IconWallet, end: true },
  { to: "/people", labelKey: "nav.people" as const, icon: IconPeople, end: false },
  { to: "/settings", labelKey: "nav.more" as const, icon: IconMore, end: false },
];

export function Layout() {
  const { t } = useI18n();
  const { name, address, lock } = useWallet();
  const initial = name?.name?.[0]?.toUpperCase() ?? "M";
  const accountLabel = name ? `@${name.name}` : address ? shortAddress(address) : "";

  return (
    <div className="shell">
      <aside className="sidebar">
        <NavLink to="/" className="brand" aria-label="Mabed Wallet">
          <span className="brand__mark">m</span>
          <span className="brand__text">
            <span className="brand__name">mabed</span>
            <span className="brand__tag">wallet</span>
          </span>
        </NavLink>

        <nav className="sidebar__nav" aria-label="Разделы">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `side-link ${isActive ? "side-link--active" : ""}`
                }
              >
                <Icon size={20} />
                <span>{t(item.labelKey)}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar__footer">
          <div className="network-card">
            <span className="network-card__dot" />
            <div>
              <span className="network-card__label">Сеть</span>
              <span className="network-card__value">devnet</span>
            </div>
          </div>
          <div className="account-card">
            <span className="avatar avatar--small avatar--on-dark">{initial}</span>
            <div className="account-card__text">
              <span className="account-card__name">{accountLabel}</span>
              <span className="account-card__address">
                {address ? shortAddress(address) : ""}
              </span>
            </div>
            <button
              className="icon-btn icon-btn--on-dark"
              onClick={lock}
              aria-label={t("settings.lock")}
              title={t("settings.lock")}
            >
              <IconLock size={17} />
            </button>
          </div>
        </div>
      </aside>

      <header className="mobile-top">
        <NavLink to="/" className="brand brand--compact" aria-label="Mabed Wallet">
          <span className="brand__mark">m</span>
          <span className="brand__name">mabed</span>
        </NavLink>
        <div className="mobile-top__right">
          <span className="network-pill">
            <span className="dot" />
            devnet
          </span>
          <NavLink to="/settings" className="avatar avatar--small" aria-label="Профиль">
            {initial}
          </NavLink>
          <button className="icon-btn" onClick={lock} aria-label={t("settings.lock")}>
            <IconLock size={18} />
          </button>
        </div>
      </header>

      <main className="main">
        <div className="main__inner">
          <Outlet />
        </div>
      </main>

      <nav className="bottom-nav" aria-label="Разделы">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `bottom-link ${isActive ? "bottom-link--active" : ""}`
              }
            >
              <Icon size={21} />
              <span>{t(item.labelKey)}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
