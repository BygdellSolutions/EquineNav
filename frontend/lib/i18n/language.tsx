"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";

import type { Language } from "@/lib/i18n/types";

/** English without a provider: pages outside an organization, and tests. */
const LanguageContext = createContext<Language>("en");

export function LanguageProvider({ language, children }: { language: Language; children: ReactNode }) {
  return <LanguageContext.Provider value={language}>{children}</LanguageContext.Provider>;
}

export const useLanguage = () => useContext(LanguageContext);

/** Marks the page with the organization's language, for screen readers and for code outside React. */
export function DocumentLanguage({ language }: { language: Language }) {
  useEffect(() => {
    const root = document.documentElement;
    const before = root.lang;
    root.lang = language;
    return () => {
      root.lang = before;
    };
  }, [language]);
  return null;
}
