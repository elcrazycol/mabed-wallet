import { useState } from "react";

import { FeeQuote } from "../components/FeeQuote.tsx";
import { Button, Modal } from "../components/ui.tsx";
import { humanizeError } from "../core/errors.ts";
import { shortAddress } from "../core/format.ts";
import { useI18n } from "../i18n/index.tsx";
import { useWallet } from "../state/wallet.tsx";
import { estimateCreateAccount } from "mabed-sdk";

export function NeedsAccount() {
  const { t } = useI18n();
  const { address, ensureAccount, reset } = useWallet();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [confirmReset, setConfirmReset] = useState(false);

  const run = async () => {
    setBusy(true);
    setError(undefined);
    try {
      await ensureAccount();
    } catch (cause) {
      setError(humanizeError(cause, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="unlock-screen">
      <div className="unlock-top">
        <img className="unlock-top__mark" src="/mbd-logo.png" alt="" />
        <span className="unlock-top__name">mabed wallet</span>
      </div>

      <div className="unlock-content">
        <div className="unlock-identity">
          <p className="unlock-eyebrow">Mabed Wallet</p>
          <h1 className="unlock-name">
            {address ? shortAddress(address) : "Mabed Wallet"}
          </h1>
          <p className="unlock-note">{t("errors.accountMissing")}</p>
        </div>

        <div className="unlock-actions">
          {error ? <div className="banner banner--error">{error}</div> : null}

          <FeeQuote quote={(ctx) => estimateCreateAccount(ctx)} deps={[]} />
          <button className="unlock-cta" onClick={run} disabled={busy}>
            <span>{t("needsAccount.create")}</span>
          </button>

          <button
            className="unlock-more"
            onClick={() => setConfirmReset(true)}
          >
            {t("settings.reset")}
          </button>
        </div>
      </div>

      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title={t("settings.reset")}
      >
        <div className="unlock-confirm">
          <p className="unlock-confirm__text">{t("settings.resetConfirm")}</p>
          <div className="unlock-confirm__actions">
            <Button variant="secondary" onClick={() => setConfirmReset(false)}>
              {t("common.cancel")}
            </Button>
            <Button variant="danger" onClick={() => void reset()}>
              {t("settings.reset")}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
