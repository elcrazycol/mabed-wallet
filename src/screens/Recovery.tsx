import { useState, type ChangeEvent } from "react";
import { useNavigate } from "react-router-dom";

import { PageHeader } from "../components/PageHeader.tsx";
import { IconCheck, IconWarning } from "../components/icons.tsx";
import { Button, Field, Modal } from "../components/ui.tsx";
import { checkRecoveryFile, type RecoveryCheck } from "../core/chain.ts";
import { humanizeError } from "../core/errors.ts";
import { shortAddress } from "../core/format.ts";
import type { RecoveryFile } from "../core/vault.ts";
import { useI18n } from "../i18n/index.tsx";
import { useWallet } from "../state/wallet.tsx";

export function Recovery() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { address, recoveryReady, makeRecovery } = useWallet();
  const [passphrase, setPassphrase] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [done, setDone] = useState(false);
  const [checkOpen, setCheckOpen] = useState(false);
  const [checkFile, setCheckFile] = useState<RecoveryFile>();
  const [checkName, setCheckName] = useState("");
  const [checkPass, setCheckPass] = useState("");
  const [checkBusy, setCheckBusy] = useState(false);
  const [checkError, setCheckError] = useState<string>();
  const [checkResult, setCheckResult] = useState<RecoveryCheck>();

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

  const chooseCheck = async (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0];
    if (!selected) return;
    setCheckName(selected.name);
    setCheckError(undefined);
    setCheckResult(undefined);
    try {
      const parsed = JSON.parse(await selected.text()) as RecoveryFile;
      if (parsed.format !== "mabed-wallet-recovery") {
        throw new Error(t("recovery.invalidFile"));
      }
      setCheckFile(parsed);
    } catch (cause) {
      setCheckFile(undefined);
      setCheckError(
        cause instanceof SyntaxError
          ? t("recovery.invalidFile")
          : humanizeError(cause, t),
      );
    }
  };

  const runCheck = async () => {
    if (!checkFile) return;
    setCheckBusy(true);
    setCheckError(undefined);
    setCheckResult(undefined);
    try {
      setCheckResult(await checkRecoveryFile(checkFile, checkPass));
    } catch {
      setCheckError(t("recovery.checkError"));
    } finally {
      setCheckBusy(false);
    }
  };

  const checkOk = Boolean(
    checkResult?.matches && address && checkResult.address === address,
  );

  return (
    <div className="page page--narrow">
      <PageHeader title={t("recovery.title")} />
      <p className="hint">{t("recovery.phraseOnce")}</p>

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
          <Button
            variant="secondary"
            size="md"
            className="btn--full"
            onClick={() => setCheckOpen(true)}
          >
            {t("recovery.check")}
          </Button>
        </div>
      )}

      <Modal
        open={checkOpen}
        onClose={() => setCheckOpen(false)}
        title={t("recovery.checkTitle")}
      >
        <p className="hint">{t("recovery.checkHint")}</p>
        <label className="file-drop">
          <input type="file" accept="application/json,.json" onChange={chooseCheck} hidden />
          <span className="file-drop__title">
            {checkName || t("recovery.file")}
          </span>
          <span className="file-drop__hint">Файл JSON</span>
        </label>
        <Field label={t("recovery.passphrase")}>
          <input
            className="input"
            type="password"
            autoComplete="current-password"
            value={checkPass}
            onChange={(event) => setCheckPass(event.target.value)}
          />
        </Field>

        {checkError ? (
          <div className="banner banner--error">
            <IconWarning size={16} />
            <span>{checkError}</span>
          </div>
        ) : null}
        {checkResult ? (
          <div className={`banner ${checkOk ? "banner--muted" : "banner--warm"}`}>
            {checkOk ? <IconCheck size={16} /> : <IconWarning size={16} />}
            <span>
              {checkOk ? t("recovery.checkOk") : t("recovery.checkWrong")}
              {" "}
              {t("recovery.checkAddress", {
                address: shortAddress(checkResult.address),
              })}
            </span>
          </div>
        ) : null}

        <Button
          variant="primary"
          size="md"
          className="btn--full"
          loading={checkBusy}
          disabled={!checkFile || checkPass.length < 1}
          onClick={() => void runCheck()}
        >
          {t("recovery.check")}
        </Button>
      </Modal>
    </div>
  );
}
