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
import { whenFor, zoneFor } from "@/lib/booking/emails";
import { disputePagesOf } from "@/lib/disputes/pages";
import { sentenceLanguage } from "@/lib/home/day-names";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { isRefusal } from "@/lib/home/refusal";
import { say } from "@/lib/home/say";
import { sentenceParts } from "@/lib/home/sentence-parts";
import { formatMoney } from "@/lib/payments/access";
import { collectEarnings, disputeMessageWaiting, firstPaymentStill, lastCollectionOf, NOT_VALID, seenOf, unsentEarnings } from "@/lib/payments/collect";
import { getsExactly, previewOfCollection } from "@/lib/payments/collect-preview";
import { EARNINGS_BOX_WORDS } from "@/lib/payments/earnings-box-words";
import { moneysShown } from "@/lib/payments/earnings-lines";
import { earningsSaidIn } from "@/lib/payments/earnings-said";
import { ownMoneyText, sharesText } from "@/lib/payments/own-money";
import { feeWordsViewFor, payWayOf } from "@/lib/payments/pay-way";
import { readyLinked } from "@/lib/payments/ready-link";
import { asPriceCurrency } from "@/lib/payments/pricing";
import { payoutsReadyNow } from "@/lib/payments/hosts";
import { MoneyError } from "@/lib/payments/operations";
import { stripeConfigured } from "@/lib/payments/stripe";
import { HOME_COUNTRY } from "@/lib/profiles/countries";
import { words } from "@/words/areas";
import { disputeLinksFor, disputeListFor } from "./disputes";
import { disputedShown, readyShown, refusalForApp, sharesShown, type DisputeOfShare, type WhenWriter } from "./earnings-shown";
import { owedListFor } from "./owed";
import type { AppEarnings, AppPart } from "./types";

/**
 * What the signed-in person's earnings screen shows. The person is the one who is signed in, and nobody else's
 * money is read. `language`: the asker's (plans/171, piece 3i); English for a check that hands none.
 */
export async function earningsFor(person: { id: string; timeZone: string | null }, language: Language = ENGLISH, now: Date = new Date()): Promise<AppEarnings> {
  const userId = person.id;
  const said = earningsSaidIn(language);
  const { box: W, terms } = said;
  // The screen's name and the way to the payout screen are the Hosting screen's rows: a sentence stands once.
  const hosting = words(language, "hosting").app;
  // So are the payout screen's sentences that stand in place of the box, and the name of the fold the rules stand behind (the area "payouts").
  const paid = words(language, "payouts");
  const [[profile], [settings]] = await Promise.all([
    db.select({ country: schema.hostProfiles.country, priceCurrency: schema.hostProfiles.priceCurrency }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId)),
    db.select({ accountId: schema.hostSettings.stripeAccountId, payoutsReady: schema.hostSettings.payoutsReady }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, userId)),
  ]);
  // Every host has the line about the statement, whether or not payouts are set up, as on the website.
  const noBox = { title: hosting.earnings, lastKnown: null, box: null, statement: profile ? W.statement : null };
  // The website draws its earnings box only for someone with a payout account, and only while Stripe is set up.
  if (!stripeConfigured()) return { ...noBox, none: paid.off, toPayouts: null };
  if (!settings?.accountId) return { ...noBox, none: profile ? paid.notStarted : paid.needsProfileApp, toPayouts: profile ? hosting.payouts : null };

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
    lastKnown = paid.lastKnown;
  }

  const linkedAbroad = profile ? profile.country !== HOME_COUNTRY : false;
  // Paid in the host's own name (plans/78): the money is in her own Stripe account. Read from her country, never from a sentence.
  const linkedOwnAccount = profile ? payWayOf(profile.country) === "host" : false;
  // The money of her price (plans/182): an empty total is written in it, and with her own money nothing is exchanged.
  const priceMoney = profile?.priceCurrency ?? "usd";
  const earnings = await unsentEarnings(now, userId);
  // (Said only above shares it is true for, as on the website: plans/182, part 14.)
  const secondRule = profile ? said.rulesAbroad(linkedAbroad, linkedOwnAccount, priceMoney !== "usd", moneysShown(earnings)) : null;
  const ready = earnings.filter((one) => one.heldBack === null);
  const collection = await lastCollectionOf(userId);
  // The charge and what is sent count every share that is ready in the place a press takes (plan 83, part 3, piece
  // 3b). A host who never changed her country has one place: one collection sends them all, to the account linked to her.
  const { would, shares: taken, payoutsReady, abroad, ownAccount, onePlace, accountId: placeAccount, place } = await previewOfCollection(userId, ready, { payoutsReady: linkedReady, abroad: linkedAbroad, ownAccount: linkedOwnAccount }, language);
  // How long until the money is in her bank (plans/209, part A): until the first payment to a payout account is 14
  // days old, the sentence names the 7 to 14 days of a very first payment. With the rules: the account linked to
  // her. Under the box: the account of the place a press takes.
  const firstToLinked = await firstPaymentStill(userId, settings.accountId, now);
  const firstToPlace = placeAccount === null || placeAccount === settings.accountId ? firstToLinked : await firstPaymentStill(userId, placeAccount, now);
  // A press would be refused for this reason, so the button is not offered while it lasts (minutes).
  const waitForStripe = would !== null && payoutsReady && (await disputeMessageWaiting());
  // The dispute that holds a named share back, as the website's box finds it. The way to its screen is handed on
  // only for a dispute that is her own and that the app shows (part 16c).
  const pages = await disputePagesOf(disputedShown(earnings));
  const links = await disputeLinksFor(userId, [...pages.values()].map((page) => page.id), language);
  const disputes = new Map<string, DisputeOfShare>([...pages].map(([paymentId, page]) => [paymentId, { lost: page.lost, link: links.get(page.id) ?? null }]));
  // Every time on this screen is written here, for her account's time zone: the list of her bank disputes names a
  // call's time that way, and one screen has one zone (plans/58-one-time-zone-on-a-screen.md). In English as her
  // emails write it ("Tuesday, December 1 at 2:15 AM EST"); in another language the same parts, as that language
  // writes them, and only inside a sentence that is itself said in that language.
  const when: WhenWriter = (moment, written) =>
    written === ENGLISH ? whenFor(person, moment) : new Intl.DateTimeFormat(written, { timeZone: zoneFor(person), weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(moment);
  /** A sentence with one moment in it, in the app's parts. `stressed`: the words up to the moment are stressed. */
  const timed = (sentence: string, english: string, moment: Date, stressed = false): AppPart[] => {
    const written = sentenceLanguage(sentence, english, language);
    let passed = false;
    return sentenceParts(sentence, {}, { when: moment.toISOString() }, language).map((part): AppPart => {
      if (typeof part !== "string" && "time" in part) {
        passed = true;
        return when(moment, written);
      }
      return stressed && !passed && typeof part === "string" ? { bold: part } : part;
    });
  };
  const shown = sharesShown(earnings, disputes, formatMoney, when, said);
  const waitingLines = shown.lines.length;

  // The website's reasons in the website's order; one at most is said. With nothing ready there is no sentence
  // about a small amount. The waiting dispute message can be about anyone's payment, so it is said neutrally.
  const why: AppPart[] | null = ready.length > 0 && !would ? [said.tooLittle(taken[0]?.payment.currency ?? priceMoney)] : would && !payoutsReady ? [terms.payoutNotReadyApp] : waitForStripe ? [words(language, "earnings-refusals").notNow] : null;
  // Her last collection: its head with the moment, then what it did. The words that follow the head's moment are
  // joined to what it did, as they always were (": $29.11 sent …").
  const lastSaid = (): AppPart[] => {
    if (!collection) return [];
    const head = timed(W.lastHead, EARNINGS_BOX_WORDS.lastHead, collection.last.acceptedAt, true);
    // (In the money the collection's shares were counted in: one collection, one money.)
    const did = ` ${said.last(collection.last, (cents) => formatMoney(cents, collection.last.currency))}`;
    const end = head.at(-1);
    return typeof end === "string" ? [...head.slice(0, -1), `${end}${did}`] : [...head, did];
  };

  return {
    title: hosting.earnings,
    lastKnown,
    none: null,
    // Always there (1 January 2027): sentences and emails send her to "Earnings" for her payout account too, as the
    // website's row of that name holds both.
    toPayouts: profile ? hosting.payouts : null,
    box: {
      // Folded behind one button in the apps (the founder, 21 December 2026: less to read). For a host in the United
      // States the line about Stripe's own schedule stands with them, no longer under the box.
      rules: profile && linkedReady ? [...said.rules(feeWordsViewFor(profile.country, asPriceCurrency(profile.priceCurrency))), ...(secondRule ? [secondRule] : linkedAbroad || linkedOwnAccount ? [] : [said.afterHome(firstToLinked)])] : [],
      rulesFold: paid.feesFold,
      ready: said.ready(sharesText(ready, priceMoney), shown.from),
      readyFrom: readyLinked(said.ready, sharesText(ready, priceMoney), shown.from),
      ...(ready.length > 0 ? { readyAmount: sharesText(ready, priceMoney) } : {}),
      // What is ready, line by line, for the screen her home screen's box leads to (plans/186).
      readyLines: readyShown(ready, when, said),
      why,
      collect:
        would && payoutsReady && !waitForStripe
          ? {
              // Made for this reading, as the website makes one when it draws its button: the same number sent twice is one collection.
              id: randomUUID(),
              // (With the place these figures are of, plans/209, part B. The app sends it back as it got it.)
              seen: seenOf(would, place),
              // (A host who changed her country and has earnings ready in two places reads one more sentence: which place this collection takes.)
              words:
                // (Her payments in her own money, plans/182, decision 9: the exact charge and what her bank is paid, each written once.)
                (would.own?.exact
                  ? said.collectOwnMoney({ ready: sharesText(taken), charge: ownMoneyText(would.own.fee), paid: ownMoneyText(would.own.paid), kept: would.own.kept ? ownMoneyText(would.own.kept) : null })
                  : would.own
                    ? said.collectOwnAccount({ ready: sharesText(taken), charge: formatMoney(would.feeCents, would.currency), chargeOwn: ownMoneyText(would.own.fee), paidOwn: ownMoneyText(would.own.paid) })
                    : said.collect({ charge: formatMoney(would.feeCents, would.currency), sent: formatMoney(would.sendCents, would.currency), abroad })) + (onePlace ? ` ${onePlace}` : ""),
              button: terms.collectButton,
              notKnown: terms.notConfirmedApp,
              // The press is asked once more, with the website's question (plans/186): "Collect $29.11?", "Yes, collect",
              // "Cancel". Where what she gets is only known as "about": "Are you sure?", with the app's own small "Not now".
              ...(getsExactly(would) ? { sure: say(terms.ask, { amount: getsExactly(would)! }, language), yes: terms.askYes, no: terms.askCancel } : { sure: terms.sure, yes: terms.yes, no: words(language, "app").notNow }),
            }
          : null,
      waiting:
        waitingLines > 0
          ? {
              words: said.waiting(sharesText(earnings.filter((one) => one.heldBack !== null), priceMoney)),
              lines: shown.lines,
              // The name of the button a long list is folded behind, open and shut.
              fold: { show: say(W.showAll, { lines: waitingLines }, language), hide: W.hideList },
            }
          : null,
      // The collection as totals, whatever was in it.
      last: collection
        ? [
            ...lastSaid(),
            // A collection the helper started for her: she had given no sign of life for 90 days (plans/79), or money had waited 75 days in her own Stripe account (plans/78).
            ...(collection.last.startedAs === "helper" ? [` ${said.startedByApp(collection.last.ownAccount)}`] : []),
          ]
        : null,
      // Money owed back, or taken back, about a call or a member's time: the website's list, under her last collection (part 16b). In her language (plans/171, piece 4h).
      owed: await owedListFor(person, language),
      // Her bank disputes about a call or a membership month: all that are open, and the latest five that are over (part 16c). In her language (plans/171, piece 4h).
      disputes: await disputeListFor(person, language),
      // (By the place a press takes; with nothing ready, by where she is today. Her own Stripe account: plans/78.)
      // (And only above amounts it is true for: plans/182, part 14.)
      after: said.after(abroad, ownAccount, moneysShown(earnings, collection?.last), firstToPlace) ?? "",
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
 * refusal (`refused: null`): which refusal it was is asked of the refusal itself, never of its
 * English text (plans/171, part 3, rule 2). Anything else may have happened after acceptance, so
 * it never says that nothing was sent. Every sentence is in the asker's `language`.
 */
export async function collectFor(userId: string, collectionId: unknown, language: Language = ENGLISH, seen: unknown = null, /** The press was made in the box on her home screen (plans/186), which shows no "My last collection": an accepted press is then answered with what the collection did. */ home = false): Promise<Collected> {
  const said = earningsSaidIn(language);
  try {
    // (`seen`: the figures the app was given with its button, sent back with the press; an app from before sends none.)
    await collectEarnings({ collectionId: typeof collectionId === "string" ? collectionId : "", hostId: userId, startedBy: userId, seen: typeof seen === "string" && seen !== "" ? seen : null });
    if (home) {
      // Hers and this very one: read by its host, and said only when it is the collection of this press.
      const made = await lastCollectionOf(userId);
      if (made && made.last.id === collectionId) return { said: said.last(made.last, (cents) => formatMoney(cents, made.last.currency)) };
    }
    return { said: said.terms.acceptedApp };
  } catch (error) {
    if (error instanceof MoneyError) return { refused: isRefusal(error, NOT_VALID) ? null : said.refused(refusalForApp(error, language)) };
    console.error("[payments] collecting earnings failed for the app", error instanceof Error ? `${error.name}: ${error.message}` : "error");
    return { said: said.terms.notConfirmedApp };
  }
}
