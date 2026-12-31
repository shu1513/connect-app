/**
 * The booking rules that are plain logic: the choices a host has, the limits,
 * the deadlines, and which stage may follow which. No database, no Stripe.
 *
 * In the formulas below: S is the call's start, N the host's shortest notice,
 * r the moment the request was sent.
 */

const HOUR = 3_600_000;
const MINUTE = 60_000;

/** The shortest and the longest call a host can offer, in minutes, and how many lengths she can offer at most (plans/146-three-typed-call-lengths.md). */
export const MIN_LENGTH_MINUTES = 5;
export const MAX_LENGTH_MINUTES = 360;
export const LENGTHS_MOST = 3;
/** A call length a host can offer: a whole number of minutes from 5 to 360. She types it, so 16 is one too. */
export function isLength(minutes: unknown): minutes is number {
  return typeof minutes === "number" && Number.isInteger(minutes) && minutes >= MIN_LENGTH_MINUTES && minutes <= MAX_LENGTH_MINUTES;
}
/**
 * The steps of 5 minutes from 5 minutes to 6 hours. Until 18 December 2026 these were the only lengths, and a host
 * offered every one between her shortest and her longest. Kept for a phone app installed before then, which still
 * shows its two lists of them (src/lib/app-door/calendar.ts).
 */
export const OLD_LENGTH_CHOICES_MINUTES: readonly number[] = Array.from({ length: MAX_LENGTH_MINUTES / 5 }, (_, i) => (i + 1) * 5);
/**
 * How close to its start a time can still be asked for (plans/101-booking-on-short-notice.md, rule 1): a host chooses
 * her shortest notice from this list, in minutes (10 minutes, 1 hour, 4 hours, 1, 2 or 3 days). A new calendar starts
 * with the shortest, and nobody can ask for a time less than that ahead, whatever else holds.
 */
export const NOTICE_CHOICES_MINUTES = [10, 60, 240, 1440, 2880, 4320] as const;
export const SHORTEST_NOTICE_MINUTES = NOTICE_CHOICES_MINUTES[0];
/** What an app installed before plan 101 sends as her notice: hours, one of these. No number is in both lists. */
export const OLD_NOTICE_CHOICES_HOURS = [24, 48, 72] as const;
export const HORIZON_CHOICES_WEEKS = [2, 4, 8] as const;
/**
 * After every call, for everyone, this long is kept free (the founder's rule, plans/42). A call
 * taken as a customer takes that person's time until this long after its end, and the shortest
 * break a host can choose is the same. It is the least that always holds, not advice on how long
 * a break should be.
 */
export const AFTER_CALL_MINUTES = 2;
/** Until when a person is taken for a call they are in as the customer: its end and the time kept free after it. */
export function takenUntil(callEndsAt: Date): Date {
  return new Date(callEndsAt.getTime() + AFTER_CALL_MINUTES * MINUTE);
}
export const BREAK_CHOICES_MINUTES = [AFTER_CALL_MINUTES, 5, 10, 15, 30] as const;

/**
 * How the reason begins that is written on a request for a call now whose card was a prepaid one (the whole of it
 * is `PAY_AFTER_CARD_REFUSED`, ./bookings.ts; before plan 151 it went on otherwise). The reason is kept in the
 * database, in English; the box of a call now finds it again by this beginning and says its own short sentence
 * (`endedInBox`, ./now-words.ts). Written and read with this one constant (plans/171, part 4, piece 4a).
 */
export const PREPAID_REASON_START = "a prepaid card cannot be used for a call now";

/**
 * Why a waiting request ended as "passed over": the host took another request for that time, or
 * a call the host booked for herself (as a customer) took it. The customer is told the first as
 * it is, and of the second only that the host is no longer free.
 *
 * `proposed` (plans/69-home-page-in-order.md, decision 4): the host proposed another time to this
 * person, which ended their request for the old one. Not a decline: nothing counts against the
 * customer, and such a request is left out of the count of their requests of the last 24 hours.
 */
export const PASSED_OVER = {
  /** No longer written (plans/135-a-clashing-request-stays.md): it stands on requests that ended before 16 December 2026. */
  anotherRequest: "the host accepted another request",
  /** A request for a call right now that ended because she took another call. The reason itself travels to that customer's waiting screen, so it says no more than this. */
  taken: "the host is no longer available",
  ownCall: "the host is no longer free at that time",
  proposed: "the host proposed another time",
  /** A request with member time and the rest by card (plans/169, rule 7): at the host's yes the month could no longer give the member's part. */
  memberTime: "the member time for it was no longer there",
} as const;

/**
 * Written on a booked request that its host declined, or left without an answer, while a call of hers had taken
 * its time (plans/135-a-clashing-request-stays.md). Such a request no longer ends by itself: it stays on her list
 * without "Accept", for her to propose another time or to decline. Its customer reads only that she is no longer
 * available at that time; never that another request was accepted.
 */
export const TIME_TAKEN = "the host is no longer available at that time";

/** Written on a request its host left without an answer. */
export const NOT_ANSWERED = "not answered in time";

/**
 * Written on a request its host declined herself: her own "no" to that time. Named here, beside the other reasons a
 * request keeps, so that the emails can decide by the reason's name without reading the file of the steps (which
 * reads the emails' file): ./bookings.ts hands it on under the same name.
 */
export const DECLINED_BY_HOST = "declined by the host";

/**
 * Written on a request that was waiting when its host was paused for being away
 * (plans/155-away-pause-invitation-and-note.md, rule 5). A reason of its own, so that she can later invite
 * these people (rule 13): a request that ended because her page was suspended or her account closed has
 * another one. Its customer reads what he reads for those: she "is no longer available".
 */
export const HOST_AWAY = "the host was paused for being away";

/** How long a request that got a "no" stays in "My requests" on the home page (plans/141): a day, as long as the phone's notification about it lives. */
export const NO_SHOWN_MS = 24 * 60 * 60_000;

/**
 * A request that got a "no" not long ago, for the list "My requests" on the home page
 * (plans/141-requests-on-the-home-page.md): declined, not answered in time, its time was taken, or (a call asked for
 * right now) its host stopped being available. Only one that
 * had reached the host, and never a member's booking. Not one the host answered with another time (that proposal is
 * in Messages), nor one that ended for any other reason (a block, a card that was never saved, the customer's own
 * "Cancel request"): those leave the list without a word.
 */
export function gotANo(booking: { requestedAt: Date | null; callId: string | null; source: string; stage: string; endedReason: string | null; endedAt: Date | null }, now: Date): boolean {
  if (booking.requestedAt === null || booking.callId !== null || booking.source === "member") return false;
  if (booking.endedAt === null || booking.endedAt.getTime() <= now.getTime() - NO_SHOWN_MS) return false;
  if (booking.stage === "declined") return true;
  if (booking.stage === "passed_over") return booking.endedReason !== PASSED_OVER.proposed;
  // (`PASSED_OVER.taken`: a call asked for right now whose host stopped being available before answering.)
  return booking.stage === "ran_out" && (booking.endedReason === NOT_ANSWERED || booking.endedReason === TIME_TAKEN || booking.endedReason === PASSED_OVER.taken);
}

export const LIMITS = {
  /** Requests a customer may have waiting with one host, and in total. */
  waitingPerHost: 3,
  waitingTotal: 5,
  /** Free calls a customer may have coming up. */
  upcomingFree: 3,
  /** Waiting requests for one start time of a host, and for a host in total. */
  perStart: 20,
  perHost: 100,
  /** Requests a customer may send in 24 hours (including ones taken back): to one host, and in total. */
  sentPerHostPerDay: 3,
  sentPerDay: 10,
  noteMax: 300,
  /** How long a customer has to enter their card before an unfinished request is dropped. */
  cardStepMinutes: 30,
  /**
   * Paid requests a customer may have standing at the card step at one time, and may start in 24 hours
   * (sent or not). A request at the card step takes nobody's time and is not counted by the limits above,
   * and each one makes a saved-card step at Stripe: without these, they could be made without end.
   */
  cardStepsOpen: 5,
  cardStepsPerDay: 20,
} as const;

/**
 * The wording version a customer agrees to when asking for a paid call. Change it when the wording changes.
 * Since "2026-12-h" (plans/121-saved-cards.md) there is no tick box: the wording is the line under a new card
 * and what stands under "Card terms" right above the button (`cardSavedLine`, `cardTermsMore` in book-words.ts),
 * and pressing "Request to book" is the agreement. The version is recorded with the request. (The phone app
 * shows a tick box until its own part of that plan: `cardTermsWords`.) Other pages must not restate the
 * wording in a way that only holds for one version.
 */
export const CARD_CONSENT_VERSION = "2026-12-i";
/**
 * The wording version for a call now that is paid for after the call (plans/85-call-now-pay-after.md): its words
 * say that nothing is held beforehand, that the price is by the minute with no length chosen, and when the card
 * is charged. Change it when those words change.
 *
 * Since "2026-12-pay-after-c" (plans/151-call-now-starts-at-accept.md, part 5) there is no tick box on the
 * website: the words stand under "Card terms" right above the button (`payAfterCardTermsMore` in now-words.ts),
 * pressing "Call now" is the agreement, and the card joins the person's cards. (A phone app that still has a tick
 * box is sent `payAfterCardTickWords`.) Under "2026-12-pay-after-b" the card was a card of that one call.
 *
 * "2026-12-pay-after-d" (plans/152-one-payment-for-a-call-now.md, part 3) adds that the first part of the call is
 * 75 minutes for a card that has paid for earlier calls now: the bank is then first asked for 75 minutes' price.
 *
 * "2026-12-pay-after-e" and "2026-12-i" (24 December 2026) change one name and nothing about the card: the page of a
 * person's cards is called "My cards" where the words said "Your cards". A new name inside the words is a new
 * wording, as a new name for the app is. (The words for a card of one call only do not name that page, so
 * `PAY_AFTER_CARD_ONCE_VERSION` stays.)
 */
export const PAY_AFTER_CARD_VERSION = "2026-12-pay-after-e";
/**
 * The same words, for a card that is NOT saved: a phone app's tick box says "for this call only" when every place
 * in the person's cards is taken (`payAfterCardTickWords`). A wording of its own, and not one of
 * `CARD_STAYS_IN_ACCOUNT`, so the card is deleted after the call as those words say, also when a place has
 * become free meanwhile.
 */
export const PAY_AFTER_CARD_ONCE_VERSION = "2026-12-pay-after-d-once";
/** The wordings a call now that costs something may be sent under. */
export const PAY_AFTER_CARD_VERSIONS: readonly string[] = [PAY_AFTER_CARD_VERSION, PAY_AFTER_CARD_ONCE_VERSION];
/**
 * The wordings that say a known card's first part is 75 minutes (plans/152, part 3). A request sent under an
 * earlier wording was told "the first 15 minutes", and keeps them, whatever its card.
 */
export const KNOWN_CARD_SAID: readonly string[] = ["2026-12-pay-after-d", "2026-12-pay-after-d-once", "2026-12-pay-after-e"];
export const knownCardSaid = (version: string | null | undefined): boolean => version != null && KNOWN_CARD_SAID.includes(version);
/**
 * The wording versions that say the card is saved in the person's account for their next calls
 * (plans/121-saved-cards.md; a call now since plans/151, part 5). Only a card typed under such a wording joins
 * "My cards". A card typed under an earlier wording is a card of that one call, as its words said.
 */
export const CARD_STAYS_IN_ACCOUNT: readonly string[] = ["2026-12-h", "2026-12-i", "2026-12-pay-after-c", "2026-12-pay-after-d", PAY_AFTER_CARD_VERSION];
export const cardStaysInAccount = (version: string | null | undefined): boolean => version != null && CARD_STAYS_IN_ACCOUNT.includes(version);
/**
 * The wording versions that say the card is kept until the call is over, so it
 * can also pay for more time the customer asks for during the call. A booking
 * made under an earlier wording ("for this booking only", removed as soon as
 * the money is held) is still treated as its customer was told.
 */
export const CARD_KEPT_FOR_THE_CALL: readonly string[] = ["2026-11-b", "2026-11-c", "2026-11-d", "2026-12-e", "2026-12-f", "2026-12-g", "2026-12-h", "2026-12-i"];
export const cardKeptForTheCall = (version: string | null | undefined): boolean => version != null && CARD_KEPT_FOR_THE_CALL.includes(version);
/**
 * The wording versions that say what "End call now" costs a customer (plans/51-end-call-now.md): "If you end
 * the call yourself with End call now, you pay for your whole booked time." Only a booking made under such a
 * wording is ever charged that way. A booking made under an earlier wording was told that time the host is
 * not in the call is free, and is charged as it was told: by the host's time, whoever ends the call.
 * (A member's booking has no card step of its own; it carries the version of the words its page showed.)
 */
export const WHOLE_BOOKING_SAID: readonly string[] = ["2026-11-d", "2026-12-e", "2026-12-f", "2026-12-g", "2026-12-h", "2026-12-i"];
export const wholeBookingSaid = (version: string | null | undefined): boolean => version != null && WHOLE_BOOKING_SAID.includes(version);
/*
 * "2026-11-c" (20 November 2026, the legal agreements, docs/legal/payment-terms.md, section 12) adds one sentence
 * to the tick box and changes nothing about the card: where a 14-day right to cancel applies to the customer (the
 * United Kingdom and Europe), they ask for the call to take place as booked and understand that the right ends
 * once the call has taken place. It is said to everyone, so the app does not have to ask where a person lives.
 */
/*
 * "2026-11-d" (26 November 2026, plans/51-end-call-now.md) adds one point above the tick box, and changes nothing
 * about the card: a customer who ends the call himself with "End call now" pays for his whole booked time.
 */
/*
 * "2026-12-f" and "2026-12-pay-after-b" (10 December 2026, plans/109-the-apps-name-in-one-place.md) change one
 * word and nothing about the card: the box names the app as it is called now, "I allow Creator Blvd to …" where
 * it said "I allow Connect to …". A new name for the app is a new wording, so it gets a new version each time.
 *
 * "2026-12-g" (14 December 2026, plans/120-reserve-and-a-shorter-booking-step.md): it names two wordings, one for a request and one for a time the host
 * keeps (booked when the card is saved, so without "if my request is accepted"; `kept` in `cardTermsWords`). The founder found the sentence beside
 * the box too long to read. Two sentences stay beside it (the card is saved and charged up to the price after the
 * call; the 14-day sentence, in fewer words). Three moved under "Card terms" right below the box (`cardTermsMore` in
 * book-words.ts): that the price is held while the customer is not present, that more time asked for during the call
 * goes on the same card, and that the card is removed once the call is over. Nothing about the card itself changed,
 * and one of the points beside the box changed its place: one line is in view, the others are under "Full details".
 */
/** Under those wordings the card is removed this long after the call's end, when nothing more can be asked of it. */
export const CARD_REMOVED_AFTER_END_MS = 2 * 60_000;

/** Whether a paid request made at this moment may still have its card entered, or be sent on: the card step lasts this long and no longer. */
export function cardStepOpen(createdAt: Date, now: Date): boolean {
  return createdAt.getTime() > now.getTime() - LIMITS.cardStepMinutes * 60_000;
}

/**
 * How long a once-only key made for the phone app can still make a request. After that the app must read
 * the summary again, which brings a new key. (A key that was answered "no request was made" is remembered
 * for longer than this, so it can never come back to life: see `spendKey` in bookings.ts.)
 */
export const REQUEST_KEY_LIFE_MS = 12 * 3_600_000;

/**
 * A once-only key for a request from the phone app. It is an id like any other, and it carries the moment
 * it was made (its first twelve digits, the way a "version 7" id does), so the server can tell later how old
 * it is without keeping a list of the keys it handed out.
 */
export function newRequestKey(now: Date): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  const ms = now.getTime();
  for (let i = 0; i < 6; i++) bytes[i] = Math.floor(ms / 2 ** (8 * (5 - i))) % 256;
  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** When a key of that kind was made; null for anything else (the website's own keys carry no moment). */
export function requestKeyMadeAt(key: string): Date | null {
  if (!isUuid(key) || key[14] !== "7") return null;
  return new Date(parseInt(key.slice(0, 8) + key.slice(9, 13), 16));
}

/** Whether a key made for the phone app can still make a request at this moment: made by now (give or take a few minutes of clocks), and not too long ago. */
export function requestKeyLives(key: string, now: Date): boolean {
  const madeAt = requestKeyMadeAt(key);
  if (!madeAt) return false;
  const age = now.getTime() - madeAt.getTime();
  return age <= REQUEST_KEY_LIFE_MS && age >= -5 * 60_000;
}

/**
 * What is written once per booking is written once per time its call stands at (plans/131, part 2): the part a
 * once-only key gets after the call was moved. Nothing for a call that never moved, so every earlier key stays as it was.
 */
export const movedKeyPart = (moves: number): string => (moves > 0 ? `:m${moves}` : "");
/** The number of moves a once-only key was written at: 0 for a key without the part. */
export const movesInKey = (key: string): number => Number(key.match(/:m(\d+)$/)?.[1] ?? 0);

/** Whether a text is an id as the database makes them. Anything else names nothing, and is never asked of the database. */
export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

/**
 * When the money for a booked call must be held (plans/101-booking-on-short-notice.md, rule 3).
 *
 * The app tries the saved card 2 days before the call, or right at the host's yes if the call is sooner
 * (`MAX_HOLD_BEFORE_START_MS` in src/lib/payments/rules.ts; a test holds the two numbers together). From that try
 * the customer has 24 hours to get the money held, but no later than 1 hour before the start; when the call is so
 * close that this would leave less than 15 minutes, 15 minutes; and never past the start.
 *
 * So a yes 2 days or more ahead gives "24 hours before the start", the founder's rule of 19 November 2026 (a host
 * whose call is cancelled as unpaid has a day to fill that time), and a host never holds a time for an unpaid call
 * longer than that day. Until 8 December 2026 every paid call had this one cut-off, a request had to be sent 8
 * hours before it and answered 6 hours before it, so that no paid call could be asked for less than 32 hours ahead.
 */
export const PAY = { triedBeforeStartMs: 48 * HOUR, fixMs: 24 * HOUR, beforeStartMs: HOUR, leastMs: 15 * MINUTE } as const;

/**
 * The moment the money must be held by, for a call whose host says yes at `at`. Written down at the yes; it never moves afterwards.
 *
 * A whole second, cut off downwards: Stripe gives the moment a bank approved a card to the second only, and a hold
 * counts when that second lies before this moment (`tooLateToHold`, src/lib/payments/hold.ts). With a fraction of a
 * second left on it, a card approved in that fraction after the time was over would have counted.
 */
export function payByAtYes(input: { startsAt: Date; at: Date }): Date {
  const start = input.startsAt.getTime();
  const tried = Math.max(input.at.getTime(), start - PAY.triedBeforeStartMs);
  const usual = Math.min(tried + PAY.fixMs, start - PAY.beforeStartMs);
  return new Date(Math.floor(Math.min(start, Math.max(usual, tried + PAY.leastMs)) / 1000) * 1000);
}

/**
 * What the page where a customer asks can say about that moment, before anybody knows when the host will answer:
 *   - `day_before`: the time is more than 3 days ahead, so her yes (within 24 hours) comes 2 days or more before it,
 *     and the moment is known: 24 hours before the start.
 *   - `close`: the time is less than 75 minutes ahead, so only the 15 minutes can hold.
 *   - `a_day`: everything between: 24 hours from the try, no later than 1 hour before the start.
 */
export function payByAtAsking(input: { startsAt: Date; now: Date }): { kind: "day_before"; until: Date } | { kind: "a_day" } | { kind: "close" } {
  const ahead = input.startsAt.getTime() - input.now.getTime();
  if (ahead >= PAY.triedBeforeStartMs + 24 * HOUR) return { kind: "day_before", until: new Date(input.startsAt.getTime() - PAY.fixMs) };
  return ahead < PAY.beforeStartMs + PAY.leastMs ? { kind: "close" } : { kind: "a_day" };
}

/**
 * A customer whose card did not work is told at once, and reminded once: 12 hours before the
 * moment the money must be held by, but never sooner than 6 hours after the first email, and never once
 * that moment has passed. (A card that fails less than 6 hours before it gets no reminder.)
 */
export const CARD_REMINDER = { beforeCutoffMs: 12 * HOUR, afterFirstEmailMs: 6 * HOUR } as const;

export function cardReminderDue(input: { now: Date; payBy: Date; holdFailedAt: Date }): boolean {
  const now = input.now.getTime();
  return now < input.payBy.getTime() && now >= input.payBy.getTime() - CARD_REMINDER.beforeCutoffMs && now >= input.holdFailedAt.getTime() + CARD_REMINDER.afterFirstEmailMs;
}

/** The notice that holds for a host: her own choice, and never less than the shortest anyone can have. */
const noticeMs = (noticeMinutes: number) => Math.max(noticeMinutes, SHORTEST_NOTICE_MINUTES) * MINUTE;

/** The last moment a time can still be asked for: R = S − N. The same for a paid and a free call (plans/101, rule 1). */
export function latestRequestAt(input: { startsAt: Date; noticeMinutes: number }): Date {
  return new Date(input.startsAt.getTime() - noticeMs(input.noticeMinutes));
}

/** The earliest start that can be asked for right now. The same rule as latestRequestAt, turned around. */
export function earliestStartFor(input: { now: Date; noticeMinutes: number }): Date {
  return new Date(input.now.getTime() + noticeMs(input.noticeMinutes));
}

/**
 * A request can be answered until this long before the start: the moment the call's room opens
 * (`OPEN_EARLY_SECONDS` in src/lib/calls.ts; a test holds the two together). Not until the start itself: a yes
 * in the last second would charge a customer who has stopped expecting the call (plans/101, rule 2).
 */
export const ANSWER_BEFORE_START_MS = 5 * MINUTE;

/**
 * When the host must have answered: 24 hours after the request, and no later than 5 minutes before the
 * start. The same for a paid and a free call. It never moves once set.
 */
export function answerDeadline(input: { startsAt: Date; requestedAt: Date }): Date {
  return new Date(Math.min(input.requestedAt.getTime() + 24 * HOUR, input.startsAt.getTime() - ANSWER_BEFORE_START_MS));
}

/**
 * A time a host keeps for one person (plans/56-a-time-for-one-person.md): how many she can keep
 * open at once, for everyone together and for one person, and how far ahead.
 */
export const KEPT = { perHost: 10, perPerson: 2, daysAhead: 90 } as const;

/** How long before its start a kept time can still be kept, and booked: the shortest notice anyone can have (plans/101, rule 6). The host's own notice does not count: keeping the time was her own choice. */
export const KEPT_LEAD_MINUTES = SHORTEST_NOTICE_MINUTES;

/** Whether a kept time with this start can be kept, or booked, at this moment, as far as the clock goes. */
export function keptStartBookable(input: { startsAt: Date; now: Date }): boolean {
  return input.startsAt.getTime() - input.now.getTime() >= KEPT_LEAD_MINUTES * MINUTE;
}

/**
 * The last moment at which a kept time with this start can still be booked by the clock (up to and at this
 * moment). After it, the email that tells the person about the kept time is not worth sending.
 */
export function keptBookableUntil(input: { startsAt: Date }): Date {
  return new Date(input.startsAt.getTime() - KEPT_LEAD_MINUTES * MINUTE);
}

/**
 * A time a host proposes in place of a waiting request (plans/69-home-page-in-order.md, choice R) is a kept time that
 * expires: so many hours after she proposes it, or at the last moment it can still be booked by the clock, whichever
 * comes first. So it never blocks her slot for longer than that.
 */
export const PROPOSAL_HOURS = 24;
export function proposalExpiresAt(input: { startsAt: Date; now: Date }): Date {
  return new Date(Math.min(input.now.getTime() + PROPOSAL_HOURS * HOUR, keptBookableUntil(input).getTime()));
}

/** Whether a call from `start` to `end` (its break included) touches a stretch somebody is taken for. */
export function touches(taken: { start: Date; end: Date }, start: Date, end: Date): boolean {
  return taken.start < end && taken.end > start;
}

export type Stage = "card" | "paying" | "waiting" | "accepted" | "declined" | "passed_over" | "ran_out" | "taken_back" | "cancelled";

const NEXT: Record<Stage, Stage[]> = {
  card: ["waiting", "ran_out"],
  // A member's first booking of a month, while the month's money is being taken: it becomes a call, or ends.
  paying: ["accepted", "ran_out"],
  waiting: ["accepted", "declined", "passed_over", "ran_out", "taken_back"],
  accepted: ["cancelled"],
  declined: [],
  passed_over: [],
  ran_out: [],
  taken_back: [],
  cancelled: [],
};

export function canMoveBooking(from: Stage, to: Stage): boolean {
  return NEXT[from].includes(to);
}

/**
 * At most three of a list of lengths: the shortest, the longest, and the one closest to 30 minutes (the shorter
 * one when two are equally close). A list of three or fewer is left as it is. This is how a list stored before
 * 18 December 2026 is read, when a host offered every step between two ends: 15 minutes to 1 hour reads as
 * 15, 30 and 60 (plans/146-three-typed-call-lengths.md).
 */
export function threeLengths(lengths: readonly number[]): number[] {
  const sorted = [...new Set(lengths)].sort((a, b) => a - b);
  if (sorted.length <= LENGTHS_MOST) return sorted;
  return [...new Set([sorted[0], firstLength(sorted)!, sorted[sorted.length - 1]])].sort((a, b) => a - b);
}

/** The boxes of a form's call lengths as numbers (plans/146, plans/198): an empty box is no length; anything else is read as a number, and one that is not a length is refused where the lengths are saved. */
export const lengthsTyped = (boxes: readonly unknown[]): number[] =>
  boxes
    .map((box) => String(box).trim())
    .filter((box) => box !== "")
    .map(Number);

/** Reads the "15,30,60" list stored for a host: at most three lengths, shortest first. Unknown values are dropped. */
export function readLengths(stored: string): number[] {
  return threeLengths(stored.split(",").map(Number).filter(isLength));
}

/**
 * What an installed phone app's "shortest" and "longest" become (it knows no other way to say her lengths): the two
 * ends and the step of 5 minutes closest to 30 minutes between them, or null when they are not two lengths in order.
 */
export function lengthsFromEnds(shortest: number, longest: number): number[] | null {
  if (!isLength(shortest) || !isLength(longest) || shortest > longest) return null;
  return threeLengths([shortest, ...OLD_LENGTH_CHOICES_MINUTES.filter((n) => n > shortest && n < longest), longest]);
}

/**
 * The lengths a new calendar starts with: 15 minutes, 30 minutes and 1 hour (the founder, 18 December 2026; before,
 * every step of 5 minutes from 15 minutes to 1 hour). The shortest is the founder's of 5 December 2026: a call now
 * uses the same lengths, and a shortest call of 30 minutes kept customers from asking for one in the half hour before
 * a host's booked call (plans/84-available-now-slide.md, decision 10). The longest is the founder's of 16 December 2026.
 */
export const DEFAULT_LENGTHS: readonly number[] = [15, 30, 60];

/** The length shown first: the offered one closest to 30 minutes, the shorter one when two are equally close. */
export function firstLength(lengths: readonly number[]): number | null {
  let best: number | null = null;
  for (const n of [...lengths].sort((a, b) => a - b)) {
    if (best === null || Math.abs(n - 30) < Math.abs(best - 30)) best = n;
  }
  return best;
}

/** A length in words: "45 minutes", "1 hour", "1 hour 30 minutes", "2 hours". */
export function lengthWords(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const h = hours === 0 ? "" : hours === 1 ? "1 hour" : `${hours} hours`;
  const m = rest === 0 ? "" : rest === 1 ? "1 minute" : `${rest} minutes`;
  return [h, m].filter(Boolean).join(" ") || "0 minutes";
}

/** A notice in words: "10 minutes", "1 hour", "4 hours", "1 day", "2 days". */
export function noticeWords(minutes: number): string {
  if (minutes % 1440 !== 0) return lengthWords(minutes);
  return minutes === 1440 ? "1 day" : `${minutes / 1440} days`;
}

/**
 * What ending a call himself costs a customer, said where he books and where he pays (plans/51-end-call-now.md).
 * Part of the wording CARD_CONSENT_VERSION names: only a booking made under it is charged this way.
 */
/** (The second sentence: these words are read before the call, and a press before the booked start is charged as a cancellation at that moment would be.) */
const END_NOW_EARLY = "If you end it before its booked start, that is charged as cancelling it at that moment would be.";
export const END_NOW_RULE = `If you end the call yourself with "End call now", you pay for your whole booked time: the time the host was in the call, and the rest of your booking. ${END_NOW_EARLY}`;
export const MEMBER_END_NOW_RULE = `If you end the call yourself with "End call now", all the time you booked is used: the time the host was in the call, and the rest of your booking. ${END_NOW_EARLY}`;

/**
 * Who may be asked for a time, and who can make a call (plans/176-two-steps-to-start.md, part 2).
 *
 * `mayBeAsked`: people can ask a host for a time out of her open hours before Stripe has approved her payout
 * account. `canMakeCalls`: everything that makes a call (her "Accept", a time she keeps or proposes, a call right
 * now, a call with member time) still needs the approved account, because a call with nobody able to pay her must
 * never start. `paid`: she charges. `paymentsOn`: payments are switched on in this environment at all.
 */
export const mayBeAsked = (host: { paid: boolean; paymentsOn: boolean }): boolean => !host.paid || host.paymentsOn;
export const canMakeCalls = (host: { paid: boolean; paymentsOn: boolean; payoutsReady: boolean }): boolean => !host.paid || (host.paymentsOn && host.payoutsReady);

/**
 * Whether a request is an ordinary one: for a time out of her open hours, at her price, by card. The only kind that
 * may reach a host whom Stripe has not approved yet. A call asked for right now, a time she keeps for one person (a
 * time out of a proposal is one too) and a call with member time are not.
 */
export const isOrdinaryRequest = (request: { source: string; keptTimeId?: string | null; partMonthId?: string | null }): boolean => request.source === "customer" && !request.keptTimeId && !request.partMonthId;
