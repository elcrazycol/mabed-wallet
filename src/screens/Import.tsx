import { useState, type ChangeEvent } from "react";
import { useNavigate } from "react-router-dom";

import { Button, Field } from "../components/ui.tsx";
import { IconBack } from "../components/icons.tsx";
import { humanizeError } from "../core/errors.ts";
import type { RecoveryFile } from "../core/vault.ts";
import { useI18n } from "../i18n/index.tsx";
import { useWallet } from "../state/wallet.tsx";

export function Import({
  embedded = false,
  onBack,
}: {
  embedded?: boolean;
  onBack?: () => void;
}) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { importRecovery } = useWallet();
  const [file, setFile] = useState<RecoveryFile>();
  const [fileName, setFileName] = useState("");
  const [passphrase, setPassphrase] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    setError(undefined);
    const selected = event.target.files?.[0];
    if (!selected) return;
    setFileName(selected.name);
    try {
      const parsed = JSON.parse(await selected.text()) as RecoveryFile;
      if (parsed.format !== "mabed-wallet-recovery") {
        throw new Error(t("recovery.invalidFile"));
      }
      setFile(parsed);
    } catch (cause) {
      setFile(undefined);
      setError(
        cause instanceof SyntaxError
          ? t("recovery.invalidFile")
          : humanizeError(cause, t),
      );
    }
  };

  const submit = async () => {
    if (!file) {
      setError(t("recovery.invalidFile"));
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      await importRecovery(file, passphrase);
      navigate("/");
    } catch (cause) {
      setError(humanizeError(cause, t));
    } finally {
      setBusy(false);
    }
  };

  const content = (
    <>
      {!embedded ? (
        <button
          className="back-arrow"
          onClick={() => navigate("/")}
          aria-label={t("common.back")}
        >
          <IconBack size={24} />
        </button>
      ) : null}
      <div className="gate-brand">
        <img className="brand__mark brand__mark--small brand__mark--img" src="/mbd-logo.png" alt="" />
        <span>mabed wallet</span>
      </div>
      <h1 className="gate__title">{t("recovery.importTitle")}</h1>
      <p className="gate__subtitle">{t("recovery.importSubtitle")}</p>

      <label className="file-drop">
        <input
          type="file"
          accept="application/json,.json"
          onChange={choose}
          hidden
        />
        <span className="file-drop__title">
          {fileName || t("recovery.file")}
        </span>
        <span className="file-drop__hint">Файл JSON</span>
      </label>

      <Field
        label={t("recovery.passphrase")}
        hint={t("recovery.passphraseHint")}
      >
        <input
          className="input"
          type="password"
          autoComplete="current-password"
          value={passphrase}
          onChange={(event) => setPassphrase(event.target.value)}
        />
      </Field>

      {error ? <div className="banner banner--error">{error}</div> : null}

      <Button
        variant="primary"
        size="md"
        className="btn--full"
        loading={busy}
        disabled={!file || passphrase.length < 1}
        onClick={submit}
      >
        {busy ? t("recovery.importing") : t("recovery.import")}
      </Button>

      {embedded && onBack ? (
        <button className="text-link" onClick={onBack}>
          {t("common.back")}
        </button>
      ) : null}
    </>
  );

  if (embedded) return <div className="unlock-panel">{content}</div>;
  return (
    <div className="gate">
      <div className="gate__inner">{content}</div>
    </div>
  );
}
