"use client";

import { createContext, useContext } from "react";
import { dateLocaleOf, ENGLISH, type Language } from "@/lib/home/languages";

const Told = createContext<Language>(ENGLISH);

/**
 * The page's language, for the parts of a page that run in the browser
 * (plans/171-the-app-in-your-language/01-the-groundwork.md, piece 1b). The frame around all pages
 * says it once (src/app/layout.tsx); a part asks with `usePageLanguage`.
 */
export function PageLanguage({ language, children }: { language: Language; children: React.ReactNode }) {
  return <Told value={language}>{children}</Told>;
}

export function usePageLanguage(): Language {
  return useContext(Told);
}

/**
 * How a date or a clock time is written on this page, for `toLocaleString` and its like. Only for
 * what is drawn once the page runs in the browser: the server does not know the browser's own way.
 */
export function useDateLocale(): string | undefined {
  const language = useContext(Told);
  return dateLocaleOf(language, typeof navigator === "undefined" ? null : navigator.language);
}
