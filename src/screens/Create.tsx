import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { Button, Spinner } from "../components/ui.tsx";
import { IconBack, IconCheck } from "../components/icons.tsx";
import { humanizeError } from "../core/errors.ts";
import { useI18n } from "../i18n/index.tsx";
import { useWallet, type CreateProgress } from "../state/wallet.tsx";
import type { TranslationKey } from "../i18n/ru.ts";

const steps: { key: keyof CreateProgress; label: TranslationKey }[] = [
  { key: "key", label: "create.key" },
  { key: "biometric", label: "create.biometric" },
  { key: "faucet", label: "create.faucet" },
  { key: "account", label: "create.account" },
  { key: "finishing", label: "create.finishing" },
];

export function Create() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { createWallet } = useWallet();
  const [progress, setProgress] = useState<CreateProgress>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const start = async () => {
    setBusy(true);
    setError(undefined);
    setProgress({});
    try {
      await createWallet((next) => setProgress(next));
      navigate("/");
    } catch (cause) {
      setError(humanizeError(cause, t));
    } finally {
      setBusy(false);
    }
  };

  const doneCount = steps.filter((step) => progress[step.key]).length;

  return (
    <div className="gate">
      <div className="gate__inner create">
        <button
          className="back-arrow"
          onClick={() => navigate("/")}
          aria-label={t("common.back")}
        >
          <IconBack size={24} />
        </button>
        <div className="gate-brand">
          <img className="brand__mark brand__mark--small brand__mark--img" src="/mbd-logo.png" alt="" />
          <span>mabed wallet</span>
        </div>
        <h1 className="gate__title">{t("create.title")}</h1>
        <p className="gate__subtitle">{t("create.subtitle")}</p>

        <ol className="progress-list">
          {steps.map((step, index) => {
            const done = Boolean(progress[step.key]);
            const current = !done && index === doneCount && busy;
            return (
              <li
                key={step.key}
                className={`progress-item ${done ? "is-done" : ""} ${
                  current ? "is-current" : ""
                }`}
              >
                <span className="progress-item__mark">
                  {done ? (
                    <IconCheck size={15} />
                  ) : current ? (
                    <Spinner size={14} />
                  ) : (
                    <span className="progress-item__dot" />
                  )}
                </span>
                <span>{t(step.label)}</span>
              </li>
            );
          })}
        </ol>

        {error ? (
          <div className="banner banner--error">
            <strong>{t("create.error")}</strong>
            <span>{error}</span>
          </div>
        ) : null}

        {!busy ? (
          <Button variant="primary" size="md" className="btn--full" onClick={start}>
            {error ? t("create.tryAgain") : t("common.continue")}
          </Button>
        ) : null}

        <p className="gate__note">
          {t("welcome.note")}
        </p>
      </div>
    </div>
  );
}
