import { useState } from "react";

import {
  IconChevron,
  IconFileKey,
  IconFingerprint,
  IconTrash,
} from "../components/icons.tsx";
import { Button, Modal, Spinner } from "../components/ui.tsx";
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
  const [menuOpen, setMenuOpen] = useState(false);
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

  const closeMenu = () => {
    setMenuOpen(false);
    window.setTimeout(() => setConfirmReset(false), 220);
  };

  const openImport = () => {
    closeMenu();
    setMode("import");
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

  const primaryInsecure = !biometricOk && config.insecureUnlock;

  return (
    <div className="unlock-screen">
      <div className="unlock-top">
        <img className="unlock-top__mark" src="/mbd-logo.png" alt="" />
        <span className="unlock-top__name">mabed wallet</span>
      </div>

      <img className="unlock-watermark" src="/mbd-glyph.svg" alt="" aria-hidden />

      <div className="unlock-content">
        <div className="unlock-identity">
          <p className="unlock-eyebrow">{t("unlock.eyebrow")}</p>
          <h1 className="unlock-name">{vault?.displayName || "Mabed Wallet"}</h1>
          {vault?.address ? (
            <span className="unlock-chip">{shortAddress(vault.address)}</span>
          ) : null}
        </div>

        <div className="unlock-actions">
          {error ? <div className="banner banner--error">{error}</div> : null}

          <button
            className="unlock-cta"
            onClick={() => void doUnlock(primaryInsecure)}
            disabled={busy}
          >
            {busy ? <Spinner size={18} /> : <IconFingerprint size={21} />}
            <span>{t("unlock.button")}</span>
          </button>

          <p className="unlock-hint">
            {biometricOk
              ? t("unlock.hint")
              : t("biometric.unavailableShort")}
          </p>

          <button className="unlock-more" onClick={() => setMenuOpen(true)}>
            {t("unlock.more")}
          </button>
        </div>
      </div>

      <Modal
        open={menuOpen}
        onClose={closeMenu}
        title={confirmReset ? t("unlock.reset") : t("unlock.more")}
      >
        {confirmReset ? (
          <div className="unlock-confirm">
            <p className="unlock-confirm__text">{t("unlock.resetConfirm")}</p>
            <div className="unlock-confirm__actions">
              <Button variant="secondary" onClick={() => setConfirmReset(false)}>
                {t("common.cancel")}
              </Button>
              <Button variant="danger" onClick={() => void reset()}>
                {t("unlock.reset")}
              </Button>
            </div>
          </div>
        ) : (
          <div className="unlock-menu">
            <button className="unlock-menu__item" onClick={openImport}>
              <span className="unlock-menu__icon">
                <IconFileKey size={19} />
              </span>
              <span className="unlock-menu__label">{t("unlock.recover")}</span>
              <IconChevron />
            </button>

            <button
              className="unlock-menu__item unlock-menu__item--danger"
              onClick={() => setConfirmReset(true)}
            >
              <span className="unlock-menu__icon">
                <IconTrash size={19} />
              </span>
              <span className="unlock-menu__label">{t("unlock.reset")}</span>
              <IconChevron />
            </button>

            {config.insecureUnlock ? (
              <button
                className="unlock-menu__item"
                onClick={() => {
                  closeMenu();
                  void doUnlock(true);
                }}
              >
                <span className="unlock-menu__icon">
                  <IconFingerprint size={19} />
                </span>
                <span className="unlock-menu__label">{t("unlock.dev")}</span>
                <span className="unlock-menu__tag">dev</span>
              </button>
            ) : null}
          </div>
        )}
      </Modal>
    </div>
  );
}
