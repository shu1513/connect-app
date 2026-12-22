/**
 * "Available now" for the phone app (plans/45-phone-apps/11-available-now.md): the host's switch
 * with the requests waiting for her, and what a customer reads before asking for a call right
 * now. What the website's pages show, from the very same gathering (src/lib/booking/now.ts,
 * now-page.ts) and with the very same sentences (now-words.ts).
 *
 * The answers are built field by field: no account id travels. Every clock the screen counts
 * down comes with the server's own "now".
 */
import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { offerOf, payAfterFor } from "@/lib/booking/bookings";
import { BOOK_WORDS, CARD_WORDS, CONFIRM_ID_FIRST, whatIsAskedFor } from "@/lib/booking/book-words";
import { liveForHost } from "@/lib/booking/now";
import { gatherNowPage } from "@/lib/booking/now-page";
import { NOW, perMinuteCents } from "@/lib/booking/now-rules";
import { NOW_WORDS, nowPoints, payAfterCardTermsMore, payAfterCardTickWords, payAfterPoints, payAfterPrice } from "@/lib/booking/now-words";
import { newRequestKey, PAY_AFTER_CARD_ONCE_VERSION, PAY_AFTER_CARD_VERSION } from "@/lib/booking/rules";
import { MAX_SAVED_CARDS } from "@/lib/booking/saved-card-rules";
import { savedCardsForNow } from "@/lib/booking/saved-cards";
import { WAITING_WORDS } from "@/lib/booking/waiting-words";
import { REQUEST_WORDS } from "@/lib/booking/request-words";
import { formatMoney } from "@/lib/payments/access";
import { stripePublishableKey } from "@/lib/payments/stripe";
import { hostHeading } from "@/lib/profiles/host-page-words";
import { publicProfile, sellerLine } from "@/lib/profiles/profiles";
import { hostIdStand, identityState } from "@/lib/safety/identity";
import { HOST_ID_WORDS, hostIdNeededWords } from "@/lib/safety/identity-words";
import type { AppBookSummary, AppNow } from "./types";

/** How often the screen asks again while it is in front and this phone is not keeping a period alive (the website's page asks as often). */
const NOW_REFRESH_SECONDS = 3;

/**
 * A host's "available now" as her phone shows it. `place`: this phone (`placeFrom`), so the answer can say
 * whether the period that runs is its own. Reading it changes nothing.
 */
export async function nowFor(host: { id: string }, place: string | null, now: Date): Promise<AppNow> {
  // As the website's page decides it: no switch for a host who cannot be booked at all yet, or cannot be paid yet.
  const offer = await offerOf(host.id);
  const live = await liveForHost(host.id, now, place);
  // In the website's order: no page yet, then the identity check, then payouts. A host who has done neither of the
  // last two sees the greyed slide with the way to the check, not the sentence about payouts (plans/82, part 2).
  const idNeeded = offer ? hostIdNeededWords(hostIdStand(await identityState(host.id)), HOST_ID_WORDS.toUse) : null;
  const [paused] = offer ? [] : await db.select({ callsPausedAt: schema.hostProfiles.callsPausedAt }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, host.id));
  const cannot = !offer ? (paused?.callsPausedAt ? NOW_WORDS.notTakingCalls : NOW_WORDS.notApproved) : !idNeeded && !offer.canTakePaid ? NOW_WORDS.noPayout("app") : null;
  return {
    serverNow: now.toISOString(),
    title: NOW_WORDS.title,
    intro: NOW_WORDS.intro,
    cannot,
    idNeeded,
    slide: NOW_WORDS.slide,
    on: live.on ? { period: live.period, mine: live.mine, heading: NOW_WORDS.onHeading, line: live.mine ? NOW_WORDS.keepOpen : NOW_WORDS.elsewhere("app") } : null,
    // (The apps no longer draw `words` while she is off: the founder, 21 December 2026. They are still sent: the app's own check asks for them.)
    off: { heading: NOW_WORDS.offHeading, words: NOW_WORDS.offWords },
    // Always on this screen for a host whose calls now are paid for afterwards, as on the website's page (plans/85, decisions 11 and 18).
    ...(offer && payAfterFor(offer) ? { payAfter: [NOW_WORDS.payAfterHost, NOW_WORDS.payAfterHostFee] } : {}),
    ...(live.again ? { again: true as const } : {}),
    lapsed: NOW_WORDS.lapsed("app"),
    requests: {
      heading: NOW_WORDS.requestsHeading(live.requests.length),
      empty: live.on ? NOW_WORDS.nobodyYet : NOW_WORDS.switchOnFirst,
      // `liveForHost` has already left out every request whose two people may no longer act (decision 5a).
      list: live.requests.map((request) => ({
        id: request.id,
        name: request.customerName,
        photoId: request.photoId,
        // Words without a link (see `AppShownAccount`).
        accounts: request.accounts.map((one) => ({ ...one, url: null })),
        // A call that is paid for afterwards has no line: only the caller, as in the website's box (the founder, 19
        // December 2026: nothing to read while it rings). Empty, not left out: an installed app checks for a text.
        line: request.payAfter ? "" : `${request.lengthMinutes} minutes, free`,
        rating: request.rating ? { average: request.rating.average, count: request.rating.count } : null,
        ratingWords: request.rating ? null : WAITING_WORDS.newCustomer,
        idConfirmed: request.idConfirmed,
        note: request.about,
        respondBy: request.respondBy,
        blockSure: NOW_WORDS.blockSure(request.customerName, "app"),
      })),
    },
    words: {
      answerBefore: NOW_WORDS.answerWithinBefore,
      answerAfter: NOW_WORDS.answerWithinAfter,
      timeUp: NOW_WORDS.timeUp,
      hint: NOW_WORDS.acceptHint,
      accept: NOW_WORDS.accept,
      decline: NOW_WORDS.decline,
      block: NOW_WORDS.declineAndBlock,
      blockYes: NOW_WORDS.blockYes,
      blockNo: NOW_WORDS.blockNo,
      blockAgain: NOW_WORDS.blockAgain,
    },
    arrived: { ...NOW_WORDS.arrived },
    hereSeconds: NOW.heartbeatSeconds,
    refreshSeconds: NOW_REFRESH_SECONDS,
  };
}

/**
 * What a customer reads before asking this host for a call right now, or null when there is no such page for
 * anyone to open. The same four outcomes as the website's page, by the same function; as one more kind of the
 * summary for a booked call, so the app's one screen shows both (a call now has no time yet, and no note).
 */
export async function nowSummaryFor(person: { id: string }, handle: string, length: string | null, now: Date): Promise<AppBookSummary | null> {
  const profile = await publicProfile(handle);
  if (!profile) return null;
  const page = await gatherNowPage(person, profile, length ?? undefined, now);
  const name = profile.displayName;
  if (page.kind === "gone") return { kind: "gone", title: NOW_WORDS.goneTitle(name), button: NOW_WORDS.goneBack };
  if (page.kind === "own") return { kind: "own", title: BOOK_WORDS.ownTitle, words: BOOK_WORDS.own };
  if (page.kind === "confirm_id") return { kind: "confirm_id", title: CONFIRM_ID_FIRST.title, words: CONFIRM_ID_FIRST.words(page.reason, name), small: CONFIRM_ID_FIRST.small(name), button: CONFIRM_ID_FIRST.button };
  const { offer, paid } = page;
  if (page.payAfter) {
    // A call without a length, paid for after the call (plans/85-call-now-pay-after.md): the price by the minute,
    // its sentences, and the words for the app's tick box. A card typed in the app is saved in the account, as one
    // typed on the website is (plans/151-call-now-starts-at-accept.md, part 5), unless every place is taken: the
    // words say which.
    const { cards, notForNow } = await savedCardsForNow(person.id, now);
    const fresh = cards.filter((card) => !card.expired);
    const full = fresh.length >= MAX_SAVED_CARDS;
    // The cards the box offers: a prepaid card cannot pay for a call now, and is not in the list.
    const usable = fresh.filter((card) => !notForNow.includes(card.id));
    const per15 = formatMoney(offer.pricePer15Cents);
    const perMinute = formatMoney(perMinuteCents(offer.pricePer15Cents));
    return {
      kind: "now",
      heading: hostHeading(name, profile.socials[0]),
      title: NOW_WORDS.callTitle(name),
      minutes: page.minutes,
      payAfter: true,
      price: payAfterPrice(per15, perMinute),
      what: whatIsAskedFor(paid, 0),
      pointsTitle: NOW_WORDS.pointsTitle,
      seller: await sellerLine(profile.userId, name),
      points: payAfterPoints({ hostName: name, per15, perMinute, hostToo: page.hostToo, where: "app" }),
      cardTerms: payAfterCardTickWords(per15, perMinute, full),
      cardTermsVersion: full ? PAY_AFTER_CARD_ONCE_VERSION : PAY_AFTER_CARD_VERSION,
      // The box on her screen (plans/151, part 5b): the card right there and one button, as the website's box. With
      // every place taken and no card that can pay for a call now there is nothing to choose and nothing may be
      // typed: the app then falls back to the screen with the tick box, and the card is for this call only.
      box:
        full && usable.length === 0
          ? null
          : {
              card: {
                title: CARD_WORDS.title,
                publishableKey: stripePublishableKey(),
                saved: usable.map((card) => ({ id: card.id, label: card.label, terms: payAfterCardTermsMore(per15, perMinute, { label: card.label }) })),
                full: full ? CARD_WORDS.full : null,
                change: CARD_WORDS.change,
                useNew: CARD_WORDS.useNew,
                savedLine: CARD_WORDS.savedLine,
                termsTitle: BOOK_WORDS.cardTermsTitle,
                termsNew: payAfterCardTermsMore(per15, perMinute, "new"),
                notSaved: REQUEST_WORDS.cardNotSaved,
              },
              nothing: NOW_WORDS.nothingNow,
              button: NOW_WORDS.callNow,
              version: PAY_AFTER_CARD_VERSION,
            },
      idLine: page.idConfirmed ? BOOK_WORDS.idLine(name) : null,
      button: NOW_WORDS.button(paid),
      requestKey: newRequestKey(now),
      seen: { price: offer.pricePer15Cents },
    };
  }
  return {
    kind: "now",
    heading: hostHeading(name, profile.socials[0]),
    title: NOW_WORDS.callTitle(name),
    minutes: page.minutes,
    price: BOOK_WORDS.price(page.totalCents, page.minutes),
    // What is being asked for, in the words the app stores' rules turn on. A call now can be cancelled for free until it starts.
    what: whatIsAskedFor(paid, 0),
    pointsTitle: NOW_WORDS.pointsTitle,
    seller: await sellerLine(profile.userId, name),
    points: nowPoints({ hostName: name, hostToo: page.hostToo, where: "app" }),
    // No card box: a call now with a length is a free call (one that costs something is the kind above).
    cardTerms: null,
    cardTermsVersion: null,
    idLine: page.idConfirmed ? BOOK_WORDS.idLine(name) : null,
    button: NOW_WORDS.button(paid),
    // Made here, as for a booked call: sent twice with it, a request counts once.
    requestKey: newRequestKey(now),
    seen: { price: offer.pricePer15Cents },
  };
}
