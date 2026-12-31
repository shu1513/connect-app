import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Every email about a membership, written for made-up people on a stood-in database: each branch of
 * src/lib/membership/emails.ts, the reminder before a month ends (src/lib/notifications/membership-reminders.ts)
 * and the note of "Cancel within 14 days" (./fourteen-days.ts).
 *
 * ./emails-english.fixture.json holds what each of them wrote in English BEFORE its sentences were moved into the
 * areas "membership-email" and "membership-email-terms" (plans/171-the-app-in-your-language/05-emails-and-notices.md,
 * piece 5d): it was written by the code as it stood then, and is never written again. An English receiver's email
 * must be that, to the letter: the subject, every line, the blank lines between, the address under it, its key in
 * the outbox, and the notification that goes to the member's phone beside it.
 *
 * Then the same cases once more for a receiver who reads German while the other person reads English. The German
 * sentences are made up by rule (`madeUp`): each English sentence between two marks, with its first blank moved to
 * the end. So an email in which every word stands between marks holds no sentence that is still written in the
 * code, and whatever is put in (a name, an amount, a moment, a link) is found where the made-up translator placed
 * it. (./email-words.test.ts has hand-made German sentences, to the letter.)
 *
 * What is checked for real, on a database, is in the check scripts (scripts/membership-check.ts and the others).
 */
type Row = Record<string, unknown>;

/** What the stood-in database holds. A read gives the rows of the table it asks. */
const world = { users: [] as Row[], profile: null as Row | null, due: [] as Row[], offerOn: true, membershipsOn: true, open: [] as string[], /** What the member agreed to last, and the money of the host's membership of today (plans/182): none said, as before there were moneys. */ agreed: [] as Row[], offerIn: null as string | null };
const emails: Row[] = [];
const notices: Row[] = [];

// The emails count as translated into every language here (src/lib/written-in.ts): the made-up words below stand in for a round of translating.
vi.mock("@/lib/written-in", () => ({ writtenIn: () => true }));
vi.mock("@/db", async () => {
  const schema = (await vi.importActual("@/db/schema")) as typeof import("@/db/schema");
  const rowsOf = (table: unknown): unknown[] => {
    if (table === schema.user) return world.users;
    if (table === schema.hostProfiles) return world.profile ? [world.profile] : [];
    if (table === schema.membershipMonths) return world.due;
    if (table === schema.membershipOffers) return [{ on: world.offerOn, ...(world.offerIn ? { currency: world.offerIn } : {}) }];
    if (table === schema.membershipAgreements) return world.agreed;
    return [];
  };
  /** Anything asked of the made-up database: every step gives the same thing back, and waiting for it gives `result()`. */
  const chain = (result: (table: unknown) => unknown): unknown => {
    let table: unknown;
    const self: unknown = new Proxy(function () {}, {
      get(_target, name) {
        if (name === "then") {
          const value = result(table);
          return (resolve: (value: unknown) => void) => resolve(value);
        }
        if (name === "from")
          return (asked: unknown) => {
            table = asked;
            return self;
          };
        return () => self;
      },
    });
    return self;
  };
  const writer = {
    select: () => chain(rowsOf),
    insert: (table: unknown) => ({
      values: (values: Row) => {
        if (table === schema.emailOutbox) emails.push(values);
        return chain(() => [{ id: "made" }]);
      },
    }),
  };
  return { db: { ...writer, transaction: (step: (tx: typeof writer) => unknown) => step(writer) }, schema };
});
vi.mock("@/lib/safety/switches", async (original) => ({ ...(await original<object>()), membershipsOnFor: async () => world.membershipsOn, switches: async () => ({ openLanguages: world.open }) }));
// The sentences of an area for a German reader: made up by rule, for every area. English is the real reader's.
vi.mock("@/lib/words", async (original) => ({ ...(await original<object>()), wordsIn: (language: string, _area: string, english: unknown) => (language === "de" ? germanOf(english) : english) }));
vi.mock("@/lib/notifications/phone-notices", async (original) => ({
  ...(await original<object>()),
  membershipsFullyOnForApps: async () => true,
  queueNotice: async (_tx: unknown, notice: Row) => {
    notices.push(notice);
  },
}));

import { db } from "@/db";
import type { Membership, MembershipMonth } from "@/db/schema";
import { sentencesOf, translated } from "@/lib/home/translated";
import { words } from "@/words/areas";
import * as E from "./emails";
import { fourteenDayNote } from "./fourteen-days";
import { MEMBERSHIP_REASONS, HOST_CANCELLED_REASON } from "./reason-words";
import { writeMembershipReminders } from "@/lib/notifications/membership-reminders";

const tx = db as unknown as Parameters<typeof E.queueReceiptEmail>[0];

/**
 * A made-up German sentence for an English one: between two marks, and with its first blank moved to the end
 * ("Your membership with {host} is paused" becomes "⟦Your membership with  is paused ← {host}⟧"). A sentence with
 * no blank gets its first space changed, so that it is not the English sentence any more. A plural keeps its forms.
 */
function madeUp(english: string): string {
  if (/,\s*plural\s*,/.test(english)) return `⟦${english}⟧`;
  const blank = /\{[A-Za-z]+\}/.exec(english);
  if (blank) return `⟦${english.replace(blank[0], "").trim()} ← ${blank[0]}⟧`;
  return `⟦${english.includes(" ") ? english.replace(" ", "_") : `${english}!`}⟧`;
}
const made = new Map<unknown, unknown>();
/** An area's English object in made-up German, the same object each time it is asked. */
function germanOf<T>(english: T): T {
  if (!made.has(english)) made.set(english, translated(english, Object.fromEntries(sentencesOf(english).map(({ name, english: sentence }) => [name, [sentence, madeUp(sentence)] as const]))));
  return made.get(english) as T;
}
/** What is left of a text when every made-up German sentence is taken out of it (those inside one another too), and every line that is only the address of a page. */
function outsideTheMarks(text: string): string {
  let left = text;
  for (let before = ""; before !== left; ) {
    before = left;
    left = left.replace(/⟦[^⟦⟧]*⟧/g, "");
  }
  return left.replace(/^https:\/\/\S+$/gm, "").replace(/^- /gm, "").trim();
}
const amountsIn = (text: string): string[] => (text.match(/\$[\d,]+\.\d\d/g) ?? []).sort();
const ENGLISH_DAY = /\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|December|January|November)\b/;

const SAM = { id: "c1", name: "Sam Park", email: "Sam@Example.test", timeZone: "America/Los_Angeles", language: null as string | null, closedAt: null };
const MAYA = { id: "h1", name: "Maya L.", email: "maya@example.test", timeZone: "Europe/Berlin", language: null as string | null, closedAt: null };
const PROFILE = { displayName: "Maya Lopez", handle: "maya", callsPausedAt: null };

const AT = new Date("2026-12-09T18:00:00Z");
const ENDS = new Date("2026-12-12T15:30:00Z");
const LATER = new Date("2027-01-05T02:15:00Z");

const membership = (more: Row = {}) => ({ id: "m1", hostId: "h1", customerId: "c1", period: 3, status: "active", currentMonthId: "mo1", memberStoppedAt: null, hostStoppedAt: null, offerStoppedAt: null, pausedReason: null, offerId: null, offeredMinutes: null, ownPricePer15Cents: null, ownMinutes: null, ...more }) as unknown as Membership;
const month = (more: Row = {}) => ({ id: "mo1", membershipId: "m1", status: "running", endsAt: ENDS, totalCents: 6000, freeCents: 4500, pricePer15Cents: 1500, includedMinutes: 60, hostCallsPausedAt: null, hostCausedCents: 0, sellerCountry: null, ...more }) as unknown as MembershipMonth;

/** One case: what is written, by its name. */
type Case = [name: string, write: () => Promise<unknown> | unknown];

const BY = ["member", "host"] as const;
const LEFT = ["member", "host", "declined", "offer_off", null] as const;
const PAUSED = ["account", "host_calls", "payment", "cancel_now", "member", "host", "offer_off", "switch", "no_room", "offer", "hold_lost", "card_step", "something_new"];
const ENDED = [...Object.values(MEMBERSHIP_REASONS.ended), "the founder ended it by hand, as the two of them asked"];
/** A reason the founder typed: no sentence of any area, so it is written as it was typed, to whoever reads it. */
const TYPED = "Paid back by hand after a talk with the member.";
/** A few words a host sent with her own "End membership" (plans/196): hers, put into the member's email as she wrote them. */
const HOST_MESSAGE = "Sam, thank you for these months. I am taking a break from memberships.";
const PAID_BACK = [HOST_CANCELLED_REASON, ...Object.values(MEMBERSHIP_REASONS.payBack).filter((reason) => !reason.includes("{")), TYPED];
const NOTE = "You cancelled your new membership within 14 days of joining.\nNothing was charged for it: the amount that was only held on your card is let go. Your bank may still show it for a few days.";

/** The reminder before a month ends, for one made-up membership and month. */
const reminder = (given: { membership?: Row; month?: Row; offerOn?: boolean; on?: boolean; noProfile?: boolean } = {}) => async () => {
  world.due = [{ membership: membership(given.membership), month: month(given.month) }];
  world.offerOn = given.offerOn ?? true;
  world.membershipsOn = given.on ?? true;
  if (given.noProfile) world.profile = null;
  // The member is read alone here, by their id.
  world.users = [SAM];
  return writeMembershipReminders(new Date("2026-12-10T12:00:00Z"));
};

const STAYS = [
  { when: "Monday, November 9 at 3:00 PM PST", amount: "$40.00", why: "used" as const },
  { when: "Tuesday, November 10 at 3:00 PM PST", amount: "$20.00", why: "late" as const },
];

const CASES: Case[] = [
  ["receipt", () => E.queueReceiptEmail(tx, membership(), month(), LATER)],
  ["receipt: a month with no end writes nothing", () => E.queueReceiptEmail(tx, membership(), month({ endsAt: null }), LATER)],
  ...(["lost", 1] as const).flatMap((failedTry) =>
    [true, false, undefined].flatMap((triedAgain) =>
      [{}, { noCard: true }, { needsAction: true }, { noCard: true, needsAction: true }].map((more): Case => [`payment failed: try ${failedTry}, tried again ${triedAgain}, ${JSON.stringify(more)}`, () => E.queuePaymentFailedEmail(tx, membership(), month(), { failedTry, needsAction: false, giveUpAt: LATER, triedAgain, ...more })]),
    ),
  ),
  ...PAUSED.map((reason): Case => [`paused: ${reason}`, () => E.queuePausedEmail(tx, membership(), reason)]),
  ["can resume", () => E.queueCanResumeEmail(tx, membership(), AT)],
  ["host takes calls again", () => E.queueHostTakesCallsAgainEmail(tx, membership(), AT)],
  ...ENDED.map((reason): Case => [`ended: ${reason}`, () => E.queueEndedEmail(tx, membership(), reason)]),
  ["ended within 14 days, with the note", () => E.queueEndedEmail(tx, membership(), MEMBERSHIP_REASONS.ended.within14Days, NOTE)],
  // Her own "End membership" with a few words for the member (plans/196): only his copy holds them.
  ["ended by the host, with her message", () => E.queueEndedEmail(tx, membership(), MEMBERSHIP_REASONS.ended.byHost, undefined, HOST_MESSAGE)],
  ...(["card", "by_hand"] as const).flatMap((how) => PAID_BACK.map((reason): Case => [`paid back (${how}): ${reason}`, () => E.queuePayBackEmail(tx, membership(), { id: "r1", amountCents: 1500, reason }, how)])),
  ["paid back, the way not named", () => E.queuePayBackEmail(tx, membership(), { id: "r1", amountCents: 1500, reason: MEMBERSHIP_REASONS.payBack.membershipEnded })],
  ["invited", () => E.queueInvitedEmail(tx, membership(), { inviteId: "inv1", pricePer15Cents: 1500, minutes: 90, expiresAt: LATER })],
  ["invitation taken back", () => E.queueInvitationOverEmail(tx, membership(), "inv1", "taken_back")],
  ["invitation ran out", () => E.queueInvitationOverEmail(tx, membership(), "inv1", "ran_out")],
  ...[true, false].flatMap((resumed) => [null, "DE"].map((sellerCountry): Case => [`joined: resumed ${resumed}, in the host's own name ${sellerCountry}`, () => E.queueJoinedEmail(tx, membership(), month({ sellerCountry, includedMinutes: 150, totalCents: 15000 }), resumed)])),
  ...BY.map((by): Case => [`renewal stopped by the ${by}`, () => E.queueRenewalStoppedEmail(tx, membership(), by, ENDS, AT)]),
  ...BY.flatMap((by) => LEFT.map((left): Case => [`renewal back by the ${by}, left: ${left}`, () => E.queueRenewalBackEmail(tx, membership(), by, AT, left)])),
  ["lower price, with an offer of less time open", () => E.queueLowerPriceEmail(tx, membership({ offerId: "of_1", offeredMinutes: 30 }), { fromPricePer15Cents: 1500, toPricePer15Cents: 1200, minutes: 60, offerVersion: 4, openMonthCents: null })],
  ["lower price, with a month whose payment is open", () => E.queueLowerPriceEmail(tx, membership(), { fromPricePer15Cents: 1500, toPricePer15Cents: 1200, minutes: 90, offerVersion: 4, openMonthCents: 9000 })],
  ["lower price", () => E.queueLowerPriceEmail(tx, membership(), { fromPricePer15Cents: 1500, toPricePer15Cents: 1200, minutes: 120, offerVersion: 4, openMonthCents: null })],
  ["less time offered", () => E.queueLessTimeOfferEmail(tx, membership(), { offerId: "of_1", offeredMinutes: 30, minutesNow: 90, pricePer15Cents: 1500, answerBy: ENDS })],
  ...(["accepted", "declined", "taken_back_kept", "taken_back_paused"] as const).map((outcome): Case => [`less time: ${outcome}`, () => E.queueLessTimeOutcomeEmail(tx, membership(), { offerId: "of_1", outcome, offeredMinutes: 30 })]),
  ["more time offered", () => E.queueMoreTimeOfferEmail(tx, membership(), { offerId: "of_2", offeredMinutes: 150, minutesNow: 60, pricePer15Cents: 1500, answerBy: ENDS })],
  ["more time accepted", () => E.queueMoreTimeAcceptedEmail(tx, membership(), { offerId: "of_2", minutes: 150, monthlyCents: 15000, from: ENDS })],
  ...(["declined", "taken_back"] as const).map((outcome): Case => [`more time: ${outcome}`, () => E.queueMoreTimeOutcomeEmail(tx, membership(), { offerId: "of_2", outcome, offeredMinutes: 150 })]),
  ["the host switched her membership off", () => E.queueOfferOffEmail(tx, membership(), ENDS, AT)],

  ["reminder: a renewal", reminder()],
  ["reminder: a renewal at the member's own price and time", reminder({ membership: { ownPricePer15Cents: 1000, ownMinutes: 90 } })],
  ["reminder: a renewal, a month that is only held", reminder({ month: { status: "held" } })],
  ["reminder: a renewal, with time that came back because the host cancelled", reminder({ month: { hostCausedCents: 1500 } })],
  ["reminder: a renewal, in a month the host was paused in", reminder({ month: { hostCallsPausedAt: AT, hostCausedCents: 1500 } })],
  ["reminder: a renewal, with one hour and thirty minutes left", reminder({ month: { freeCents: 9000 } })],
  ["reminder: a renewal, with nothing left", reminder({ month: { freeCents: 0 } })],
  ["reminder: a renewal, for a host with no page", reminder({ noProfile: true })],
  ["reminder: an offer of less time", reminder({ membership: { offerId: "of_1", offeredMinutes: 30 } })],
  ["reminder: an offer of less time, for a host with no page", reminder({ membership: { offerId: "of_1", offeredMinutes: 30 }, month: { hostCausedCents: 1500 }, noProfile: true })],
  ["reminder: a pause, the member cancelled", reminder({ membership: { memberStoppedAt: AT } })],
  ["reminder: a pause, no thanks to the offer", reminder({ membership: { hostStoppedAt: AT, pausedReason: "offer" } })],
  ["reminder: a pause, the host paused it", reminder({ membership: { hostStoppedAt: AT } })],
  ["reminder: a pause, the host switched it off", reminder({ membership: { offerStoppedAt: AT } })],
  ["reminder: a pause, the host is not offering", reminder({ offerOn: false })],
  ["reminder: a pause, memberships are not renewed", reminder({ on: false })],

  ...[null, "2026-11-10"].flatMap((requestDay) =>
    [
      { monthTaken: false, stays: [], unsettled: 0 },
      { monthTaken: true, stays: [], unsettled: 0 },
      { monthTaken: true, stays: STAYS, unsettled: 0 },
      { monthTaken: true, stays: [], unsettled: 1 },
      { monthTaken: true, stays: STAYS, unsettled: 2 },
      { monthTaken: true, stays: STAYS.slice(0, 1), unsettled: 12 },
    ].map((more): Case => [`the note of "Cancel within 14 days": asked on ${requestDay}, ${JSON.stringify({ ...more, stays: more.stays.length })}`, () => fourteenDayNote({ requestDay, ...more })]),
  ),
];

/** What one case wrote: the emails as the outbox keeps them, the notifications beside them, and what the function gave back where that is words. */
async function written(write: Case[1]) {
  emails.length = 0;
  notices.length = 0;
  world.users = [MAYA, SAM];
  world.profile = PROFILE;
  world.due = [];
  world.offerOn = true;
  world.membershipsOn = true;
  const gave = await write();
  return {
    emails: emails.map((email) => ({ to: email.to, key: email.dedupeKey, subject: email.subject, body: email.body, expiresAt: email.expiresAt instanceof Date ? email.expiresAt.toISOString() : null, facts: email.facts ?? null })),
    notices: notices.map((notice) => ({ ...notice, expiresAt: notice.expiresAt instanceof Date ? notice.expiresAt.toISOString() : null })),
    ...(typeof gave === "string" ? { text: gave } : {}),
  };
}

const FIXTURE = path.join(process.cwd(), "src", "lib", "membership", "emails-english.fixture.json");

beforeEach(() => {
  process.env.BETTER_AUTH_URL = "https://app.example.test";
  world.open = [];
  world.agreed = [];
  world.offerIn = null;
  SAM.language = null;
  MAYA.language = null;
});

describe("every email about a membership, for English receivers: to the letter what it was before its sentences moved", () => {
  it("each case writes what the fixture holds", async () => {
    const now: Record<string, unknown> = {};
    for (const [name, write] of CASES) {
      expect(now, name).not.toHaveProperty(name);
      now[name] = await written(write);
    }
    // Written once, by the code as it stood before the move; never again.
    if (process.env.MEMBERSHIP_EMAILS_FIXTURE === "write") writeFileSync(FIXTURE, `${JSON.stringify(now, null, 1)}\n`);
    const before = JSON.parse(readFileSync(FIXTURE, "utf8")) as Record<string, unknown>;
    expect(Object.keys(now)).toEqual(Object.keys(before));
    for (const name of Object.keys(before)) expect(now[name], name).toEqual(before[name]);
  });

  it("someone whose language the founder has not opened, or whose language is unknown, gets English too", async () => {
    const before = JSON.parse(readFileSync(FIXTURE, "utf8")) as Record<string, unknown>;
    // German is kept on both accounts, and closed.
    SAM.language = "de";
    MAYA.language = "de";
    for (const [name, write] of CASES) expect(await written(write), name).toEqual(before[name]);
    // Something that is no language of the app, with German open.
    world.open = ["de"];
    SAM.language = "tlh";
    MAYA.language = "";
    for (const [name, write] of CASES) expect(await written(write), name).toEqual(before[name]);
  });
});

type Kept = { emails: Array<{ to: string; key: string; subject: string; body: string; expiresAt: string | null; facts: string | null }>; notices: Row[]; text?: string };

describe("every email about a membership is written in the language of the person who receives it", () => {
  const before = () => JSON.parse(readFileSync(FIXTURE, "utf8")) as Record<string, Kept>;
  /** The cases that write an email (the note of "Cancel within 14 days" is a text of its own: ./fourteen-days.test.ts). */
  const EMAILS = CASES.filter(([name]) => !name.startsWith("the note of"));

  /** One person reads German, the other English: the German reader's emails are German whole, the other's are to the letter the English ones. */
  async function oneReadsGerman(german: typeof SAM | typeof MAYA) {
    const english = before();
    world.open = ["de"];
    german.language = "de";
    const address = german.email.toLowerCase();
    let germanEmails = 0;
    for (const [name, write] of EMAILS) {
      const now = (await written(write)) as Kept;
      const was = english[name];
      // The same emails to the same people under the same keys, with the same facts beside them; the same notifications.
      expect(now.emails.map(({ to, key, expiresAt, facts }) => ({ to, key, expiresAt, facts })), name).toEqual(was.emails.map(({ to, key, expiresAt, facts }) => ({ to, key, expiresAt, facts })));
      expect(now.notices, name).toEqual(was.notices);
      now.emails.forEach((email, place) => {
        const inEnglish = was.emails[place];
        if (email.to !== address) {
          // Whoever pressed, and whatever the other person reads: this one reads English, to the letter.
          expect(email, `${name}, to the English reader`).toEqual(inEnglish);
          return;
        }
        germanEmails++;
        const what = `${name}, to the German reader`;
        expect(email.subject, what).toMatch(/^⟦.*⟧$/);
        expect(outsideTheMarks(email.subject), what).toBe("");
        // Every word of it is a sentence of an area: nothing is left written in the code. (The note of "Cancel
        // within 14 days" is handed in finished, in the member's language, by ./fourteen-days.ts; a reason the
        // founder typed is nobody's sentence; nor are the few words a host sent with her own "End membership", which
        // stand in quotation marks and are signed with her name.)
        expect(outsideTheMarks(email.body.replace(NOTE, "").replace(TYPED, "").replace(`\u201c${HOST_MESSAGE}\u201d \u2013 Maya Lopez`, "")), what).toBe("");
        // What is put in is all there: every amount, every link, both names where the English email has them.
        expect(amountsIn(`${email.subject} ${email.body}`), what).toEqual(amountsIn(`${inEnglish.subject} ${inEnglish.body}`));
        expect((email.body.match(/https:\/\/\S+/g) ?? []).map((link) => link.replace(/⟧.*$/, "")).sort(), what).toEqual((inEnglish.body.match(/https:\/\/\S+/g) ?? []).sort());
        for (const person of ["Maya Lopez", "Sam Park", "Maya L."]) expect(email.body.split(person).length, `${what}: ${person}`).toBe(inEnglish.body.split(person).length);
        // A moment is written as German writes it, in the receiver's own time zone; a length of time too.
        expect(`${email.subject} ${email.body}`, what).not.toMatch(ENGLISH_DAY);
        if (ENGLISH_DAY.test(inEnglish.body)) expect(email.body, what).toMatch(/\d{1,2}\. (Dezember|Januar) um \d{2}:\d{2} (GMT-8|MEZ)/);
        // (But for "24 hours" and "per 15 minutes", which are words of their sentences, every length stands between its own marks.)
        expect(`${email.subject} ${email.body}`, what).not.toMatch(/(?<!⟦)\b(?!24 hours\b|15 minutes\b)\d+ (hours?|minutes)\b/);
      });
    }
    return germanEmails;
  }

  it("a German member and an English host: every email to the member is German whole, every email to the host is the English one", async () => {
    // Of the 164 emails the cases write, 116 are for the member.
    expect(await oneReadsGerman(SAM)).toBe(116);
  });

  it("a German host and an English member: every email to the host is German whole, every email to the member is the English one", async () => {
    // And 48 for the host.
    expect(await oneReadsGerman(MAYA)).toBe(48);
  });

  it("a moment is written in the receiver's own time zone and language: the member's in Los Angeles, the host's in Berlin", async () => {
    world.open = ["de"];
    SAM.language = "de";
    MAYA.language = "de";
    const stopped = (await written(() => E.queueRenewalStoppedEmail(tx, membership(), "member", ENDS, AT))) as Kept;
    expect(stopped.emails[0].body).toContain("Samstag, 12. Dezember um 07:30 GMT-8");
    expect(stopped.emails[1].body).toContain("Samstag, 12. Dezember um 16:30 MEZ");
  });

  it("the areas are read in the receiver's language: the made-up German of this file is what the server's reader hands out for German", () => {
    expect(words("de", "membership-email").pausedSubject).toBe("⟦Your membership with  is paused ← {host}⟧");
    expect(words("en", "membership-email").pausedSubject).toBe("Your membership with {host} is paused");
  });
});

describe("the emails of a membership in another money (plans/182-a-hosts-own-currency.md, part 7)", () => {
  const NO_PLAIN_DOLLAR = /(?<!A)\$\d/;
  const AUD = { currency: "aud" };
  /** Each email that names an amount, written for a month (or an offer) in Australian dollars, and the same one with no money said. */
  const BOTH: Array<[name: string, aud: Case[1], usd: Case[1]]> = [
    ["receipt", () => E.queueReceiptEmail(tx, membership(), month(AUD), LATER), () => E.queueReceiptEmail(tx, membership(), month(), LATER)],
    ["payment failed", () => E.queuePaymentFailedEmail(tx, membership(), month(AUD), { failedTry: 1, needsAction: false, giveUpAt: LATER }), () => E.queuePaymentFailedEmail(tx, membership(), month(), { failedTry: 1, needsAction: false, giveUpAt: LATER })],
    ["joined", () => E.queueJoinedEmail(tx, membership(), month({ ...AUD, includedMinutes: 150, totalCents: 15000 }), false), () => E.queueJoinedEmail(tx, membership(), month({ includedMinutes: 150, totalCents: 15000 }), false)],
    ["paid back", () => E.queuePayBackEmail(tx, membership(), { id: "r1", amountCents: 1500, reason: HOST_CANCELLED_REASON }, "card", "aud"), () => E.queuePayBackEmail(tx, membership(), { id: "r1", amountCents: 1500, reason: HOST_CANCELLED_REASON }, "card")],
    ["invited", () => E.queueInvitedEmail(tx, membership(), { inviteId: "inv1", pricePer15Cents: 1500, ...AUD, minutes: 90, expiresAt: LATER }), () => E.queueInvitedEmail(tx, membership(), { inviteId: "inv1", pricePer15Cents: 1500, minutes: 90, expiresAt: LATER })],
    ["lower price", () => E.queueLowerPriceEmail(tx, membership(), { fromPricePer15Cents: 1500, toPricePer15Cents: 1200, ...AUD, minutes: 90, offerVersion: 4, openMonthCents: 9000 }), () => E.queueLowerPriceEmail(tx, membership(), { fromPricePer15Cents: 1500, toPricePer15Cents: 1200, minutes: 90, offerVersion: 4, openMonthCents: 9000 })],
    ["less time offered", () => E.queueLessTimeOfferEmail(tx, membership(), { offerId: "of_1", offeredMinutes: 30, minutesNow: 90, pricePer15Cents: 1500, ...AUD, answerBy: ENDS }), () => E.queueLessTimeOfferEmail(tx, membership(), { offerId: "of_1", offeredMinutes: 30, minutesNow: 90, pricePer15Cents: 1500, answerBy: ENDS })],
    ["more time offered", () => E.queueMoreTimeOfferEmail(tx, membership(), { offerId: "of_2", offeredMinutes: 150, minutesNow: 60, pricePer15Cents: 1500, ...AUD, answerBy: ENDS }), () => E.queueMoreTimeOfferEmail(tx, membership(), { offerId: "of_2", offeredMinutes: 150, minutesNow: 60, pricePer15Cents: 1500, answerBy: ENDS })],
    ["more time accepted", () => E.queueMoreTimeAcceptedEmail(tx, membership(), { offerId: "of_2", minutes: 150, monthlyCents: 15000, ...AUD, from: ENDS }), () => E.queueMoreTimeAcceptedEmail(tx, membership(), { offerId: "of_2", minutes: 150, monthlyCents: 15000, from: ENDS })],
    ["reminder: a renewal", reminder({ month: AUD }), reminder()],
    ["reminder: a renewal at the member's own price and time", reminder({ membership: { ownPricePer15Cents: 1000, ownMinutes: 90 }, month: AUD }), reminder({ membership: { ownPricePer15Cents: 1000, ownMinutes: 90 } })],
    ["reminder: an offer of less time", reminder({ membership: { offerId: "of_1", offeredMinutes: 30 }, month: AUD }), reminder({ membership: { offerId: "of_1", offeredMinutes: 30 } })],
  ];
  type Sent = { emails: Array<{ subject: unknown; body: unknown; facts: unknown }>; notices: Array<Record<string, unknown>> };

  it("each is written in that money when it is queued, and one with no money said reads as US dollars, word for word", async () => {
    for (const [name, inAud, inUsd] of BOTH) {
      const aud = (await written(inAud)) as Sent;
      const usd = (await written(inUsd)) as Sent;
      expect(aud.emails.length, name).toBeGreaterThan(0);
      expect(aud.emails.length, name).toBe(usd.emails.length);
      // At least one email of the case names an amount.
      expect(aud.emails.some((email) => `${email.subject}\n${email.body}`.includes("A$")), name).toBe(true);
      aud.emails.forEach((email, at) => {
        const text = `${email.subject}\n${email.body}`;
        const before = `${usd.emails[at].subject}\n${usd.emails[at].body}`;
        expect(text, name).not.toMatch(NO_PLAIN_DOLLAR);
        expect(before, name).not.toContain("A$");
        // Only the amounts differ.
        expect(text.replaceAll("A$", "$"), name).toBe(before);
        // What the reminder keeps beside the email to compare later is numbers only: the same in both.
        expect(email.facts, name).toEqual(usd.emails[at].facts);
      });
      // The notification on the member's phone beside it says nothing in another money than its email.
      expect(JSON.stringify(aud.notices), name).not.toMatch(NO_PLAIN_DOLLAR);
      expect(JSON.stringify(aud.notices).replaceAll("A$", "$"), name).toBe(JSON.stringify(usd.notices));
    }
  });
});

describe("\"you can resume\", to a member whose price is in another money than the host's membership of today (plans/182-a-hosts-own-currency.md, part 14)", () => {
  type Sent = { emails: Array<{ subject: string; body: string; key: string }>; notices: Array<Record<string, unknown>> };
  const HOW = "Your membership is still paused, and no new month starts until you resume it yourself. When you resume, a new month starts, with the time you had, at the price you had (or at Maya Lopez's member price of that day, if that is lower). If resuming is not possible at that moment (the host's hours may be full, say), the page tells you why.";
  const ANEW = "Your membership is still paused, and no new month starts until you resume it yourself. When you resume, you get Maya Lopez's membership as it is then. If resuming is not possible at that moment (the host's hours may be full, say), the page tells you why.";
  const agreed = { agreementId: "ag_1" };
  const BOTH: Array<[name: string, write: (more?: Row) => Promise<unknown>]> = [
    ["can resume", (more) => E.queueCanResumeEmail(tx, membership(more), AT)],
    ["host takes calls again", (more) => E.queueHostTakesCallsAgainEmail(tx, membership(more), AT)],
  ];

  it("Mia agreed in Australian dollars and Tom now offers US dollars: each ends in the sentence the pause email ends in for her", async () => {
    for (const [name, write] of BOTH) {
      const before = (await written(() => write())) as Sent;
      expect(before.emails[0].body, name).toContain(`\n\n${HOW}\n\n`);
      world.agreed = [{ currency: "aud" }];
      world.offerIn = "usd";
      const now = (await written(() => write(agreed))) as Sent;
      // The same email under the same key, with the same notification: one paragraph exchanged, nothing added.
      expect(now.emails.length, name).toBe(1);
      expect(now.emails[0].body, name).toBe(before.emails[0].body.replace(HOW, ANEW));
      expect({ ...now.emails[0], body: "" }, name).toEqual({ ...before.emails[0], body: "" });
      expect(now.notices, name).toEqual(before.notices);
      expect(now.emails[0].body, name).not.toMatch(/price you had|time you had/);
      world.agreed = [];
      world.offerIn = null;
    }
  });

  it("in one money, said or not said, each reads to the letter what it did", async () => {
    for (const [name, write] of BOTH) {
      const before = await written(() => write());
      // An agreement in US dollars beside a membership in US dollars; and one in Australian dollars beside hers in Australian dollars.
      for (const money of ["usd", "aud"]) {
        world.agreed = [{ currency: money }];
        world.offerIn = money;
        expect(await written(() => write(agreed)), `${name} ${money}`).toEqual(before);
      }
      // A membership with nothing agreed yet: nothing to differ.
      world.agreed = [{ currency: "aud" }];
      world.offerIn = "usd";
      expect(await written(() => write({ agreementId: null })), name).toEqual(before);
      world.agreed = [];
      world.offerIn = null;
    }
  });
});
