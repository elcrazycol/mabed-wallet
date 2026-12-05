import { useState } from "react";

import { Button } from "../components/ui.tsx";
import { IconWarning } from "../components/icons.tsx";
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
    <div className="gate">
      <div className="gate__inner unlock">
        <div className="unlock__mark">
          <IconWarning size={24} />
        </div>
        <p className="eyebrow">{t("app.name")}</p>
        <h1 className="gate__title">{t("errors.accountMissing")}</h1>
        <p className="gate__subtitle">
          {address ? shortAddress(address) : ""}
        </p>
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
        <button className="text-link text-link--muted" onClick={() => void reset()}>
          {t("settings.reset")}
        </button>
      </div>
    </div>
  );
}
