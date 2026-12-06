import { useState } from "react";

import {
  IconArchive,
  IconCheck,
  IconCloud,
  IconClose,
  IconImages,
  IconMessage,
  IconNotebook,
  IconWarning,
} from "../components/icons.tsx";
import { Button } from "../components/ui.tsx";
import { useI18n } from "../i18n/index.tsx";
import { useToast } from "../state/toast.tsx";
import { useWallet } from "../state/wallet.tsx";

export function PhraseSetup() {
  const { t } = useI18n();
  const toast = useToast();
  const { readPendingPhrase, acknowledgePhrase } = useWallet();
  const [step, setStep] = useState(1);
  const [phrase, setPhrase] = useState<string>();
  const [confirmed, setConfirmed] = useState(false);

  const words = phrase?.split(/\s+/).filter(Boolean) ?? [];

  const showWords = () => {
    setPhrase(readPendingPhrase());
    setStep(3);
  };

  const finish = () => {
    acknowledgePhrase();
    toast.show(t("phraseSetup.savedToast"), "success");
  };

  return (
    <div className="phrase-setup">
      <div className="phrase-setup__inner">
        <header className="phrase-setup__top">
          <div className="phrase-setup__brand">
            <img src="/mbd-logo.png" alt="" />
            <span>mabed wallet</span>
          </div>
          <span className="phrase-setup__step">
            {t("phraseSetup.step", { current: step, total: 3 })}
          </span>
        </header>

        {step === 1 ? (
          <section className="phrase-setup__card">
            <span className="phrase-setup__icon phrase-setup__icon--warn">
              <IconWarning size={30} />
            </span>
            <h1 className="phrase-setup__title">{t("phraseSetup.warn1Title")}</h1>
            <p className="phrase-setup__lead">{t("phraseSetup.warn1Lead")}</p>
            <ul className="phrase-setup__list">
              <li>
                <IconClose size={16} />
                <span>{t("phraseSetup.warn1Bullet1")}</span>
              </li>
              <li>
                <IconClose size={16} />
                <span>{t("phraseSetup.warn1Bullet2")}</span>
              </li>
              <li>
                <IconClose size={16} />
                <span>{t("phraseSetup.warn1Bullet3")}</span>
              </li>
            </ul>
            <Button
              variant="primary"
              size="md"
              className="btn--full"
              onClick={() => setStep(2)}
            >
              {t("phraseSetup.next")}
            </Button>
          </section>
        ) : null}

        {step === 2 ? (
          <section className="phrase-setup__card">
            <span className="phrase-setup__icon phrase-setup__icon--brand">
              <IconArchive size={28} />
            </span>
            <h1 className="phrase-setup__title">{t("phraseSetup.warn2Title")}</h1>
            <p className="phrase-setup__lead">{t("phraseSetup.warn2Lead")}</p>

            <div className="phrase-keep">
              <div className="phrase-keep__group phrase-keep__group--ok">
                <h2 className="phrase-keep__title">{t("phraseSetup.keepTitle")}</h2>
                <div className="phrase-keep__row">
                  <IconCheck size={18} />
                  <span>{t("phraseSetup.keep1")}</span>
                </div>
                <div className="phrase-keep__row">
                  <IconCheck size={18} />
                  <span>{t("phraseSetup.keep2")}</span>
                </div>
                <div className="phrase-keep__row">
                  <IconCheck size={18} />
                  <span>{t("phraseSetup.keep3")}</span>
                </div>
              </div>

              <div className="phrase-keep__group phrase-keep__group--no">
                <h2 className="phrase-keep__title">{t("phraseSetup.avoidTitle")}</h2>
                <div className="phrase-keep__row">
                  <IconNotebook size={17} />
                  <span>{t("phraseSetup.avoid1")}</span>
                </div>
                <div className="phrase-keep__row">
                  <IconImages size={17} />
                  <span>{t("phraseSetup.avoid2")}</span>
                </div>
                <div className="phrase-keep__row">
                  <IconMessage size={17} />
                  <span>{t("phraseSetup.avoid3")}</span>
                </div>
                <div className="phrase-keep__row">
                  <IconCloud size={17} />
                  <span>{t("phraseSetup.avoid4")}</span>
                </div>
              </div>
            </div>

            <p className="phrase-setup__never">
              <IconWarning size={16} />
              <span>{t("phraseSetup.never")}</span>
            </p>

            <Button
              variant="primary"
              size="md"
              className="btn--full"
              onClick={showWords}
            >
              {t("phraseSetup.ready")}
            </Button>
          </section>
        ) : null}

        {step === 3 ? (
          <section className="phrase-setup__card">
            <h1 className="phrase-setup__title">{t("phraseSetup.wordsTitle")}</h1>
            <p className="phrase-setup__lead">{t("phraseSetup.wordsLead")}</p>

            <div className="phrase-setup__words">
              {words.map((word, index) => (
                <span className="phrase-word" key={`${word}-${index}`}>
                  <span className="phrase-word__index">{index + 1}</span>
                  {word}
                </span>
              ))}
            </div>

            <p className="phrase-setup__once">
              <IconWarning size={16} />
              <span>{t("phraseSetup.once")}</span>
            </p>

            <label className={`phrase-check ${confirmed ? "is-checked" : ""}`}>
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
              />
              <span>{t("phraseSetup.confirm")}</span>
            </label>

            <Button
              variant="primary"
              size="md"
              className="btn--full"
              disabled={!confirmed}
              onClick={finish}
            >
              {t("phraseSetup.done")}
            </Button>
          </section>
        ) : null}
      </div>
    </div>
  );
}
