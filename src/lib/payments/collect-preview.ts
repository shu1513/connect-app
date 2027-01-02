/**
 * What the Earnings page says a press of "Collect earnings" would do, on the website and in the phone apps
 * (plans/83-a-host-changes-her-country/03-the-six-new-countries.md, piece 3b).
 *
 * A collection takes the ready shares of one place (collect-place.ts). For a host who never changed her country
 * that is everything that is ready, and this gives back exactly what her page always worked out. A host who moved
 * between the 33 countries and the six has money in two places for a while: the page then shows the amounts of the
 * place a press would take, says whether THAT place's account is ready, and adds one sentence.
 *
 * It only reads. The place is chosen from the books; a press also asks Stripe (collect.ts). One thing is asked of
 * Stripe here too: for payments in her own money the page says exact amounts (plans/182, decision 9), so it looks
 * whether money is missing in her account after a take-back, which a press fills first.
 */
import { db } from "@/db";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { HOME_COUNTRY, hostCountryName } from "@/lib/profiles/countries";
import { words } from "@/words/areas";
import { formatMoney } from "./access";
import { placeToCollect, wouldCollect, type Earning } from "./collect";
import { AT_CONNECT } from "./collect-place";
import { onePlaceSaid } from "./earnings-lines";
import { placeAccountReady } from "./hosts";
import { lookAtOwnAccount } from "./own-account-collect";
import { ownMoneyText } from "./own-money";
import { accountOfPlace } from "./place";
import { openSetAsides, setAsideIn } from "./set-aside";

export type CollectPreview = {
  /** The ready shares a press would take: those of one place. */
  shares: Earning[];
  /** What the press would send, after the payout fee. Null when there would be no collection. */
  would: ReturnType<typeof wouldCollect>;
  /** Whether the account this place's money goes to, or is paid from, is ready. */
  payoutsReady: boolean;
  /** This place is an own Stripe account of hers (plans/78): her bank is paid from there, in her own money. */
  ownAccount: boolean;
  /** This place's money is sent to an account outside the United States. */
  abroad: boolean;
  /** For a host with ready earnings in more than one place: the sentence that says which place this collection takes. */
  onePlace: string | null;
  /** The payout account of this place, where it is known; null with nothing ready: then it is the account linked to her (plans/209, part A). */
  accountId: string | null;
  /** Which place these figures are of (collect-place.ts), for the press to carry back (plans/209, part B); null with nothing ready. */
  place: string | null;
};

/**
 * `linked` is what the page knows about where she is today: whether the account linked to her is ready (as last
 * written down, or as Stripe said just now), whether she is abroad, and whether she is paid in her own name. With
 * nothing ready, it is what is shown. `language`: the reader's, for that one sentence (plans/171, piece 3i); English
 * for a check that hands none.
 */
/**
 * What a press would bring her, where it is known to the cent: the question names it ("Collect $29.11?", plans/186).
 * Null where it is only "about" (a host paid in her own name, whose amount Stripe converts): the question is then
 * "Are you sure?".
 */
export function getsExactly(would: NonNullable<CollectPreview["would"]>): string | null {
  return would.own ? (would.own.exact ? ownMoneyText(would.own.paid) : null) : formatMoney(would.sendCents, would.currency);
}

export async function previewOfCollection(hostId: string, ready: Earning[], linked: { payoutsReady: boolean; abroad: boolean; ownAccount: boolean }, language: Language = ENGLISH): Promise<CollectPreview> {
  // What is set aside for a refund she gave after she was paid (plans/210): a press takes it first, so the page
  // counts it off too, and never names an amount she will not get.
  const open = await openSetAsides(db, hostId);
  const first = placeToCollect(ready, [], open);
  if (!first) return { shares: ready, would: wouldCollect(ready), ...linked, onePlace: null, accountId: null, place: null };
  // As a press does: a place whose account is not ready is passed over for the next one. When none is ready, it is
  // the first one, so that she reads why that one cannot be collected.
  const notReady: string[] = [];
  let shown: CollectPreview | null = null;
  for (let choice: typeof first | null = first; choice && !notReady.includes(choice.key); choice = placeToCollect(ready, notReady, open)) {
    // (No other place can be paid: what was looked at first is shown, with its account that is not ready.)
    if (shown && !choice.canBePaid) break;
    const ownAccount = choice.key !== AT_CONNECT;
    const account = await accountOfPlace(db, hostId, choice.key, choice.shares[0].payment.sellerCountry);
    // The linked account: what the page knows. An account she left when she moved: Stripe is asked, and only asked.
    const payoutsReady = await placeAccountReady(account, linked.payoutsReady).catch((error) => {
      console.error("[payments] could not ask Stripe about an earlier payout account for the earnings page", error instanceof Error ? `${error.name}: ${error.message.slice(0, 300)}` : "something that is not an error");
      return false;
    });
    const preview: CollectPreview = {
      shares: choice.shares,
      would: wouldCollect(choice.shares, choice.shares.length === 0 ? 0 : setAsideIn(open, choice.key, choice.shares[0].payment.currency)),
      payoutsReady,
      ownAccount,
      abroad: account ? account.country !== HOME_COUNTRY : linked.abroad,
      onePlace: choice.places > 1 ? onePlaceSaid(words(language, "earnings-terms"), ownAccount && account ? { code: account.country, name: hostCountryName(account.country) } : null, language) : null,
      accountId: account?.accountId ?? null,
      place: choice.key,
    };
    // Her payments in her own money: what her bank is paid is said exactly. Money that is missing in her Stripe
    // account after a take-back is filled first out of these earnings (own-account-collect.ts), so it is taken
    // off here as the press takes it off, and said. (When Stripe cannot be asked, the sentence is as before.)
    const own = preview.would?.own;
    const inOwnAccount = ownAccount ? choice.shares.filter((share) => share.own !== null) : [];
    if (account && payoutsReady && inOwnAccount.length > 0) {
      // The look a press takes (lookAtPlace in collect.ts), with the same figures, whatever money the payments
      // were priced in.
      const total = inOwnAccount.reduce((sum, share) => sum + share.own!.amount, 0);
      const paid = wouldCollect(inOwnAccount)?.own?.paid.amount ?? total;
      const seen = await lookAtOwnAccount({ hostId, account: account.accountId, currency: inOwnAccount[0].own!.currency, country: account.country, own: total, charge: total - paid }).catch((error) => {
        console.error("[payments] could not look at a host's own Stripe account for the earnings page", error instanceof Error ? `${error.name}: ${error.message.slice(0, 300)}` : "something that is not an error");
        return null;
      });
      if (own?.exact) {
        const kept = Math.min(seen?.missing ?? 0, own.paid.amount);
        if (kept > 0) preview.would = { ...preview.would!, own: { ...own, paid: { amount: own.paid.amount - kept, currency: own.paid.currency }, kept: { amount: kept, currency: own.paid.currency } } };
      }
      // A place Stripe's balance says cannot be paid now (not available yet, or less than the bank's smallest
      // payment once what is missing is filled) is passed over by a press for her next place. So is an account
      // she left whose balance Stripe does not give. The page does the same, so that it shows the place a press
      // would take: a press carries its place (plans/209, part B), and one that showed another place than it
      // takes is refused.
      if ((seen ? seen.no : !account.linked) && choice.places > 1) {
        shown ??= preview;
        notReady.push(choice.key);
        continue;
      }
    }
    if (payoutsReady || choice.places === 1) return preview;
    shown ??= preview;
    notReady.push(choice.key);
  }
  return shown!;
}

/**
 * For the words before an account is deleted (profiles/deleting.ts): whether everything she has not collected can
 * still be sent to her afterwards. Every place that holds something of hers must have an account that is ready:
 * the linked one as last written down (`linkedReady`), an account she left when she moved as Stripe says now. With
 * nothing uncollected it is what is known about the linked account.
 */
export async function everyPlaceReady(hostId: string, earnings: Earning[], linkedReady: boolean): Promise<boolean> {
  const countryOf = new Map<string | null, string | null>();
  for (const earning of earnings) if (earning.shareCents > 0) countryOf.set(earning.place, earning.payment.sellerCountry);
  if (countryOf.size === 0) return linkedReady;
  for (const [key, country] of countryOf) {
    if (key === null) return false;
    const ready = await placeAccountReady(await accountOfPlace(db, hostId, key, country), linkedReady).catch(() => false);
    if (!ready) return false;
  }
  return true;
}
