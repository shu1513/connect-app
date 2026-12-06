/**
 * The mark of an ID (plans/86-one-id-one-account.md, decisions 3 and 14): a keyed scramble of the
 * ID's number, its kind and its country (for an American, Canadian or Australian driving licence also the state on it). The app keeps the mark and never the number, and the
 * mark cannot be turned back into the number without the secret key.
 *
 * No database and no network here. The number only ever lives in the arguments of `idMark`:
 * nothing in this file writes it anywhere.
 */
import { createHmac } from "node:crypto";

/**
 * What Stripe read from the document. `region`: the state or province in the address on it. It counts for a
 * driving licence from the United States, Canada or Australia only: there each state gives out its own
 * numbers, so two people in two states can hold the same number, and a move to another state means a new
 * licence. Elsewhere the number is the whole country's and the address is only where the holder lives: in
 * Japan a move is written onto the same licence, so the region must not change its mark.
 */
export type DocumentRead = { number: string | null | undefined; kind: string | null | undefined; country: string | null | undefined; region?: string | null };

/** Stripe's word for a driving licence. */
const LICENCE = "driving_license";
/** Countries whose states or provinces give out their own licence numbers. */
const STATE_LICENCES = new Set(["US", "CA", "AU"]);

/** Every mark made with Stripe's test keys starts with this, so a test mark can never be taken for a real one, and can be counted. */
export const TEST_MARK = "test:";

/**
 * The number as it is compared: the same document must give the same letters however it was
 * typed or read. Compatibility forms are folded (a full-width "１" becomes "1"), letters are
 * capitals, and everything that is not a letter or a digit goes (spaces, dashes, dots).
 */
export function tidyNumber(raw: string): string {
  return raw.normalize("NFKC").toUpperCase().replace(/[^\p{L}\p{N}]/gu, "");
}

/** The secret has to be long enough to be worth the name: 32 characters or more. */
export function idMarkKeyConfigured(key: string | undefined = process.env.ID_MARK_KEY): key is string {
  return typeof key === "string" && key.length >= 32;
}

/**
 * The mark, or null when the document gave no number, kind or country to make one from
 * (decision 5: all three are needed).
 *
 * `testAccount`: with Stripe's test keys every passed check carries the same passport number
 * (tried on 5 December 2026), so the account is mixed in and test accounts do not collide
 * (decision 14). Null for a live key, and for a test that wants the real behaviour. `test` says
 * whether the mark was made with test keys at all: such a mark carries TEST_MARK.
 */
export function idMark(read: DocumentRead, key: string, how: { test: boolean; testAccount: string | null }): string | null {
  const number = read.number ? tidyNumber(read.number) : "";
  const kind = read.kind?.trim().toLowerCase() ?? "";
  const country = read.country?.trim().toUpperCase() ?? "";
  if (!number || !kind || !country) return null;
  if (!idMarkKeyConfigured(key)) throw new Error("ID_MARK_KEY is not set, or is shorter than 32 characters.");
  const region = kind === LICENCE && STATE_LICENCES.has(country) && read.region ? tidyNumber(read.region) : "";
  // A fixed order with a separator that none of the parts can hold (a tidied number or state has no "|"; neither has a kind or a country code).
  const parts = ["v1", country, kind, number, ...(region ? [`region:${region}`] : []), ...(how.testAccount ? [`account:${how.testAccount}`] : [])];
  const scrambled = createHmac("sha256", key).update(parts.join("|")).digest("hex");
  return how.test ? `${TEST_MARK}${scrambled}` : scrambled;
}

/**
 * How marks are made on this server, from its settings. With a live restricted key: the real
 * thing. With a test key: the account is mixed in, unless ID_MARK_TEST_SHARED=yes asks for the
 * real behaviour (only this plan's own check and a try by hand use it; a live key ignores it).
 */
export function markSettings(env: Record<string, string | undefined> = process.env): { test: boolean; mixAccount: boolean } {
  const test = !env.STRIPE_IDENTITY_KEY?.startsWith("rk_live_");
  return { test, mixAccount: test && env.ID_MARK_TEST_SHARED !== "yes" };
}
