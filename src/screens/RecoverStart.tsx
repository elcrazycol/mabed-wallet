import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { IconBack, IconWarning } from "../components/icons.tsx";
import { Button } from "../components/ui.tsx";
import { humanizeError } from "../core/errors.ts";
import { useI18n } from "../i18n/index.tsx";
import { useWallet } from "../state/wallet.tsx";

export function RecoverStart() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { lookupRecoveryTarget, startRecovery } = useWallet();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const start = async () => {
    if (!value.trim()) return;
    setBusy(true);
    setError(undefined);
    try {
      const target = await lookupRecoveryTarget(value);
      if (!target) {
        setError(t("recovery.targetNotFound"));
        return;
      }
      await startRecovery(target);
    } catch (cause) {
      setError(humanizeError(cause, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="recovery-flow">
      <div className="recovery-flow__inner">
        <div className="recovery-flow__top">
          <button
            className="back-arrow"
            type="button"
            onClick={() => navigate("/")}
            aria-label={t("common.back")}
          >
            <IconBack size={22} />
          </button>
          <div className="recovery-flow__brand">
            <img src="/mbd-logo.png" alt="" />
            <span>mabed wallet</span>
          </div>
          <span />
        </div>

        <h1 className="recovery-flow__title">{t("recovery.guardianTitle")}</h1>
        <p className="recovery-flow__lead">{t("recovery.startLead")}</p>

        <label className="send-island">
          <span className="send-island__label">{t("recovery.guardianOld")}</span>
          <input
            className="send-island__input"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={t("recovery.guardianPlaceholder")}
            spellCheck={false}
            autoCapitalize="none"
            autoCorrect="off"
            onKeyDown={(event) => {
              if (event.key === "Enter") void start();
            }}
          />
        </label>

        {error ? (
          <div className="banner banner--error">
            <IconWarning size={16} />
            <span>{error}</span>
          </div>
        ) : null}

        <Button
          variant="ghost"
          size="md"
          className="btn--full request-create"
          loading={busy}
          disabled={!value.trim()}
          onClick={() => void start()}
        >
          {t("recovery.guardianContinue")}
        </Button>
        <p className="hint">{t("recovery.startHint")}</p>
      </div>
    </div>
  );
}
