import { useState } from "react";

import { Button } from "../components/ui.tsx";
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
      <div className="unlock-screen">
        <div className="unlock-screen__inner">
          <div className="unlock-card unlock-card--wide">
            <Import embedded onBack={() => setMode("unlock")} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="unlock-screen">
      <div className="unlock-screen__inner">
        <div className="unlock-logo">
          <img src="/mbd-logo.png" alt="" />
        </div>
        <h1 className="unlock-account">
          {vault?.displayName || "Mabed Wallet"}
        </h1>
        <p className="unlock-address">
          {vault?.address ? shortAddress(vault.address) : ""}
        </p>

        <div className="unlock-card">
          <div className="unlock-card__head">
            <h2 className="unlock-card__title">{t("unlock.title")}</h2>
            <p className="unlock-card__hint">
              {biometricOk ? t("unlock.hint") : t("biometric.unavailableShort")}
            </p>
          </div>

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
            <button className="text-link unlock-dev" onClick={() => void doUnlock(true)}>
              {t("unlock.dev")}
            </button>
          ) : null}

          <div className="unlock-card__links">
            <button className="text-link" onClick={() => setMode("import")}>
              {t("unlock.recover")}
            </button>
            {!confirmReset ? (
              <button
                className="text-link text-link--muted"
                onClick={() => setConfirmReset(true)}
              >
                {t("unlock.reset")}
              </button>
            ) : null}
          </div>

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
          ) : null}
        </div>
      </div>
    </div>
  );
}
