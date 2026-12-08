import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";

import { shortAddress } from "../core/format.ts";
import { useI18n } from "../i18n/index.tsx";
import { useWallet } from "../state/wallet.tsx";
import {
  IconBack,
  IconChevronDown,
  IconLock,
  IconMore,
  IconPeople,
  IconScan,
  IconSettings,
  IconWallet,
} from "./icons.tsx";

const navItems = [
  { to: "/", labelKey: "nav.wallet" as const, icon: IconWallet, end: true },
  { to: "/people", labelKey: "nav.people" as const, icon: IconPeople, end: false },
  { to: "/settings", labelKey: "nav.more" as const, icon: IconMore, end: false },
];

export function Layout() {
  const { t } = useI18n();
  const { name, address, lock } = useWallet();
  const location = useLocation();
  const navigate = useNavigate();
  const showBack = !["/", "/people", "/settings"].includes(location.pathname);
  const backTo = location.pathname.startsWith("/settings/")
    ? "/settings"
    : location.pathname.startsWith("/subscriptions/")
      ? "/subscriptions"
      : location.pathname.startsWith("/subscriptions")
        ? "/settings"
        : location.pathname.startsWith("/pay/")
          ? "/activity"
          : "/";

  const goBack = () => {
    if (location.key !== "default") navigate(-1);
    else navigate(backTo);
  };
  const initial = name?.name?.[0]?.toUpperCase() ?? "M";
  const accountLabel = name ? `@${name.name}` : address ? shortAddress(address) : "";

  return (
    <div className="shell">
      <aside className="sidebar">
        <NavLink to="/" className="brand" aria-label="Mabed Wallet">
          <img className="brand__mark brand__mark--img" src="/mbd-logo.png" alt="" />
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
          <NavLink
            to="/scan"
            className={({ isActive }) =>
              `side-link ${isActive ? "side-link--active" : ""}`
            }
          >
            <IconScan size={20} />
            <span>{t("scan.open")}</span>
          </NavLink>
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
        {showBack ? (
          <button
            className="icon-btn"
            onClick={goBack}
            aria-label={t("common.back")}
          >
            <IconBack size={22} />
          </button>
        ) : (
          <NavLink to="/scan" className="icon-btn" aria-label={t("scan.open")}>
            <IconScan size={20} />
          </NavLink>
        )}
        <NavLink to="/settings" className="account-switch">
          <span className="avatar avatar--small">{initial}</span>
          <span className="account-switch__text">
            <strong>{name ? `@${name.name}` : "Mabed Wallet"}</strong>
            <small>devnet</small>
          </span>
          <IconChevronDown size={14} />
        </NavLink>
        <NavLink to="/settings" className="icon-btn" aria-label={t("settings.title")}>
          <IconSettings size={20} />
        </NavLink>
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
