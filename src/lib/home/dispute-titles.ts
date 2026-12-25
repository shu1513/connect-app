/**
 * The names of two pages about a host's money: the page of one bank dispute, and the page of one amount she
 * owes back (the area "dispute-titles", plans/171-the-app-in-your-language/04-everything-else.md, piece 4h).
 *
 * The phone apps say each as their screen's title while the server's answer is on its way, so they carry this
 * area. The website says them in the browser's tab, and the first as the title of a dispute's own page. Every
 * other sentence of those pages is the server's to say (the areas "dispute" and "owed").
 *
 * Sentences only.
 *
 * In this folder, importing nothing, because the phone app reads it (mobile/metro.config.js).
 */
export const DISPUTE_TITLES = {
  dispute: "A bank dispute",
  owed: "Money owed back",
} as const;
export type DisputeTitles = typeof DISPUTE_TITLES;
