/**
 * What staff typed into the admin search box, read without the database (plans/178-admin-for-a-support-team.md,
 * part 1). A report's number and a call's id lead straight to that report or call; anything else is looked for
 * among people: by name, email address, a host's handle or display name, or an account number.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** How many people one search shows. */
export const SEARCH_SHOWN = 20;
/** The longest text that is looked for: a name or an address is never longer. */
export const SEARCH_LONGEST = 100;
/** The most words that are looked for; a longer text is cut after these. */
export const SEARCH_WORDS = 5;
/** How many people stand on one page of the list of everybody. */
export const PEOPLE_PER_PAGE = 50;
/** How many lines each list of a person's page shows before "All". */
export const PERSON_LIST_SHORT = 10;
/** How many lines one page of a person's whole list holds. */
export const PERSON_LIST_PAGE = 50;

export type Asked =
  | { kind: "nothing" }
  /** One character: too many people would match. */
  | { kind: "short" }
  | { kind: "report"; number: number }
  /** A call's id, or anything else shaped like one (a request's id, a payment's): looked up as such. */
  | { kind: "id"; id: string }
  /** Words to find people by. Every word must be found in the person; `handleOnly`: the text began with "@". */
  | { kind: "people"; words: string[]; handleOnly: boolean };

export function readAsked(typed: string): Asked {
  const text = typed.normalize("NFC").trim().slice(0, SEARCH_LONGEST);
  if (!text) return { kind: "nothing" };
  const report = text.match(/^R-?(\d{1,15})$/i);
  if (report) return { kind: "report", number: Number(report[1]) };
  if (UUID.test(text)) return { kind: "id", id: text.toLowerCase() };
  const handleOnly = text.startsWith("@");
  const words = (handleOnly ? text.slice(1) : text).split(/\s+/).filter(Boolean).slice(0, SEARCH_WORDS);
  if (words.length === 0) return { kind: "nothing" };
  if (words.join("").length < 2) return { kind: "short" };
  return { kind: "people", words, handleOnly };
}

/** A word as a pattern for the database's "contains": its own "%", "_" and "\" stand for themselves. */
export function containsPattern(word: string): string {
  return `%${word.replace(/[\\%_]/g, (sign) => `\\${sign}`)}%`;
}

/** The choices over the list of everybody. */
export const PEOPLE_SHOWS = ["everyone", "hosts", "paused", "closed"] as const;
export type PeopleShow = (typeof PEOPLE_SHOWS)[number];
export const PEOPLE_SHOW_WORDS: Record<PeopleShow, string> = { everyone: "Everyone", hosts: "Hosts", paused: "Paused", closed: "Closed" };

export function readShow(asked: unknown): PeopleShow {
  return typeof asked === "string" && (PEOPLE_SHOWS as readonly string[]).includes(asked) ? (asked as PeopleShow) : "everyone";
}

/** A page number from a web address: 1 for anything that is not a whole number from 1 to 100,000. */
export function readPage(asked: unknown): number {
  if (typeof asked !== "string" || !/^\d{1,6}$/.test(asked)) return 1;
  const page = Number(asked);
  return page >= 1 && page <= 100_000 ? page : 1;
}

/** The lists of a person's page, by the name each has in the page's address. */
export const PERSON_LISTS = ["calls", "requests", "memberships", "support", "reports", "emails", "history"] as const;
export type PersonList = (typeof PERSON_LISTS)[number];

export function readList(asked: unknown): PersonList | null {
  return typeof asked === "string" && (PERSON_LISTS as readonly string[]).includes(asked) ? (asked as PersonList) : null;
}

/** An account's number as the login library makes them (and as check scripts do): letters, digits, "-" and "_". */
export function isAccountNumber(text: string): boolean {
  return /^[A-Za-z0-9_-]{1,64}$/.test(text);
}

/** The address of a person's page, or null for anything that is not an account's number. */
export function personAddress(id: string): string | null {
  return isAccountNumber(id) ? `/admin/people/${id}` : null;
}
