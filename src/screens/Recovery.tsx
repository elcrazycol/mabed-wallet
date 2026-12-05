import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { PageHeader } from "../components/PageHeader.tsx";
import { IconBack, IconCheck, IconWarning } from "../components/icons.tsx";
import { Button, Field } from "../components/ui.tsx";
import { humanizeError } from "../core/errors.ts";
import { useI18n } from "../i18n/index.tsx";
import { useWallet } from "../state/wallet.tsx";

export function Recovery() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { recoveryReady, makeRecovery } = useWallet();
  const [passphrase, setPassphrase] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [done, setDone] = useState(false);

  const download = async () => {
    if (passphrase.length < 8) {
      setError(t("recovery.passphraseHint"));
      return;
    }
    if (passphrase !== confirm) {
      setError(t("recovery.wrongPassphrase"));
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      await makeRecovery(passphrase);
      setDone(true);
    } catch (cause) {
      setError(humanizeError(cause, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page page--narrow">
      <PageHeader
        title={t("recovery.title")}
        subtitle={t("recovery.subtitle")}
        actions={
          <button className="back-link" onClick={() => navigate("/settings")}>
            <IconBack size={17} />
            {t("common.back")}
          </button>
        }
      />

      {done ? (
        <div className="created-card">
          <div className="created-card__head">
            <span className="created-card__icon">
              <IconCheck size={18} />
            </span>
            <div>
              <h2 className="created-card__title">{t("recovery.done")}</h2>
              <p className="created-card__text">{t("recovery.doneText")}</p>
            </div>
          </div>
          <Button variant="primary" size="md" className="btn--full" onClick={() => navigate("/settings")}>
            {t("common.done")}
          </Button>
        </div>
      ) : (
        <div className="form-card">
          {recoveryReady ? (
            <div className="banner banner--warm">
              <IconCheck size={17} />
              <span>{t("settings.recoveryReady")}</span>
            </div>
          ) : null}
          <div className="banner banner--muted">
            <IconWarning size={17} />
            <span>{t("recovery.warning")}</span>
          </div>
          <Field label={t("recovery.passphrase")} hint={t("recovery.passphraseHint")}>
            <input
              className="input"
              type="password"
              autoComplete="new-password"
              value={passphrase}
              onChange={(event) => setPassphrase(event.target.value)}
            />
          </Field>
          <Field label={t("common.confirm")}>
            <input
              className="input"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
            />
          </Field>
          {error ? (
            <div className="banner banner--error">
              <IconWarning size={16} />
              <span>{error}</span>
            </div>
          ) : null}
          <Button
            variant="primary"
            size="md"
            className="btn--full"
            loading={busy}
            onClick={() => void download()}
          >
            {t("recovery.download")}
          </Button>
        </div>
      )}
    </div>
  );
}
