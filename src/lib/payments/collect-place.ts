/**
 * Which of a host's places one collection takes
 * (plans/83-a-host-changes-her-country/03-the-six-new-countries.md, piece 3b).
 *
 * A share that is ready is in one place: with Connect (a payment made Connect's way), or in one of the host's own
 * Stripe accounts (a payment made in her name keeps the account it was made for). A host who never changed her
 * country has one place. Tom moved from London to Sydney: for some weeks he has shares Connect holds for him, from
 * his London calls, and shares in his Australian Stripe account, from his new ones.
 *
 * One collection takes the ready shares of ONE place, so that it stays what it always was: one account, one money,
 * one payment to one bank. Her places are looked at with the oldest money first, and the first one that can be
 * paid now is taken. A place that cannot be paid now (a rest below the bank's smallest payment, say) is passed
 * over, so it never stands in the way of the other one. What is in the other place is collected separately, with a press of its own.
 *
 * The Earnings page, the look at Stripe before a press, and the press itself all choose with the functions here.
 *
 * No database and no network.
 */
import { createHash } from "node:crypto";
import { accountOf, type MadeFor } from "./pay-way";

/** The place of every share Connect holds for a host. The place of a share in an own account is that account's ID ("acct_..."), see `placeKeyOf`. */
export const AT_CONNECT = "connect";

/**
 * The place of a payment's share. `linked` is where the host is today: only a payment in her name from before the
 * account was written down needs it (pay-way.ts, `accountOf`). Null when the account cannot be known: such a share
 * is in no place and is not collected. For a share in an own account the place is the account's ID, and for a
 * payment in her own money the account's ID with that money after it ("acct_...|aud").
 */
export function placeKeyOf(payment: MadeFor & { currency?: string }, linked: { country: string | null; accountId: string | null }): string | null {
  if (payment.sellerCountry === null) return AT_CONNECT;
  const account = accountOf(payment, linked);
  // A payment in the host's own money (plans/182, part 9) is counted in that money, a US-dollar one in dollars:
  // two such shares in one account are two places, so that one collection is counted in one money.
  return account === null || !payment.currency || payment.currency === "usd" ? account : `${account}|${payment.currency}`;
}

/** The Stripe account of a place in an own account: its key without the money a place in her own money carries. */
export function accountOfPlaceKey(key: string): string {
  const at = key.indexOf("|");
  return at < 0 ? key : key.slice(0, at);
}

/** One place with its shares. */
export type PlaceOf<S> = { key: string; shares: S[] };

/**
 * A host's shares by place, the place with the oldest money first: the one holding the share whose customer paid
 * first. (Two places of the same age: by their names, so the order is the same every time.)
 */
export function placesInOrder<S>(shares: readonly S[], placeOf: (share: S) => string | null, paidAt: (share: S) => Date | null): PlaceOf<S>[] {
  const places = new Map<string, { key: string; shares: S[]; oldest: number }>();
  for (const share of shares) {
    const key = placeOf(share);
    if (key === null) continue;
    const place = places.get(key) ?? { key, shares: [], oldest: Number.POSITIVE_INFINITY };
    place.shares.push(share);
    place.oldest = Math.min(place.oldest, paidAt(share)?.getTime() ?? Number.POSITIVE_INFINITY);
    places.set(key, place);
  }
  return [...places.values()].sort((a, b) => a.oldest - b.oldest || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0)).map(({ key, shares: its }) => ({ key, shares: its }));
}

/**
 * The place a collection takes: the first, in that order, that can be paid now. The places before it were passed
 * over. When none can be paid, it is the first one, so that the host is told why that one cannot. Null with no places.
 */
export function choosePlace<P extends { key: string }>(places: readonly P[], canBePaid: (place: P) => boolean): { place: P; passedOver: string[] } | null {
  if (places.length === 0) return null;
  const passedOver: string[] = [];
  for (const place of places) {
    if (canBePaid(place)) return { place, passedOver };
    passedOver.push(place.key);
  }
  return { place: places[0], passedOver: [] };
}

/**
 * Whether the place that was chosen a moment ago is still the one to take, now that the shares are locked: leaving
 * out the places that were passed over, it must still come first. If not (a share of an older place became ready
 * meanwhile, or the chosen place has nothing left), the choice is made again.
 */
export function stillThePlace(places: readonly { key: string }[], chosen: { key: string; passedOver: readonly string[] }): boolean {
  return places.find((place) => !chosen.passedOver.includes(place.key))?.key === chosen.key;
}

/**
 * What a press carries back of the page it was made on: the figures beside the button (what is sent and the charge,
 * in the cents of the books) and, when the page names it, the place those figures were of (plans/209, part B). The
 * place is carried as a short mark, never as the account's number.
 */
export const seenOf = (figures: { sendCents: number; feeCents: number; currency?: string }, place: string | null = null): string =>
  `${figures.currency ?? "usd"}:${figures.sendCents}:${figures.feeCents}${place === null ? "" : `:${placeMarkOf(place)}`}`;

/** A place of hers as a press names it. */
export const placeMarkOf = (place: string): string => createHash("sha256").update(place).digest("hex").slice(0, 16);

/** What a press carried, taken apart: its figures, and the mark of its place (null from a page or an app that names none). */
export function readSeen(seen: string): { figures: string; place: string | null } {
  const parts = seen.split(":");
  return { figures: parts.slice(0, 3).join(":"), place: parts.length > 3 ? parts.slice(3).join(":") : null };
}
