import { useState } from "react";

import { Button } from "../components/ui.tsx";
import { humanizeError } from "../core/errors.ts";
import { shortAddress } from "../core/format.ts";
import { useI18n } from "../i18n/index.tsx";
import { useWallet } from "../state/wallet.tsx";

export function NeedsAccount() {
  const { t } = useI18n();
  const { address, ensureAccount, reset } = useWallet();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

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
      <div className="unlock-screen__inner">
        <div className="unlock-logo">
          <img src="/mbd-logo.png" alt="" />
        </div>
        <h1 className="unlock-account">
          {address ? shortAddress(address) : "Mabed Wallet"}
        </h1>
        <p className="unlock-address">{t("create.account")}</p>

        <div className="unlock-card">
          <div className="unlock-card__head">
            <h2 className="unlock-card__title">{t("errors.accountMissing")}</h2>
          </div>

          {error ? <div className="banner banner--error">{error}</div> : null}

          <Button
            variant="primary"
            size="md"
            className="btn--full"
            loading={busy}
            onClick={run}
          >
            {t("create.account")}
          </Button>

          <div className="unlock-card__links unlock-card__links--single">
            <button className="text-link text-link--muted" onClick={() => void reset()}>
              {t("settings.reset")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
