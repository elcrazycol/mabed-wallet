import { useState } from "react";

import { PageHeader } from "../components/PageHeader.tsx";
import {
  IconFingerprint,
  IconWarning,
} from "../components/icons.tsx";
import { Button, CopyButton } from "../components/ui.tsx";
import { humanizeError } from "../core/errors.ts";
import { useI18n } from "../i18n/index.tsx";
import { useWallet } from "../state/wallet.tsx";

export function Phrase() {
  const { t } = useI18n();
  const { revealPhrase } = useWallet();
  const [phrase, setPhrase] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const reveal = async () => {
    setBusy(true);
    setError(undefined);
    try {
      setPhrase(await revealPhrase());
    } catch (cause) {
      setError(humanizeError(cause, t));
    } finally {
      setBusy(false);
    }
  };

  const words = phrase?.split(/\s+/).filter(Boolean) ?? [];

  return (
    <div className="page page--narrow">
      <PageHeader title={t("phrase.title")} />

      <div className="banner banner--warm">
        <IconWarning size={17} />
        <span>{t("phrase.warning")}</span>
      </div>

      {!phrase ? (
        <div className="form-card">
          <p className="hint">{t("phrase.subtitle")}</p>
          <p className="hint">{t("phrase.advanced")}</p>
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
            onClick={() => void reveal()}
          >
            <IconFingerprint size={18} />
            {t("phrase.reveal")}
          </Button>
          <p className="hint hint--center">{t("phrase.biometric")}</p>
        </div>
      ) : (
        <div className="form-card">
          <div className="phrase-grid">
            {words.map((word, index) => (
              <span className="phrase-word" key={`${word}-${index}`}>
                <span className="phrase-word__index">{index + 1}</span>
                {word}
              </span>
            ))}
          </div>
          <CopyButton
            value={phrase}
            label={t("phrase.copy")}
            toastLabel={t("phrase.copied")}
          />
          <p className="hint">{t("phrase.offline")}</p>
          <p className="hint">{t("phrase.stale")}</p>
          <Button
            variant="secondary"
            size="md"
            className="btn--full"
            onClick={() => setPhrase(undefined)}
          >
            {t("phrase.saved")}
          </Button>
        </div>
      )}
    </div>
  );
}
