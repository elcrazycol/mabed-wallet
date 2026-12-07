import { useNavigate } from "react-router-dom";

import { IconArrowDownLeft, IconSend, IconSpark } from "../components/icons.tsx";
import { useI18n } from "../i18n/index.tsx";

export function Welcome() {
  const { t } = useI18n();
  const navigate = useNavigate();

  return (
    <div className="welcome-screen">
      <div className="welcome-content">
        <div className="welcome-brand">
          <span className="welcome-logo">
            <img src="/mbd-logo.png" alt="" />
          </span>
          <span className="welcome-wordmark">mabed wallet</span>
        </div>

        <h1 className="welcome-title">{t("welcome.title")}</h1>
        <p className="welcome-subtitle">{t("welcome.subtitle")}</p>

        <div className="welcome-actions">
          <button
            className="btn btn--primary btn--md btn--on-dark"
            onClick={() => navigate("/create")}
          >
            {t("welcome.create")}
          </button>
          <button
            className="btn btn--ghost btn--md btn--on-dark-ghost"
            onClick={() => navigate("/import")}
          >
            {t("welcome.import")}
          </button>
          <button
            className="welcome-link"
            onClick={() => navigate("/recover")}
          >
            {t("welcome.guardianRecovery")}
          </button>
        </div>

        <p className="welcome-note">{t("welcome.note")}</p>
      </div>

      <div className="welcome-preview" aria-hidden="true">
        <div className="preview-wallet">
          <div className="preview-balance">
            <span className="preview-balance__label">Ваш баланс</span>
            <strong className="preview-balance__amount">12 400 <small>MBD</small></strong>
            <span className="preview-balance__chip">devnet</span>
          </div>
          <div className="preview-dock">
            <span><IconSend size={18} />Отправить</span>
            <span><IconArrowDownLeft size={18} />Получить</span>
            <span><IconSpark size={18} />Запросить</span>
          </div>
          <div className="preview-assets">
            <div>
              <span className="preview-token preview-token--blue">M</span>
              <span className="preview-asset-name">Mabed<small>MBD</small></span>
              <strong>12 400</strong>
            </div>
            <div>
              <span className="preview-token preview-token--green">C</span>
              <span className="preview-asset-name">Coffee<small>BEAN</small></span>
              <strong>300</strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
