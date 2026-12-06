import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";

import { SlideToConfirm } from "../components/SlideToConfirm.tsx";
import { IconWarning } from "../components/icons.tsx";
import { humanizeError } from "../core/errors.ts";
import { formatBaseUnits, shortAddress } from "../core/format.ts";
import { clearSendDraft, type SendReviewDraft } from "../core/sendDraft.ts";
import { useI18n } from "../i18n/index.tsx";
import { useToast } from "../state/toast.tsx";
import { useWallet } from "../state/wallet.tsx";

export function SendConfirm() {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { send } = useWallet();
  const [error, setError] = useState<string>();

  const draft = location.state as SendReviewDraft | null;
  if (!draft?.to || !draft.amountBase) {
    return <Navigate to="/send" replace />;
  }

  const amount = formatBaseUnits(draft.amountBase, draft.decimals, lang);
  const label = draft.label || shortAddress(draft.to);
  const named = label.startsWith("@");

  const confirm = async () => {
    setError(undefined);
    try {
      await send({
        to: draft.to,
        amount: draft.amountBase,
        denom: draft.denom,
        memo: draft.memo,
      });
      clearSendDraft();
      toast.show(t("send.success"), "success");
      navigate("/", { replace: true });
    } catch (cause) {
      setError(humanizeError(cause, t));
      throw cause;
    }
  };

  return (
    <div className="page page--narrow send-confirm">
      <div className="send-confirm__top">
        <span className="send-confirm__question">{t("send.confirmQuestion")}</span>
        <button
          className="text-link"
          type="button"
          onClick={() => navigate("/send")}
        >
          {t("send.edit")}
        </button>
      </div>

      <section className="send-confirm__hero">
        <span className="send-confirm__eyebrow">{t("send.dockLabel")}</span>
        <div className="send-confirm__amount">
          {amount}
          <span>{draft.symbol}</span>
        </div>
        <div className="send-confirm__recipient">
          <span className="send-review__avatar">
            {label.replace("@", "").slice(0, 1).toUpperCase()}
          </span>
          <span className="send-review__person">
            <strong>{named ? label : shortAddress(draft.to)}</strong>
            {named ? (
              <small className="mono">{shortAddress(draft.to)}</small>
            ) : null}
          </span>
        </div>
      </section>

      <div className="send-confirm__details">
        <div className="send-confirm__row">
          <span>{t("send.recipient")}</span>
          <strong className="mono">{draft.to}</strong>
        </div>
        <div className="send-confirm__row">
          <span>{t("send.asset")}</span>
          <strong>{draft.symbol}</strong>
        </div>
        {draft.memo ? (
          <div className="send-confirm__row">
            <span>{t("send.memo")}</span>
            <strong>{draft.memo}</strong>
          </div>
        ) : null}
      </div>

      <div className="send-confirm__slide">
        {error ? (
          <div className="banner banner--error">
            <IconWarning size={16} />
            <span>{error}</span>
          </div>
        ) : null}
        <SlideToConfirm
          label={t("send.slide")}
          releaseLabel={t("send.release")}
          sendingLabel={t("send.sending")}
          onConfirm={confirm}
        />
        <p className="send-confirm__hint">{t("send.slideHint")}</p>
      </div>
    </div>
  );
}
