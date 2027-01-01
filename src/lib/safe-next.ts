/**
 * Where to send a person after logging in or finishing sign-up. Only a page on
 * this site is accepted: never another site, so a link cannot use our pages to
 * send someone elsewhere, and never one of the app's own machine addresses
 * (/api/...), which do things rather than show things. Anything too long to be
 * a real page address is dropped too.
 */
export function safeNext(value: unknown): string {
  if (typeof value !== "string" || value.length > 2000 || !/^\/(?![\/\\])[^\s]*$/.test(value)) return "/";
  // Read the address the way a browser will ("/x/../api" is "/api" to a browser), and judge that,
  // so what is checked and what is followed can never be two different things.
  let url: URL;
  let path: string;
  try {
    url = new URL(value, "http://here.invalid");
    path = decodeURIComponent(url.pathname).toLowerCase();
  } catch {
    return "/";
  }
  if (url.origin !== "http://here.invalid" || path.includes("\\") || path.startsWith("//") || /^\/api(?:\/|$)/.test(path)) return "/";
  return `${url.pathname}${url.search}${url.hash}`;
}

/**
 * The welcome step, carrying the page the person was heading for: where the link in the confirmation email leads.
 * Someone already welcomed is passed straight on from there.
 */
export const afterWelcome = (next: string): string => (next === "/" ? "/welcome" : `/welcome?next=${encodeURIComponent(next)}`);

/**
 * The page to go back to after a side trip (the identity check), or null if there is none worth
 * keeping: not a path on this site, the home page, or too long to carry in an address.
 */
export function returnPath(value: unknown): string | null {
  const path = safeNext(value);
  return path === "/" || path.length > 500 ? null : path;
}

/**
 * The page a person was on before the identity check, to go back to once it is passed: as `returnPath`, and
 * never one of the check's own pages (plans/200-confirm-id-where-you-book.md, rule 6). Those send a person who has
 * passed back at once, so one of them as the way back would lead in a circle.
 */
export function pathBeforeCheck(value: unknown): string | null {
  // Stripe's own "Go back" link, on the page it shows after "I do not agree", sends the address it returns to
  // encoded once or twice more than it was given (seen 31 December 2026): "%2F%40maya" in the place of "/@maya".
  // Read through that. What comes out is judged like any other address.
  let given = value;
  for (let times = 0; times < 3 && typeof given === "string" && /^%(?:25)*2F/i.test(given); times++) {
    try {
      given = decodeURIComponent(given);
    } catch {
      break;
    }
  }
  const path = returnPath(given);
  if (path === null) return null;
  // (Read as `safeNext` read it: what is judged is what a browser follows.)
  return /^\/identity(?:\/|$)/.test(decodeURIComponent(new URL(path, "http://here.invalid").pathname).toLowerCase()) ? null : path;
}
