import { useEffect, useState } from "react";

import { FeeQuote } from "../components/FeeQuote.tsx";
import { PageHeader } from "../components/PageHeader.tsx";
import {
  IconClose,
  IconLock,
  IconWarning,
} from "../components/icons.tsx";
import { Button } from "../components/ui.tsx";

import { humanizeError } from "../core/errors.ts";
import { estimateGuardianPolicy } from "../core/chain.ts";
import { shortAddress } from "../core/format.ts";
import type { GuardianPolicyView } from "../core/chain.ts";
import { useI18n } from "../i18n/index.tsx";
import { useToast } from "../state/toast.tsx";
import { useWallet } from "../state/wallet.tsx";

const EMPTY: GuardianPolicyView = {
  guardians: [],
  threshold: 0,
  timelockSeconds: 86400,
};

const TIMELOCKS = [
  { value: 3600, key: "guardians.timelock1h" },
  { value: 86400, key: "guardians.timelock24h" },
  { value: 604800, key: "guardians.timelock7d" },
] as const;

export function Guardians() {
  const { t } = useI18n();
  const toast = useToast();
  const { address, guardians, loadGuardians, lookupGuardian, saveGuardians, nameForAddress } =
    useWallet();
  const [draft, setDraft] = useState<GuardianPolicyView>(EMPTY);
  const [booting, setBooting] = useState(true);
  const [input, setInput] = useState("");
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const policy = await loadGuardians();
        if (!cancelled) setDraft(policy ?? EMPTY);
      } catch (cause) {
        if (!cancelled) setError(humanizeError(cause, t));
      } finally {
        if (!cancelled) setBooting(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadGuardians, t]);

  useEffect(() => {
    if (guardians) {
      setDraft(guardians);
      setBooting(false);
    }
  }, [guardians]);

  const count = draft.guardians.length;

  const add = async () => {
    if (!input.trim() || count >= 5) return;
    setAdding(true);
    setError(undefined);
    try {
      const guardian = await lookupGuardian(input);
      if (guardian.address === address) throw new Error("self");
      if (draft.guardians.some((item) => item.address === guardian.address)) {
        throw new Error("duplicate");
      }
      const nextCount = count + 1;
      setDraft({
        guardians: [...draft.guardians, guardian],
        threshold: Math.max(draft.threshold, Math.min(2, nextCount)),
        timelockSeconds: draft.timelockSeconds || 86400,
      });
      setInput("");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "";
      if (message === "self") setError(t("guardians.self"));
      else if (message === "duplicate") setError(t("guardians.duplicate"));
      else if (message.includes("not found")) setError(t("guardians.noAccount"));
      else setError(t("guardians.addError"));
    } finally {
      setAdding(false);
    }
  };

  const remove = (toRemove: string) => {
    const next = draft.guardians.filter((item) => item.address !== toRemove);
    setDraft({
      ...draft,
      guardians: next,
      threshold: next.length === 0 ? 0 : Math.min(draft.threshold || 1, next.length),
    });
  };

  const save = async () => {
    setError(undefined);
    setSaving(true);
    try {
      await saveGuardians(draft);
      toast.show(t("guardians.saved"), "success");
    } catch (cause) {
      setError(humanizeError(cause, t));
    } finally {
      setSaving(false);
    }
  };

  const options = Array.from({ length: count }, (_, index) => index + 1);

  return (
    <div className="page page--narrow">
      <PageHeader title={t("guardians.title")} />

      <div className="banner banner--muted">
        <IconLock size={17} />
        <span>{t("guardians.warning")}</span>
      </div>

      {booting ? (
        <p className="hint">{t("common.loading")}</p>
      ) : (
        <>
          {count === 0 ? (
            <div className="form-card">
              <p className="hint">{t("guardians.empty")}</p>
            </div>
          ) : (
            <div className="guardian-list">
              {draft.guardians.map((guardian) => {
                const alias = nameForAddress(guardian.address);
                const label = alias ?? shortAddress(guardian.address);
                return (
                  <div className="guardian-row" key={guardian.address}>
                    <span className="guardian-row__avatar">
                      {label.replace("@", "").slice(0, 1).toUpperCase()}
                    </span>
                    <span className="guardian-row__main">
                      <span className="guardian-row__name">{label}</span>
                      {alias ? (
                        <span className="guardian-row__address mono">
                          {shortAddress(guardian.address)}
                        </span>
                      ) : null}
                    </span>
                    <button
                      className="icon-btn"
                      onClick={() => remove(guardian.address)}
                      aria-label={t("guardians.remove")}
                      type="button"
                    >
                      <IconClose size={17} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          <div className="form-card">
            <label className="field">
              <span className="field__label">{t("guardians.addLabel")}</span>
              <div className="inline-field">
                <input
                  className="input"
                  value={input}
                  placeholder={t("guardians.addHint")}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") void add();
                  }}
                  disabled={count >= 5}
                />
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void add()}
                  loading={adding}
                  disabled={!input.trim() || count >= 5}
                >
                  {t("guardians.add")}
                </Button>
              </div>
              {count >= 5 ? <span className="field__hint">{t("guardians.limit")}</span> : null}
            </label>

            {error ? (
              <div className="banner banner--error">
                <IconWarning size={16} />
                <span>{error}</span>
              </div>
            ) : null}

            {count > 0 ? (
              <>
                <div className="section section--flush">
                  <div className="section__head">
                    <h2 className="section__title">{t("guardians.threshold")}</h2>
                  </div>
                  <div className="choice-row">
                    {options.map((value) => (
                      <button
                        key={value}
                        type="button"
                        className={`choice ${draft.threshold === value ? "is-active" : ""}`}
                        onClick={() => setDraft({ ...draft, threshold: value })}
                        aria-pressed={draft.threshold === value}
                      >
                        {value} / {count}
                      </button>
                    ))}
                  </div>
                  <p className="hint">{t("guardians.thresholdHint")}</p>
                </div>

                <div className="section section--flush">
                  <div className="section__head">
                    <h2 className="section__title">{t("guardians.timelock")}</h2>
                  </div>
                  <div className="choice-row">
                    {TIMELOCKS.map((item) => (
                      <button
                        key={item.value}
                        type="button"
                        className={`choice ${
                          draft.timelockSeconds === item.value ? "is-active" : ""
                        }`}
                        onClick={() =>
                          setDraft({ ...draft, timelockSeconds: item.value })
                        }
                        aria-pressed={draft.timelockSeconds === item.value}
                      >
                        {t(item.key)}
                      </button>
                    ))}
                  </div>
                  <p className="hint">{t("guardians.timelockHint")}</p>
                </div>
              </>
            ) : null}

            <FeeQuote
              quote={(ctx) => estimateGuardianPolicy(ctx, draft)}
              deps={[draft]}
              enabled={!booting}
            />
            <Button
              variant="primary"
              size="md"
              className="btn--full"
              loading={saving}
              onClick={() => void save()}
            >
              {t("guardians.save")}
            </Button>
          </div>

          <p className="hint">{t("guardians.stale")}</p>
          <p className="hint">{t("guardians.next")}</p>
        </>
      )}
    </div>
  );
}
