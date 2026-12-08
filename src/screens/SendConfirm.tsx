import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";

import { FeeQuote } from "../components/FeeQuote.tsx";
import { SlideToConfirm } from "../components/SlideToConfirm.tsx";
import { estimateTransfer } from "mabed-sdk";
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
      <section className="send-confirm__hero">
        <span className="send-confirm__eyebrow">{t("send.dockLabel")}</span>
        <div className="send-confirm__amount">
          {amount}
          <span>{draft.symbol}</span>
        </div>
        <div className="send-confirm__recipient">
          <strong>{named ? label : shortAddress(draft.to)}</strong>
          {named ? (
            <span className="mono">{shortAddress(draft.to)}</span>
          ) : null}
        </div>
      </section>

      <div className="send-confirm__bubbles">
        <div className="send-confirm__bubble">
          <span className="send-confirm__bubble-label">{t("send.recipient")}</span>
          <span className="send-confirm__bubble-value mono">{draft.to}</span>
        </div>
        <div className="send-confirm__bubble">
          <span className="send-confirm__bubble-label">{t("send.asset")}</span>
          <span className="send-confirm__bubble-value">{draft.symbol}</span>
        </div>
        {draft.memo ? (
          <div className="send-confirm__bubble">
            <span className="send-confirm__bubble-label">{t("send.memo")}</span>
            <span className="send-confirm__bubble-value">{draft.memo}</span>
          </div>
        ) : null}
      </div>

      <FeeQuote
        quote={(ctx) =>
          estimateTransfer(ctx, {
            to: draft.to,
            amount: draft.amountBase,
            denom: draft.denom,
            memo: draft.memo,
          })
        }
        deps={[draft.to, draft.amountBase, draft.denom, draft.memo]}
      />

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
      </div>
    </div>
  );
}
