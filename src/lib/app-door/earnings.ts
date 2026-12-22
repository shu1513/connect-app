/**
 * A host's earnings, for the phone app (plans/45-phone-apps/16-a-hosts-earnings.md): what the
 * website's earnings box reads, gathered field by field with the website's own functions, and
 * "Collect earnings" on the very function the website's button calls.
 *
 * Reading only reads: nothing is written, also not what Stripe says about the payout account.
 * What may be said about each share is decided in earnings-shown.ts; nothing else of a share is
 * handed on from here.
 */
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { whenFor } from "@/lib/booking/emails";
import { disputePagesOf } from "@/lib/disputes/pages";
import { formatMoney } from "@/lib/payments/access";
import { collectEarnings, disputeMessageWaiting, lastCollectionOf, NOT_VALID, unsentEarnings } from "@/lib/payments/collect";
import { previewOfCollection } from "@/lib/payments/collect-preview";
import { collectWords, collectWordsOwnAccount, earningsRuleLines, earningsRulesAbroad, EARNINGS_WORDS as W, fromWords, lastCollectionWords, readyWords, waitingWords } from "@/lib/payments/earnings-words";
import { ownMoneySum, ownMoneyText, withOwnMoney } from "@/lib/payments/own-money";
import { feeWordsViewFor } from "@/lib/payments/pay-way";
import { payoutsReadyNow } from "@/lib/payments/hosts";
import { MoneyError } from "@/lib/payments/operations";
import { PAYOUT_WORDS } from "@/lib/payments/payout-words";
import { stripeConfigured } from "@/lib/payments/stripe";
import { STARTED_BY_CONNECT, STARTED_BY_CONNECT_OWN_ACCOUNT } from "@/lib/payments/uncollected-words";
import { HOME_COUNTRY } from "@/lib/profiles/countries";
import { disputeLinksFor, disputeListFor } from "./disputes";
import { disputedShown, refusalForApp, sharesShown, type DisputeOfShare } from "./earnings-shown";
import { owedListFor } from "./owed";
import type { AppEarnings, AppPart } from "./types";

/** What the signed-in person's earnings screen shows. The person is the one who is signed in, and nobody else's money is read. */
export async function earningsFor(person: { id: string; timeZone: string | null }, now: Date = new Date()): Promise<AppEarnings> {
  const userId = person.id;
  const [[profile], [settings]] = await Promise.all([
    db.select({ country: schema.hostProfiles.country }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId)),
    db.select({ accountId: schema.hostSettings.stripeAccountId, payoutsReady: schema.hostSettings.payoutsReady }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, userId)),
  ]);
  // Every host has the line about the statement, whether or not payouts are set up, as on the website.
  const noBox = { title: W.title, lastKnown: null, box: null, statement: profile ? W.statement : null };
  // The website draws its earnings box only for someone with a payout account, and only while Stripe is set up.
  if (!stripeConfigured()) return { ...noBox, none: PAYOUT_WORDS.off, toPayouts: null };
  if (!settings?.accountId) return { ...noBox, none: profile ? PAYOUT_WORDS.notStarted : PAYOUT_WORDS.needsProfile, toPayouts: profile ? W.toPayouts : null };

  // Whether she can be paid is asked of Stripe now, as the website's page asks when it opens: a saved "not ready"
  // would hide the button from a host whose account Stripe has finished checking. Only asked, nothing written down.
  let linkedReady = settings.payoutsReady;
  let lastKnown: string | null = null;
  try {
    linkedReady = await payoutsReadyNow(userId, settings.accountId);
  } catch (error) {
    // The error's own words, cut short, so that a fault of ours reads differently from Stripe not answering. Never the
    // error itself: one from Stripe can carry the whole account with it.
    console.error("[payments] could not check a payout account with Stripe for the app's earnings", error instanceof Error ? `${error.name}: ${error.message.slice(0, 300)}` : "something that is not an error");
    lastKnown = PAYOUT_WORDS.lastKnown;
  }

  const linkedAbroad = profile ? profile.country !== HOME_COUNTRY : false;
  const secondRule = profile ? earningsRulesAbroad(linkedAbroad, feeWordsViewFor(profile.country)) : null;
  const earnings = await unsentEarnings(now, userId);
  const ready = earnings.filter((one) => one.heldBack === null);
  const collection = await lastCollectionOf(userId);
  // The charge and what is sent count every share that is ready in the place a press takes (plan 83, part 3, piece
  // 3b). A host who never changed her country has one place: one collection sends them all, to the account linked to her.
  const { would, shares: taken, payoutsReady, abroad, ownAccount, onePlace } = await previewOfCollection(userId, ready, { payoutsReady: linkedReady, abroad: linkedAbroad, ownAccount: secondRule === W.rulesOwnAccount });
  const tooSoon = collection !== null && now < collection.againAt;
  // A press would be refused for this reason, so the button is not offered while it lasts (minutes).
  const waitForStripe = would !== null && payoutsReady && !tooSoon && (await disputeMessageWaiting());
  // The dispute that holds a named share back, as the website's box finds it. The way to its screen is handed on
  // only for a dispute that is her own and that the app shows (part 16c).
  const pages = await disputePagesOf(disputedShown(earnings));
  const links = await disputeLinksFor(userId, [...pages.values()].map((page) => page.id));
  const disputes = new Map<string, DisputeOfShare>([...pages].map(([paymentId, page]) => [paymentId, { lost: page.lost, link: links.get(page.id) ?? null }]));
  // Every time on this screen is written here, for her account's time zone: the list of her bank disputes names a
  // call's time that way, and one screen has one zone (plans/58-one-time-zone-on-a-screen.md).
  const when = (moment: Date) => whenFor(person, moment);
  const shown = sharesShown(earnings, disputes, formatMoney, when);
  const takenCents = taken.reduce((sum, one) => sum + one.shareCents, 0);
  const again: AppPart[] = collection ? [`${W.collectAgain} `, when(collection.againAt), "."] : [];

  // The website's reasons in the website's order; one at most is said. With nothing ready there is no sentence
  // about a small amount. The waiting dispute message can be about anyone's payment, so it is said neutrally.
  const why: AppPart[] | null = ready.length > 0 && !would ? [W.tooLittle] : would && !payoutsReady ? [W.payoutNotReadyApp] : would && tooSoon ? again : waitForStripe ? [W.notNow] : null;

  return {
    title: W.title,
    lastKnown,
    none: null,
    toPayouts: would && !payoutsReady ? W.toPayouts : null,
    box: {
      // Folded behind one button in the apps (the founder, 21 December 2026: less to read). For a host in the United
      // States the line about Stripe's own schedule stands with them, no longer under the box.
      rules: profile && linkedReady ? [...earningsRuleLines(feeWordsViewFor(profile.country)), ...(secondRule ? [secondRule] : [W.afterHome])] : [],
      rulesFold: W.feesFold,
      ready: [{ bold: readyWords(withOwnMoney(formatMoney(shown.readyCents), ownMoneySum(ready))) }, ...(shown.from.length > 0 ? [fromWords(shown.from)] : [])],
      why,
      collect:
        would && payoutsReady && !tooSoon && !waitForStripe
          ? {
              // Made for this reading, as the website makes one when it draws its button: the same number sent twice is one collection.
              id: randomUUID(),
              // (A host who changed her country and has earnings ready in two places reads one more sentence: which place this collection takes.)
              words:
                (would.own
                  ? collectWordsOwnAccount({ ready: withOwnMoney(formatMoney(takenCents), ownMoneySum(taken)), charge: formatMoney(would.feeCents), chargeOwn: ownMoneyText(would.own.fee), paidOwn: ownMoneyText(would.own.paid) })
                  : collectWords({ ready: formatMoney(takenCents), charge: formatMoney(would.feeCents), sent: formatMoney(would.sendCents), abroad })) + (onePlace ? ` ${onePlace}` : ""),
              button: W.collectButton,
              no: W.no,
              notKnown: W.notConfirmedApp,
            }
          : null,
      waiting: shown.lines.length > 0 ? { words: [{ bold: waitingWords(withOwnMoney(formatMoney(shown.waitingCents), ownMoneySum(earnings.filter((one) => one.heldBack !== null)))) }], lines: shown.lines } : null,
      // The collection as totals, whatever was in it. Said once: "collect again" stands beside the money that is ready when there is some, otherwise here.
      last: collection
        ? [
            { bold: `${W.lastHead} ` },
            when(collection.last.acceptedAt),
            `: ${lastCollectionWords(collection.last, formatMoney)}`,
            ...(collection.last.startedAs === "helper" ? [` ${collection.last.ownAccount ? STARTED_BY_CONNECT_OWN_ACCOUNT : STARTED_BY_CONNECT}`] : []),
            ...(tooSoon && !would ? [" ", ...again] : []),
          ]
        : null,
      // Money owed back, or taken back, about a call or a member's time: the website's list, under her last collection (part 16b).
      owed: await owedListFor(person),
      // Her bank disputes about a call or a membership month: all that are open, and the latest five that are over (part 16c).
      disputes: await disputeListFor(person),
      // (By the place a press takes; with nothing ready, by where she is today. Her own Stripe account: plans/78.)
      after: ownAccount ? W.afterOwnAccount : abroad ? W.afterAbroad : "",
    },
    statement: profile ? W.statement : null,
  };
}

/** What a press answered: the sentence for a collection that was accepted or whose outcome is not known, or the refusal to send. */
export type Collected = { said: string } | { refused: string | null };

/**
 * One press of "Collect earnings" from the app: the website's button, on the same function. The
 * host is the signed-in person, the money goes to that person's own payout account, and the same
 * person is written down as the one who pressed; only the collection's number comes from the app.
 *
 * A refusal before anything was accepted is said in the app's words (earnings-shown.ts), with
 * "nothing was sent". A number that is not one, or is another host's, gets the door's plain
 * refusal (`refused: null`). Anything else may have happened after acceptance, so it never says
 * that nothing was sent.
 */
export async function collectFor(userId: string, collectionId: unknown): Promise<Collected> {
  try {
    await collectEarnings({ collectionId: typeof collectionId === "string" ? collectionId : "", hostId: userId, startedBy: userId });
    return { said: W.acceptedApp };
  } catch (error) {
    if (error instanceof MoneyError) return { refused: error.message === NOT_VALID ? null : `${refusalForApp(error.message)}${W.nothingSent}` };
    console.error("[payments] collecting earnings failed for the app", error instanceof Error ? `${error.name}: ${error.message}` : "error");
    return { said: W.notConfirmedApp };
  }
}
