/**
 * The search rules that are plain logic: how what a person typed is cleaned,
 * how it is made safe to match with, and how results are ordered. No database.
 */

export const SEARCH = {
  /** Fewer characters than this finds nothing. */
  min: 2,
  /** What is typed is cut to this length. */
  max: 50,
  /** How many results are shown. There is no total and no further page. */
  results: 20,
  /** How many hosts the list under the search box shows while someone is typing. */
  suggestions: 5,
  /** How many hosts "Hosts to explore" shows at most (plans/75-easier-to-use.md, choice Y). */
  explore: 6,
} as const;

/** The heading over the short list of hosts, on the visitor's front page and on the apps' Search screen (plans/75, choice Z). */
export const EXPLORE_TITLE = "Hosts to explore";

export type SearchTerms = {
  /** What was typed: small letters, no leading @, single spaces. Matched against names, handles and social names. */
  text: string;
  /** The same without underscores and spaces, so "hana host", "hana_host" and "hanahost" all find the same handle. */
  key: string;
};

/** What was typed in small letters, with nothing invisible in it and no space around it. A leading "@" is still there. */
function tidy(typed: string): string {
  return typed
    .normalize("NFKC")
    .replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, " ")
    .trim()
    .toLowerCase();
}

/** Cleans what was typed, or null when it is too short to search for. */
export function searchTerms(typed: string): SearchTerms | null {
  const text = tidy(typed)
    .replace(/^@+/, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, SEARCH.max)
    .trim();
  if (text.length < SEARCH.min) return null;
  return { text, key: text.replace(/[_\s]/g, "") };
}

/** True when the loose form is long enough to match with (typing "__" must not match everyone). */
export function keyUsable(terms: SearchTerms): boolean {
  return terms.key.length >= SEARCH.min;
}

/**
 * A pattern for the database's "contains" match in which what was typed is
 * plain text: its %, _ and \ mean themselves, not "anything".
 */
export function containsPattern(term: string): string {
  return `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

/** A social name without underscores, for the loose match. */
export function looseName(name: string): string {
  return name.replace(/_/g, "");
}

export type Searchable = { displayName: string; handle: string; handleKey: string; socials: string[] };

/**
 * How well a host matches: 0 an exact handle or social name, 1 the same once
 * underscores and spaces are ignored (or the exact display name), 2 a name,
 * handle or social name that starts with what was typed, 3 anything else.
 */
export function matchRank(host: Searchable, terms: SearchTerms): 0 | 1 | 2 | 3 {
  const name = host.displayName.toLowerCase();
  const loose = keyUsable(terms);
  if (host.handle === terms.text || host.socials.includes(terms.text)) return 0;
  if (name === terms.text || (loose && (host.handleKey === terms.key || host.socials.some((s) => looseName(s) === terms.key)))) return 1;
  if (
    name.startsWith(terms.text) ||
    host.handle.startsWith(terms.text) ||
    host.socials.some((s) => s.startsWith(terms.text)) ||
    (loose && (host.handleKey.startsWith(terms.key) || host.socials.some((s) => looseName(s).startsWith(terms.key))))
  ) {
    return 2;
  }
  return 3;
}

/**
 * How well one name fits what was typed: 0 the same, 1 the same once underscores and spaces are ignored, 2 it
 * starts with it, 3 it contains it, 4 not at all. `loosely`: whether the form without underscores counts too. The
 * search itself (search.ts) reads an account's name that way, and a typed name only as it is written.
 */
function fit(name: string, terms: SearchTerms, loosely: boolean): 0 | 1 | 2 | 3 | 4 {
  const loose = loosely && keyUsable(terms);
  const key = looseName(name);
  if (name === terms.text) return 0;
  if (loose && key === terms.key) return 1;
  if (name.startsWith(terms.text) || (loose && key.startsWith(terms.key))) return 2;
  if (name.includes(terms.text) || (loose && key.includes(terms.key))) return 3;
  return 4;
}

/**
 * Which of a host's accounts leads her line in the list under the search box, as its place in `socials`; or null
 * when her typed name leads (the founder, 15 December 2026). An account leads when the typed words found it and
 * - they began with "@": someone who types "@miacooks" is looking for an account; or
 * - they fit the account better than her name: "miaco" is the start of "miacooks" and no part of "Mia".
 * When they fit both equally ("mia"), her name leads, as it does everywhere else. Of several accounts that fit,
 * the best fit leads, and of equal ones the one that stands first. Her Connect handle never leads: it is no
 * account, and is never written as "@handle" (plans/62-stand-in-hosts.md, decision 28).
 */
export function leadingAccount(host: { displayName: string; socials: string[] }, typed: string): number | null {
  const terms = searchTerms(typed);
  if (!terms) return null;
  const fits: number[] = host.socials.map((name) => fit(name.toLowerCase(), terms, true));
  const best = Math.min(4, ...fits);
  if (best === 4) return null;
  return tidy(typed).startsWith("@") || best < fit(host.displayName.toLowerCase(), terms, false) ? fits.indexOf(best) : null;
}

/** The results in their fixed order (best match first, then by name and handle), cut to the number shown. */
export function orderResults<T extends Searchable>(hosts: T[], terms: SearchTerms): T[] {
  return [...hosts]
    .sort((a, b) => matchRank(a, terms) - matchRank(b, terms) || a.displayName.localeCompare(b.displayName) || a.handle.localeCompare(b.handle))
    .slice(0, SEARCH.results);
}

/** The day a draw belongs to: the date on the world's clock, so everyone has the same day. */
export function drawDay(now: Date): string {
  return now.toISOString().slice(0, 10);
}

/**
 * A number made from a text, always the same for the same text: the FNV-1a sum, stirred once more at the end, so
 * that two ids that differ only in their last letter do not draw lots next to each other.
 */
function lotOf(text: string): number {
  let lot = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    lot ^= text.charCodeAt(i);
    lot = Math.imul(lot, 0x01000193);
  }
  lot ^= lot >>> 16;
  lot = Math.imul(lot, 0x85ebca6b);
  lot ^= lot >>> 13;
  lot = Math.imul(lot, 0xc2b2ae35);
  lot ^= lot >>> 16;
  return lot >>> 0;
}

/**
 * The daily draw of "Hosts to explore" (plans/75-easier-to-use.md, choice Y): each host draws a lot from the day
 * and her own id, and they stand in the order of their lots. The same day always gives the same order, whatever
 * order they came in; another day gives other lots. Nothing about a host or about who is looking plays a part.
 */
export function dailyDraw(ids: string[], day: string): string[] {
  return ids
    .map((id) => ({ id, lot: lotOf(`${day}:${id}`) }))
    .sort((a, b) => a.lot - b.lot || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((one) => one.id);
}

/** Who is shown: the hosts who are available now first, the other places by the draw, never more than six. Both lists come in the draw's order. */
export function exploreOrder(drawn: string[], availableNow: string[]): string[] {
  const first = availableNow.slice(0, SEARCH.explore);
  return [...first, ...drawn.filter((id) => !first.includes(id))].slice(0, SEARCH.explore);
}
