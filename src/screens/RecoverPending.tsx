import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { FeeQuote } from "../components/FeeQuote.tsx";
import { QRCodeView } from "../components/QRCodeView.tsx";
import { IconCheck, IconWarning } from "../components/icons.tsx";
import { Button, CopyButton } from "../components/ui.tsx";
import { base64UrlToBytes } from "../core/base64.ts";
import { humanizeError } from "../core/errors.ts";
import { formatDateTime, shortAddress } from "../core/format.ts";
import {
  buildRecoveryRequestLink,
  parseRecoveryApprovalInput,
  requestFromDraft,
} from "../core/recovery.ts";
import { shareLink } from "../core/links.ts";
import { useI18n, type TranslationKey } from "../i18n/index.tsx";
import { useToast } from "../state/toast.tsx";
import { useWallet } from "../state/wallet.tsx";
import { estimateExecuteRecovery, estimateInitiateRecovery } from "mabed-sdk";

function approvalError(
  cause: unknown,
  t: (key: TranslationKey, params?: Record<string, string | number>) => string,
): string {
  const message = cause instanceof Error ? cause.message : "";
  if (message === "recovery-invalid-approval") return t("recovery.approvalInvalid");
  if (message === "recovery-approval-mismatch") return t("recovery.approvalMismatch");
  if (message === "recovery-bad-signature") return t("recovery.approvalBad");
  if (message === "recovery-unknown-guardian") return t("recovery.approvalUnknown");
  if (message === "recovery-duplicate-approval") return t("recovery.approvalDuplicate");
  if (message === "recovery-not-enough-approvals") return t("recovery.notEnough");
  if (message === "recovery-needs-funds") return t("recovery.needsFunds");
  if (message === "recovery-timelock") return t("recovery.notReady");
  return humanizeError(cause, t);
}

export function RecoverPending() {
  const { t, lang } = useI18n();
  const toast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const {
    recoveryDraft,
    addRecoveryApproval,
    submitRecovery,
    executeRecoveryNow,
    discardRecovery,
  } = useWallet();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [now, setNow] = useState(Date.now());
  const processedApproval = useRef<string | undefined>(undefined);

  const draft = recoveryDraft;
  const request = draft ? requestFromDraft(draft) : undefined;
  const requestLink = request ? buildRecoveryRequestLink(request) : "";

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const incoming = params.get("approval");
    if (!incoming || processedApproval.current === incoming) return;
    processedApproval.current = incoming;
    void addRecoveryApproval(incoming)
      .then(() => {
        toast.show(t("recovery.approvalAdded"), "success");
        navigate("/recover", { replace: true });
      })
      .catch((cause) => setError(approvalError(cause, t)));
  }, [addRecoveryApproval, navigate, params, t, toast]);

  if (!draft || !request) {
    return (
      <div className="recovery-flow">
        <div className="recovery-flow__inner">
          <h1 className="recovery-flow__title">{t("recovery.requestTitle")}</h1>
          <p className="recovery-flow__lead">{t("recovery.targetNotFound")}</p>
        </div>
      </div>
    );
  }

  const count = draft.approvals.length;
  const ready = draft.executeAfter ? draft.executeAfter * 1000 <= now : false;
  const accountLabel = draft.accountLabel || shortAddress(draft.account);
  const date = draft.executeAfter
    ? formatDateTime(new Date(draft.executeAfter * 1000).toISOString(), lang)
    : "";

  const add = async () => {
    if (!code.trim()) return;
    setBusy(true);
    setError(undefined);
    try {
      await addRecoveryApproval(code);
      setCode("");
      toast.show(t("recovery.approvalAdded"), "success");
    } catch (cause) {
      setError(approvalError(cause, t));
    } finally {
      setBusy(false);
    }
  };

  const start = async () => {
    setBusy(true);
    setError(undefined);
    try {
      await submitRecovery();
    } catch (cause) {
      setError(approvalError(cause, t));
    } finally {
      setBusy(false);
    }
  };

  const execute = async () => {
    setBusy(true);
    setError(undefined);
    try {
      await executeRecoveryNow();
      navigate("/", { replace: true });
    } catch (cause) {
      setError(approvalError(cause, t));
    } finally {
      setBusy(false);
    }
  };

  const discard = async () => {
    setBusy(true);
    try {
      await discardRecovery();
    } finally {
      setBusy(false);
    }
  };

  const share = async () => {
    try {
      const result = await shareLink(
        t("recovery.requestLink"),
        t("recovery.collectText"),
        requestLink,
      );
      if (result === "copied") toast.show(t("common.copied"), "success");
    } catch {
      toast.show(t("errors.generic"), "error");
    }
  };

  return (
    <div className="recovery-flow">
      <div className="recovery-flow__inner">
        <div className="recovery-flow__top">
          <div className="recovery-flow__brand">
            <img src="/mbd-logo.png" alt="" />
            <span>mabed wallet</span>
          </div>
          <span className="recovery-flow__step">
            {draft.executeAfter ? t("recovery.waiting") : t("recovery.approvals", { count, threshold: draft.threshold })}
          </span>
        </div>

        <h1 className="recovery-flow__title">{t("recovery.requestTitle")}</h1>
        <p className="recovery-flow__lead">
          {t("recovery.requestFor", { label: accountLabel })}
        </p>

        {error ? (
          <div className="banner banner--error">
            <IconWarning size={16} />
            <span>{error}</span>
          </div>
        ) : null}

        {!draft.executeAfter ? (
          <>
            <h2 className="recovery-section-title">{t("recovery.collectTitle")}</h2>
            <p className="hint">{t("recovery.collectText")}</p>

            <div className="recovery-qr">
              <QRCodeView value={requestLink} size={196} />
            </div>

            <div className="recovery-link">
              <span className="recovery-link__label">{t("recovery.requestLink")}</span>
              <span className="recovery-link__code mono">{requestLink}</span>
            </div>
            <div className="recovery-actions-row">
              <CopyButton value={requestLink} label={t("recovery.copyRequest")} />
              <Button variant="secondary" size="sm" onClick={() => void share()}>
                {t("recovery.shareRequest")}
              </Button>
            </div>

            <div className="recovery-progress">
              <span>{t("recovery.approvals", { count, threshold: draft.threshold })}</span>
              <div className="recovery-progress__bar">
                <span
                  style={{
                    width: `${Math.min(100, (count / draft.threshold) * 100)}%`,
                  }}
                />
              </div>
            </div>

            {count > 0 ? (
              <div className="recovery-approvals">
                {draft.approvals.map((approval) => (
                  <div className="recovery-approval" key={approval.guardian}>
                    <IconCheck size={16} />
                    <span>{shortAddress(approval.guardian)}</span>
                  </div>
                ))}
              </div>
            ) : null}

            <label className="send-island">
              <span className="send-island__label">{t("recovery.addApproval")}</span>
              <textarea
                className="recovery-input"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                placeholder={t("recovery.approvalPlaceholder")}
                rows={2}
                spellCheck={false}
              />
            </label>
            <Button
              variant="ghost"
              size="md"
              className="btn--full request-create"
              loading={busy}
              disabled={!code.trim()}
              onClick={() => void add()}
            >
              {t("recovery.addApproval")}
            </Button>

            {count >= draft.threshold ? (
              <FeeQuote
                quote={(ctx) =>
                  estimateInitiateRecovery(ctx, {
                    account: draft.account,
                    newPubkey: base64UrlToBytes(draft.newPubkey),
                    recoveryId: base64UrlToBytes(draft.recoveryId),
                    approvals: draft.approvals.map((approval) => ({
                      guardianPubkey: base64UrlToBytes(approval.guardianPubkey),
                      signature: base64UrlToBytes(approval.signature),
                    })),
                  })
                }
                deps={[draft.account, draft.approvals.length]}
              />
            ) : null}
            <Button
              variant="ghost"
              size="md"
              className="btn--full request-create"
              loading={busy}
              disabled={count < draft.threshold}
              onClick={() => void start()}
            >
              {t("recovery.start")}
            </Button>
            {count < draft.threshold ? (
              <p className="hint hint--center">{t("recovery.notEnough")}</p>
            ) : null}

            {!confirmDiscard ? (
              <button className="text-link text-link--danger" type="button" onClick={() => setConfirmDiscard(true)}>
                {t("recovery.discard")}
              </button>
            ) : (
              <div className="recovery-confirm">
                <span>{t("recovery.cancelConfirm")}</span>
                <div>
                  <button className="text-link" type="button" onClick={() => setConfirmDiscard(false)}>
                    {t("common.cancel")}
                  </button>
                  <button className="text-link text-link--danger" type="button" onClick={() => void discard()}>
                    {t("recovery.discard")}
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="recovery-status">
              <span className="recovery-status__icon">
                <IconCheck size={18} />
              </span>
              <div>
                <strong>{t("recovery.started")}</strong>
                <p>{t("recovery.timelock", { date })}</p>
              </div>
            </div>

            <FeeQuote
              quote={(ctx) => estimateExecuteRecovery(ctx, draft.account)}
              deps={[draft.account]}
              enabled={ready}
            />
            <Button
              variant="ghost"
              size="md"
              className="btn--full request-create"
              loading={busy}
              disabled={!ready}
              onClick={() => void execute()}
            >
              {t("recovery.execute")}
            </Button>
            {!ready ? <p className="hint hint--center">{t("recovery.notReady")}</p> : null}
            <p className="hint hint--center">{t("recovery.requestFor", { label: accountLabel })}</p>
          </>
        )}
      </div>
    </div>
  );
}
