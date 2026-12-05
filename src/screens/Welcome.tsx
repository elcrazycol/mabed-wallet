import { useNavigate } from "react-router-dom";

import { useI18n } from "../i18n/index.tsx";
import { IconArrowUpRight, IconLock } from "../components/icons.tsx";

export function Welcome() {
  const { t } = useI18n();
  const navigate = useNavigate();

  return (
    <div className="gate">
      <div className="welcome">
        <div className="welcome__copy">
          <div className="welcome__brand">
            <span className="brand__mark brand__mark--large">m</span>
            <span className="welcome__wordmark">mabed</span>
          </div>

          <p className="eyebrow">{t("welcome.eyebrow")}</p>
          <h1 className="welcome__title">{t("welcome.title")}</h1>
          <p className="welcome__subtitle">{t("welcome.subtitle")}</p>

          <div className="welcome__actions">
            <button
              className="btn btn--primary btn--md btn--full"
              onClick={() => navigate("/create")}
            >
              {t("welcome.create")}
              <IconArrowUpRight size={18} />
            </button>
            <button
              className="btn btn--ghost btn--md btn--full"
              onClick={() => navigate("/import")}
            >
              {t("welcome.import")}
            </button>
          </div>

          <div className="welcome__note">
            <IconLock size={16} />
            <span>{t("welcome.note")}</span>
          </div>
        </div>

        <div className="welcome__aside" aria-hidden="true">
          <div className="preview-card">
            <div className="preview-card__top">
              <span className="preview-card__name">@anna</span>
              <span className="preview-card__pill">MBD</span>
            </div>
            <div className="preview-card__amount">12,40</div>
            <div className="preview-card__meta">2 актива · devnet</div>
            <div className="preview-card__rule" />
            <div className="preview-card__row">
              <span>Кофе</span>
              <span>−0,35 MBD</span>
            </div>
            <div className="preview-card__row preview-card__row--muted">
              <span>От @maks</span>
              <span>+2,00 MBD</span>
            </div>
            <div className="preview-card__stamp">без сид-фразы</div>
          </div>
        </div>
      </div>
    </div>
  );
}
