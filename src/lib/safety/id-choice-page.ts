/**
 * The two pages a host's ID choice is drawn on besides her Hosting page (plans/203-after-a-bad-call.md, part B):
 * the page after a call, and the page of a report. A save from there goes back there. Anything else a form says
 * about where it came from is not followed: null.
 */
// (The page of a report can carry "?block=1": its "Block" button, for a block that did not go through. It is kept.)
const PAGES = [/^\/calls\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\/results$/, /^\/report\/saved\/[0-9]{1,12}(?:\?block=1)?$/];

export function idChoicePage(given: unknown): string | null {
  return typeof given === "string" && PAGES.some((page) => page.test(given)) ? given : null;
}
