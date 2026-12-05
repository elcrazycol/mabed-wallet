import { useState } from "react";

import { Button } from "../components/ui.tsx";
import { IconLock, IconWarning } from "../components/icons.tsx";
import { config } from "../core/config.ts";
import { humanizeError } from "../core/errors.ts";
import { shortAddress } from "../core/format.ts";
import { useI18n } from "../i18n/index.tsx";
import { useWallet } from "../state/wallet.tsx";
import { Import } from "./Import.tsx";

export function Unlock() {
  const { t } = useI18n();
  const { vault, biometricOk, unlock, reset } = useWallet();
  const [mode, setMode] = useState<"unlock" | "import">("unlock");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [confirmReset, setConfirmReset] = useState(false);

  const doUnlock = async (insecure = false) => {
    setBusy(true);
    setError(undefined);
    try {
      await unlock(insecure);
    } catch (cause) {
      setError(humanizeError(cause, t));
    } finally {
      setBusy(false);
    }
  };

  if (mode === "import") {
    return (
      <div className="gate">
        <div className="gate__inner">
          <Import embedded onBack={() => setMode("unlock")} />
        </div>
      </div>
    );
  }

  return (
    <div className="gate">
      <div className="gate__inner unlock">
        <div className="unlock__mark">
          <IconLock size={26} />
        </div>
        <p className="eyebrow">{t("unlock.eyebrow")}</p>
        <h1 className="gate__title">{t("unlock.title")}</h1>
        <p className="gate__subtitle">{t("unlock.subtitle")}</p>

        <div className="unlock__account">
          <span className="unlock__name">
            {vault?.displayName || t("app.name")}
          </span>
          <span className="unlock__address">
            {vault?.address ? shortAddress(vault.address) : ""}
          </span>
        </div>

        {!biometricOk ? (
          <div className="banner banner--muted">
            <IconWarning size={17} />
            <span>{t("biometric.unavailableText")}</span>
          </div>
        ) : null}

        {error ? <div className="banner banner--error">{error}</div> : null}

        <Button
          variant="primary"
          size="md"
          className="btn--full"
          loading={busy}
          onClick={() => void doUnlock(false)}
        >
          {t("unlock.button")}
        </Button>

        {config.insecureUnlock ? (
          <button className="text-link" onClick={() => void doUnlock(true)}>
            {t("unlock.dev")}
          </button>
        ) : null}

        <div className="unlock__links">
          <button className="text-link" onClick={() => setMode("import")}>
            {t("unlock.recover")}
          </button>
          {confirmReset ? (
            <div className="confirm-inline">
              <span>{t("unlock.resetConfirm")}</span>
              <div className="confirm-inline__actions">
                <button className="text-link" onClick={() => setConfirmReset(false)}>
                  {t("common.cancel")}
                </button>
                <button className="text-link text-link--danger" onClick={() => void reset()}>
                  {t("unlock.reset")}
                </button>
              </div>
            </div>
          ) : (
            <button
              className="text-link text-link--muted"
              onClick={() => setConfirmReset(true)}
            >
              {t("unlock.reset")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
