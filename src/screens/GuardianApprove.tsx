import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { PageHeader } from "../components/PageHeader.tsx";
import { QRCodeView } from "../components/QRCodeView.tsx";
import { IconCheck, IconWarning } from "../components/icons.tsx";
import { Button, CopyButton } from "../components/ui.tsx";
import { humanizeError } from "../core/errors.ts";
import { shortAddress } from "../core/format.ts";
import {
  buildRecoveryApprovalLink,
  parseRecoveryRequestInput,
  type RecoveryApproval,
  type RecoveryRequest,
} from "../core/recovery.ts";
import { useI18n } from "../i18n/index.tsx";
import { useToast } from "../state/toast.tsx";
import { useWallet } from "../state/wallet.tsx";

export function GuardianApprove() {
  const { t } = useI18n();
  const toast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { address, approveRecovery } = useWallet();
  const [request, setRequest] = useState<RecoveryRequest>();
  const [value, setValue] = useState("");
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [approval, setApproval] = useState<RecoveryApproval>();

  useEffect(() => {
    const incoming = params.get("request");
    if (!incoming) return;
    const parsed = parseRecoveryRequestInput(incoming);
    if (!parsed) {
      setError(t("recovery.guardianInvalid"));
      return;
    }
    setRequest(parsed);
  }, [params, t]);

  const open = () => {
    setError(undefined);
    const parsed = parseRecoveryRequestInput(value);
    if (!parsed) {
      setError(t("recovery.guardianInvalid"));
      return;
    }
    setRequest(parsed);
    setValue("");
  };

  const approve = async () => {
    if (!request) return;
    setBusy(true);
    setError(undefined);
    try {
      setApproval(await approveRecovery(request));
    } catch (cause) {
      setError(humanizeError(cause, t));
    } finally {
      setBusy(false);
    }
  };

  const isGuardian = Boolean(
    request && address && request.guardians.includes(address),
  );
  const approvalLink = approval ? buildRecoveryApprovalLink(approval) : "";

  return (
    <div className="page page--narrow">
      <PageHeader title={t("recovery.guardianApproveTitle")} />

      {!request ? (
        <>
          <p className="hint">{t("recovery.guardianLead")}</p>
          <label className="send-island">
            <span className="send-island__label">{t("recovery.guardianCode")}</span>
            <textarea
              className="recovery-input"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              rows={3}
              spellCheck={false}
              placeholder={`${t("recovery.guardianCode")}…`}
            />
          </label>
          {error ? (
            <div className="banner banner--error">
              <IconWarning size={16} />
              <span>{error}</span>
            </div>
          ) : null}
          <Button
            variant="ghost"
            size="md"
            className="btn--full request-create"
            disabled={!value.trim()}
            onClick={open}
          >
            {t("recovery.guardianOpen")}
          </Button>
        </>
      ) : approval ? (
        <div className="recovery-approval-result">
          <span className="recovery-status__icon">
            <IconCheck size={20} />
          </span>
          <h2 className="recovery-section-title">{t("recovery.guardianDone")}</h2>
          <p className="hint">{t("recovery.guardianSend")}</p>
          <div className="recovery-qr recovery-qr--small">
            <QRCodeView value={approvalLink} size={168} />
          </div>
          <div className="recovery-link">
            <span className="recovery-link__label">{t("recovery.guardianCopy")}</span>
            <span className="recovery-link__code mono">{approvalLink}</span>
          </div>
          <CopyButton value={approvalLink} label={t("recovery.guardianCopy")} toastLabel={t("common.copied")} />
          <Button
            variant="ghost"
            size="md"
            className="btn--full request-create"
            onClick={() => navigate("/")}
          >
            {t("common.done")}
          </Button>
        </div>
      ) : (
        <>
          <div className="banner banner--warm">
            <IconWarning size={17} />
            <span>{t("recovery.guardianWarning")}</span>
          </div>

          <div className="recovery-target">
            <span className="recovery-target__label">{t("recovery.guardianOld")}</span>
            <strong>
              {request.accountLabel || request.account}
            </strong>
            {request.accountLabel ? (
              <span className="mono">{request.account}</span>
            ) : null}
            <span className="recovery-target__label">{t("recovery.guardianNew")}</span>
            <span className="mono">{shortAddress(request.newAddress)}</span>
            <span className="recovery-target__label">{t("recovery.guardianThreshold", { count: request.threshold })}</span>
          </div>

          {!isGuardian ? (
            <div className="banner banner--error">
              <IconWarning size={16} />
              <span>{t("recovery.guardianNotInList")}</span>
            </div>
          ) : null}
          {error ? (
            <div className="banner banner--error">
              <IconWarning size={16} />
              <span>{error}</span>
            </div>
          ) : null}

          <label className="recovery-check">
            <input
              type="checkbox"
              checked={checked}
              onChange={(event) => setChecked(event.target.checked)}
            />
            <span>{t("recovery.guardianCheck")}</span>
          </label>

          <Button
            variant="ghost"
            size="md"
            className="btn--full request-create"
            loading={busy}
            disabled={!checked || !isGuardian}
            onClick={() => void approve()}
          >
            {t("recovery.guardianConfirm")}
          </Button>
        </>
      )}
    </div>
  );
}
