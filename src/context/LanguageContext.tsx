import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  CATEGORY_LABELS,
  CONDITION_LABELS,
  INQUIRY_STATUS_LABELS,
  ORDER_STATUS_LABELS,
  TRANSLATIONS,
  type LanguageCode,
} from '../i18n/translations';
import type { InquiryStatus, OrderStatus } from '../types';

const STORAGE_KEY = 'addisvolt_lang_v1';

interface LanguageContextValue {
  lang: LanguageCode;
  setLang: (code: LanguageCode) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  tCategory: (category: string) => string;
  tCondition: (condition: string) => string;
  tOrderStatus: (status: OrderStatus) => string;
  tInquiryStatus: (status: InquiryStatus) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function loadInitialLang(): LanguageCode {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'am' || saved === 'ti' || saved === 'om') {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return 'en';
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<LanguageCode>(loadInitialLang);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Ignore storage errors
    }
  }, [lang]);

  const setLang = useCallback((code: LanguageCode) => {
    setLangState(code);
  }, []);

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => {
      let text = TRANSLATIONS[lang][key] ?? TRANSLATIONS.en[key] ?? key;
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          text = text.replace(`{${k}}`, String(v));
        }
      }
      return text;
    },
    [lang],
  );

  const tCategory = useCallback(
    (category: string) => CATEGORY_LABELS[category]?.[lang] ?? category,
    [lang],
  );

  const tCondition = useCallback(
    (condition: string) => CONDITION_LABELS[condition]?.[lang] ?? condition,
    [lang],
  );

  const tOrderStatus = useCallback(
    (status: OrderStatus) => ORDER_STATUS_LABELS[status]?.[lang] ?? status,
    [lang],
  );

  const tInquiryStatus = useCallback(
    (status: InquiryStatus) => INQUIRY_STATUS_LABELS[status]?.[lang] ?? status,
    [lang],
  );

  const value = useMemo(
    () => ({ lang, setLang, t, tCategory, tCondition, tOrderStatus, tInquiryStatus }),
    [lang, setLang, t, tCategory, tCondition, tOrderStatus, tInquiryStatus],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside LanguageProvider');
  return ctx;
}
