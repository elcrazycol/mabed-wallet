import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { STORAGE_KEYS } from "../core/config.ts";
import { en } from "./en.ts";
import { ru, type TranslationKey } from "./ru.ts";

export type Lang = "ru" | "en";
export type { TranslationKey };

const dictionaries = { ru, en } as const;

function initialLang(): Lang {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEYS.language);
    if (saved === "ru" || saved === "en") return saved;
  } catch {
    // Ignore storage failures.
  }
  return navigator.language.toLowerCase().startsWith("ru") ? "ru" : "en";
}

interface I18nValue {
  lang: Lang;
  setLang(lang: Lang): void;
  t(key: TranslationKey, params?: Record<string, string | number>): string;
}

const I18nContext = createContext<I18nValue | undefined>(undefined);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEYS.language, next);
    } catch {
      // Ignore storage failures.
    }
  }, []);

  const t = useCallback(
    (key: TranslationKey, params?: Record<string, string | number>) => {
      let value: string = dictionaries[lang][key] ?? key;
      if (params) {
        for (const [name, replacement] of Object.entries(params)) {
          value = value.replaceAll(`{${name}}`, String(replacement));
        }
      }
      return value;
    },
    [lang],
  );

  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n must be used inside I18nProvider");
  return value;
}
