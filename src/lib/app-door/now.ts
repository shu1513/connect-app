/**
 * "Available now" for the phone app (plans/45-phone-apps/11-available-now.md): the host's switch
 * with the requests waiting for her, and what a customer reads before asking for a call right
 * now. What the website's pages show, from the very same gathering (src/lib/booking/now.ts,
 * now-page.ts) and with the very same sentences (now-words.ts).
 *
 * The answers are built field by field: no account id travels. Every clock the screen counts
 * down comes with the server's own "now".
 */
import { hourOf } from "@/lib/home/hourly-price";
import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { offerOf, payAfterFor } from "@/lib/booking/bookings";
import { bookSaid } from "@/lib/booking/book-said";
import { cardWords, confirmIdWordsSaid, priceSaid, whatIsAskedFor } from "@/lib/booking/book-words";
import { liveForHost } from "@/lib/booking/now";
import { gatherNowPage } from "@/lib/booking/now-page";
import { NOW, perMinuteCents } from "@/lib/booking/now-rules";
import { nowSaid } from "@/lib/booking/now-said";
import { goneSaid, NOW_WORDS, nowButton, nowPoints, payAfterCardTermsMore, payAfterCardTickWords, payAfterPoints, payAfterPrice } from "@/lib/booking/now-words";
import { newRequestKey, PAY_AFTER_CARD_ONCE_VERSION, PAY_AFTER_CARD_VERSION } from "@/lib/booking/rules";
import { MAX_SAVED_CARDS } from "@/lib/booking/saved-card-rules";
import { savedCardsForNow } from "@/lib/booking/saved-cards";
import { words } from "@/words/areas";
import { answerWithinCut, cannotSaid, introSaid, requestsHeadingSaid } from "@/lib/home/available-now-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { minutesSaid } from "@/lib/home/home-words";
import { requestLineSaid } from "@/lib/home/host-requests-words";
import { say } from "@/lib/home/say";
import { formatMoney } from "@/lib/payments/access";
import { stripePublishableKey } from "@/lib/payments/stripe";
import { hostHeading } from "@/lib/profiles/host-page-words";
import { publicProfile, sellerLine } from "@/lib/profiles/profiles";
import { hostIdStand, identityState } from "@/lib/safety/identity";
import { idBoxFor, idRuleSaid } from "./identity";
import { idNeededSaid } from "@/lib/safety/identity-said";
import type { AppBookSummary, AppNow } from "./types";
import { declineAndBlockSureSaid } from "@/lib/safety/block-words";
import { blockSaidIn } from "@/lib/safety/said";
import { holdCounts } from "@/lib/safety/hold";

/** How often the screen asks again while it is in front and this phone is not keeping a period alive (the website's page asks as often). */
const NOW_REFRESH_SECONDS = 3;

/**
 * A host's "available now" as her phone shows it. `place`: this phone (`placeFrom`), so the answer can say
 * whether the period that runs is its own. Reading it changes nothing.
 *
 * `language`: the asker's (plans/171, part 3, piece 3q). Every sentence her screens draw is said in it: the
 * slide's and the box's own (the area "available-now"), what sliding it on means for her pay (the area
 * "available-now-terms"), the slide's name (a host card's word), "Decline" (the area "more-time") and the line
 * about the identity check (the area "id-check"), and a customer's "Rating: New" (the list of requests' word, the
 * area "host-requests"), and the words of "Decline and block" (the area "block", part 4, piece 4g; "No" is the
 * area "ended"). English still, each named where it stands: what no screen draws any more.
 */
export async function nowFor(host: { id: string }, place: string | null, now: Date, language: Language = ENGLISH): Promise<AppNow> {
  const said = words(language, "available-now");
  const title = words(language, "host-card").availableNow;
  const terms = words(language, "available-now-terms");
  const requests = words(language, "host-requests");
  const blocking = blockSaidIn(language);
  // As the website's page decides it: no switch for a host who cannot be booked at all yet, or cannot be paid yet.
  const offer = await offerOf(host.id);
  const live = await liveForHost(host.id, now, place);
  // In the website's order: no page yet, then the identity check, then payouts. A host who has done neither of the
  // last two sees the greyed slide with the way to the check, not the sentence about payouts (plans/82, part 2).
  const idNeeded = offer ? idNeededSaid(hostIdStand(await identityState(host.id)), "toUse", language) : null;
  // (Not taking calls: paused for missed calls, plans/99, or on hold, plans/179, part 3. Her home screen's box says which.)
  const [paused] = offer ? [] : await db.select({ callsPausedAt: schema.hostProfiles.callsPausedAt, onHoldAt: schema.hostProfiles.onHoldAt }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, host.id));
  const cannot = !offer ? cannotSaid(said, paused?.callsPausedAt || (await holdCounts(db, paused?.onHoldAt)) ? "paused" : "notApproved", "app", language) : !idNeeded && !offer.canTakePaid ? cannotSaid(said, "noPayout", "app", language) : null;
  // The countdown, cut where the clock stands: the apps write the clock themselves. (The space after each is what
  // an app was always sent, from when a hint stood behind the countdown; the apps drop it.)
  const countdown = answerWithinCut(said);
  return {
    serverNow: now.toISOString(),
    title,
    intro: introSaid(said, NOW.answerMinutes, language),
    cannot,
    idNeeded,
    slide: title,
    // (`line` while this phone keeps it on is drawn by no screen any more: English, see `NOW_WORDS`.)
    on: live.on ? { period: live.period, mine: live.mine, heading: said.onHeading, line: live.mine ? NOW_WORDS.keepOpen : said.elsewhereApp } : null,
    // (The apps no longer draw `words` while she is off: the founder, 21 December 2026. They are still sent, in English: the app's own check asks for them.)
    off: { heading: said.offHeading, words: NOW_WORDS.offWords },
    // Always on this screen for a host whose calls now are paid for afterwards, as on the website's page (plans/85, decisions 11 and 18).
    ...(offer && payAfterFor(offer) ? { payAfter: [terms.payAfterHost, terms.payAfterHostFee] } : {}),
    ...(live.again ? { again: true as const } : {}),
    lapsed: said.lapsedApp,
    requests: {
      heading: requestsHeadingSaid(said, live.requests.length, language),
      // (While she is off nothing is drawn in its place: English, see `NOW_WORDS`.)
      empty: live.on ? said.nobodyYet : NOW_WORDS.switchOnFirst,
      // `liveForHost` has already left out every request whose two people may no longer act (decision 5a).
      list: live.requests.map((request) => ({
        id: request.id,
        name: request.customerName,
        photoId: request.photoId,
        // Words without a link (see `AppShownAccount`).
        accounts: request.accounts.map((one) => ({ ...one, url: null })),
        // A call that is paid for afterwards has no line: only the caller, as in the website's box (the founder, 19
        // December 2026: nothing to read while it rings). Empty, not left out: an installed app checks for a text.
        // (The line is the one of the list "Requests for calls" for a request with nothing to pay: the area "host-requests".)
        line: request.payAfter ? "" : requestLineSaid(requests, request.lengthMinutes, null, language),
        rating: request.rating ? { average: request.rating.average, count: request.rating.count } : null,
        // (The word of the list "Requests for calls": the area "host-requests".)
        ratingWords: request.rating ? null : requests.ratingNew,
        idConfirmed: request.idConfirmed,
        note: request.about,
        respondBy: request.respondBy,
        blockSure: declineAndBlockSureSaid(blocking, request.customerName, "app"),
      })),
    },
    words: {
      answerBefore: countdown.before,
      answerAfter: `${countdown.after} `,
      timeUp: `${said.timeUp} `,
      // (Drawn by no screen any more: English, see `NOW_WORDS`.)
      hint: NOW_WORDS.acceptHint,
      accept: said.accept,
      // ("Decline" stands once, where a host answers a request for more time.)
      decline: words(language, "more-time").decline,
      block: blocking.own.now.declineAndBlock,
      blockYes: blocking.own.now.yes,
      blockNo: blocking.shared.no,
      blockAgain: blocking.own.now.again,
    },
    // (`title` and `later` are drawn by no screen any more: English, see `NOW_WORDS`.)
    arrived: { title: NOW_WORDS.arrived.title, words: say(said.arrived.words, { minutes: NOW.answerMinutes }, language), open: said.arrived.open, later: NOW_WORDS.arrived.later },
    hereSeconds: NOW.heartbeatSeconds,
    refreshSeconds: NOW_REFRESH_SECONDS,
  };
}

/**
 * What a customer reads before asking this host for a call right now, or null when there is no such page for
 * anyone to open. The same four outcomes as the website's page, by the same function; as one more kind of the
 * summary for a booked call, so the app's one screen shows both (a call now has no time yet, and no note).
 *
 * `language`: the asker's (plans/171, piece 2j). Every sentence is said in it: the box's own (the area "call-now"),
 * what the press agrees to about the card (the area "now-card-terms"), and what the request for a time says too
 * (the area "booking": one's own page, "one thing first", the card's labels). One line is English still, named
 * where it stands: it is the request's own.
 */
export async function nowSummaryFor(person: { id: string }, handle: string, length: string | null, now: Date, language: Language = ENGLISH): Promise<AppBookSummary | null> {
  const profile = await publicProfile(handle);
  if (!profile) return null;
  const said = nowSaid(language);
  const booking = bookSaid(language);
  const { book } = booking;
  const cards = cardWords(booking);
  const page = await gatherNowPage(person, profile, length ?? undefined, now);
  const name = profile.displayName;
  if (page.kind === "gone") return { kind: "gone", title: goneSaid(said, name), button: said.now.goneBack };
  if (page.kind === "own") return { kind: "own", title: book.ownTitle, words: book.own };
  // (`id`: the box an app since plans/200 draws. The rest is for a copy from before, which opens its ID screen.)
  if (page.kind === "confirm_id")
    return { kind: "confirm_id", title: book.confirmId.title, words: confirmIdWordsSaid(booking, page.reason, name), small: say(book.confirmId.small, { host: name }, language), button: book.confirmId.button, id: await idBoxFor(person, page.stand, page.reason === "host" ? idRuleSaid(name, language) : null, language) };
  const confirmed = page.idConfirmed ? words(language, "id-check").confirmed : null;
  const title = say(said.now.title, { host: name }, language);
  const idLine = page.idConfirmed ? say(book.idLine, { host: name }, language) : null;
  const { offer, paid } = page;
  if (page.payAfter) {
    // A call without a length, paid for after the call (plans/85-call-now-pay-after.md): the price by the minute,
    // its sentences, and the words for the app's tick box. A card typed in the app is saved in the account, as one
    // typed on the website is (plans/151-call-now-starts-at-accept.md, part 5), unless every place is taken: the
    // words say which.
    const { cards: kept, notForNow } = await savedCardsForNow(person.id, now, language);
    const fresh = kept.filter((card) => !card.expired);
    const full = fresh.length >= MAX_SAVED_CARDS;
    // The cards the box offers: a prepaid card cannot pay for a call now, and is not in the list.
    const usable = fresh.filter((card) => !notForNow.includes(card.id));
    const per15 = formatMoney(offer.pricePer15Cents, offer.currency);
    const perMinute = formatMoney(perMinuteCents(offer.pricePer15Cents), offer.currency);
    return {
      kind: "now",
      heading: hostHeading(name, profile.socials[0]),
      title,
      minutes: page.minutes,
      payAfter: true,
      price: payAfterPrice(formatMoney(hourOf(offer.pricePer15Cents), offer.currency), perMinute, "customer", said),
      what: whatIsAskedFor(paid, 0, false, booking),
      pointsTitle: said.now.pointsTitle,
      seller: await sellerLine(profile.userId, name, booking),
      points: payAfterPoints({ hostName: name, per15, perMinute, hostToo: page.hostToo, where: "app" }, said),
      cardTerms: payAfterCardTickWords(per15, perMinute, full, said),
      cardTermsVersion: full ? PAY_AFTER_CARD_ONCE_VERSION : PAY_AFTER_CARD_VERSION,
      // The box on her screen (plans/151, part 5b): the card right there and one button, as the website's box. With
      // every place taken and no card that can pay for a call now there is nothing to choose and nothing may be
      // typed: the app then falls back to the screen with the tick box, and the card is for this call only.
      box:
        full && usable.length === 0
          ? null
          : {
              card: {
                title: cards.title,
                publishableKey: stripePublishableKey(),
                saved: usable.map((card) => ({ id: card.id, label: card.label, terms: payAfterCardTermsMore(per15, perMinute, { label: card.label }, said) })),
                full: full ? cards.full : null,
                change: cards.change,
                useNew: cards.useNew,
                savedLine: cards.savedLine,
                termsTitle: book.cardTermsTitle,
                termsNew: payAfterCardTermsMore(per15, perMinute, "new", said),
                // (The request's own words, piece 2i.)
                notSaved: words(language, "request").cardNotSaved,
              },
              nothing: said.terms.nothingNow,
              button: said.now.callNow,
              version: PAY_AFTER_CARD_VERSION,
            },
      idLine,
      confirmed,
      button: nowButton(said, paid),
      requestKey: newRequestKey(now),
      seen: { price: offer.pricePer15Cents, currency: offer.currency },
    };
  }
  return {
    kind: "now",
    heading: hostHeading(name, profile.socials[0]),
    title,
    minutes: page.minutes,
    // The length in words, as the screen shows it under "Length": "30 minutes". Always in minutes, as the screen
    // wrote it itself before ("90 minutes", never "1 hour 30 minutes").
    length: minutesSaid(words(language, "home"), page.minutes, language),
    price: priceSaid(booking, page.totalCents, page.minutes, offer.currency),
    // What is being asked for, in the words the app stores' rules turn on. A call now can be cancelled for free until it starts.
    what: whatIsAskedFor(paid, 0, false, booking),
    pointsTitle: said.now.pointsTitle,
    seller: await sellerLine(profile.userId, name, booking),
    points: nowPoints({ hostName: name, hostToo: page.hostToo, where: "app" }, said),
    // No card box: a call now with a length is a free call (one that costs something is the kind above).
    cardTerms: null,
    cardTermsVersion: null,
    idLine,
    confirmed,
    button: nowButton(said, paid),
    // Made here, as for a booked call: sent twice with it, a request counts once.
    requestKey: newRequestKey(now),
    seen: { price: offer.pricePer15Cents, currency: offer.currency },
  };
}
