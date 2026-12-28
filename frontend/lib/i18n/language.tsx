"use client";

import { createContext, useContext, type ReactNode } from "react";

import type { Language } from "@/lib/i18n/types";

/** English without a provider: pages outside an organization, and tests. */
const LanguageContext = createContext<Language>("en");

export function LanguageProvider({ language, children }: { language: Language; children: ReactNode }) {
  return <LanguageContext.Provider value={language}>{children}</LanguageContext.Provider>;
}

export const useLanguage = () => useContext(LanguageContext);
