import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The database is stood in for: each read gives the next of `reads`, each write is kept in `written`. What is
 * checked for real, on a database, is in scripts/membership-journey-check.ts and scripts/missed-calls-check.ts.
 */
const reads: unknown[][] = [];
const written: Array<Record<string, unknown>> = [];
let membershipsOn = true;
/** The languages the founder has opened: asked only for a member who keeps another language than English. */
let openLanguages: string[] = [];

/** Anything asked of the made-up database: every step gives the same thing back, and waiting for it gives `result()`. */
function chain(result: () => unknown): unknown {
  const self: unknown = new Proxy(function () {}, {
    get(_target, name) {
      if (name === "then") {
        const value = result();
        return (resolve: (value: unknown) => void) => resolve(value);
      }
      return () => self;
    },
  });
  return self;
}

// The emails count as translated into every language here (src/lib/written-in.ts): the made-up words below stand in for a round of translating.
vi.mock("@/lib/written-in", () => ({ writtenIn: () => true }));
vi.mock("@/db", async () => {
  const writer = {
    select: () => chain(() => reads.shift() ?? []),
    insert: () => ({
      values: (values: Record<string, unknown>) => {
        written.push(values);
        return chain(() => [{ id: "made" }]);
      },
    }),
  };
  return { db: { ...writer, transaction: (step: (tx: typeof writer) => unknown) => step(writer) }, schema: await vi.importActual("@/db/schema") };
});
vi.mock("@/lib/safety/switches", () => ({ membershipsOnFor: async () => membershipsOn, switches: async () => ({ openLanguages }) }));
// The sentences of an area for a German reader: made up by rule (`madeUp`), for every area. English is the real reader's.
vi.mock("@/lib/words", async (original) => ({ ...(await original<object>()), wordsIn: (language: string, _area: string, english: unknown) => (language === "de" ? germanOf(english) : english) }));

import { sentencesOf, translated } from "@/lib/home/translated";
import { oldSentencesOf, readReminderFacts, reminderProblem } from "./membership-reminder-facts";
import { membershipReminderProblem, writeMembershipReminders } from "./membership-reminders";

const NOW = new Date("2026-12-10T12:00:00Z");
const AT = new Date("2026-12-09T00:00:00Z");
const MEMBERSHIP = { id: "m1", hostId: "h1", customerId: "c1", status: "active", currentMonthId: "mo1", memberStoppedAt: null as Date | null, hostStoppedAt: null as Date | null, offerStoppedAt: null as Date | null, pausedReason: null as string | null, offerId: null as string | null, offeredMinutes: null as number | null, ownPricePer15Cents: null as number | null, ownMinutes: null as number | null };
const MONTH = { id: "mo1", membershipId: "m1", status: "running", endsAt: new Date("2026-12-12T15:30:00Z"), totalCents: 6000, freeCents: 4500, pricePer15Cents: 1500, includedMinutes: 60, hostCallsPausedAt: null as Date | null, hostCausedCents: 0 };
const MEMBER = { name: "Sam Park", email: "sam@example.test", timeZone: "America/Los_Angeles", closedAt: null };

type Given = { membership?: Partial<typeof MEMBERSHIP>; month?: Partial<typeof MONTH>; offerOn?: boolean; on?: boolean; member?: { language: string | null }; noHostPage?: boolean };

/** A made-up German sentence for an English one: between two marks, with its first blank moved to the end. A plural keeps its forms. */
function madeUp(english: string): string {
  if (/,\s*plural\s*,/.test(english)) return `⟦${english}⟧`;
  const blank = /\{[A-Za-z]+\}/.exec(english);
  return blank ? `⟦${english.replace(blank[0], "").trim()} ← ${blank[0]}⟧` : `⟦${english.replace(" ", "_")}⟧`;
}
const made = new Map<unknown, unknown>();
function germanOf<T>(english: T): T {
  if (!made.has(english)) made.set(english, translated(english, Object.fromEntries(sentencesOf(english).map(({ name, english: sentence }) => [name, [sentence, madeUp(sentence)] as const]))));
  return made.get(english) as T;
}

/** What the look at how things stand reads, in its order: the host's membership offer, unless a stop already says it all. */
function standingReads(membership: typeof MEMBERSHIP, given: Given): unknown[][] {
  return membership.memberStoppedAt || membership.hostStoppedAt || membership.offerStoppedAt ? [] : [[{ on: given.offerOn ?? true }]];
}

/** Writes the reminder for one made-up month, and gives back the email as the outbox keeps it. */
async function write(given: Given = {}) {
  const membership = { ...MEMBERSHIP, ...given.membership };
  const month = { ...MONTH, ...given.month };
  membershipsOn = given.on ?? true;
  reads.push([{ membership, month }], []);
  if (month.hostCallsPausedAt) reads.push([{ callsPausedAt: null }]);
  reads.push([{ ...MEMBER, ...given.member }], given.noHostPage ? [] : [{ displayName: "Maya Lopez" }], ...standingReads(membership, given));
  expect(await writeMembershipReminders(NOW)).toBe(1);
  expect(reads).toEqual([]);
  expect(written).toHaveLength(1);
  return written[0] as { to: string; subject: string; body: string; facts: string | null; dedupeKey: string; expiresAt: Date };
}

/** Asks whether an email is still true, as things stand for a made-up month. */
async function ask(email: { subject: string; body: string; facts: string | null }, given: Given & { gone?: boolean; hostPausedNow?: boolean } = {}) {
  const membership = { ...MEMBERSHIP, ...given.membership };
  const month = { ...MONTH, ...given.month };
  membershipsOn = given.on ?? true;
  reads.push(given.gone ? [] : [{ membership, month }]);
  const current = !given.gone && membership.status === "active" && membership.currentMonthId === "mo1";
  if (current && month.hostCallsPausedAt) reads.push([{ callsPausedAt: given.hostPausedNow ? AT : null }]);
  if (current && !(month.hostCallsPausedAt && given.hostPausedNow)) reads.push(...standingReads(membership, given));
  const problem = await membershipReminderProblem("mo1", email);
  expect(reads).toEqual([]);
  return problem;
}

beforeEach(() => {
  reads.length = 0;
  written.length = 0;
  membershipsOn = true;
  openLanguages = [];
  process.env.BETTER_AUTH_URL = "https://app.example.test";
});

describe("the reminder before a membership month ends is written with its facts beside it", () => {
  it("a renewal: the English email to the letter, and the total and the minutes as facts", async () => {
    const email = await write();
    expect(email.subject).toBe("Your membership with Maya Lopez renews soon");
    expect(email.body).toBe(
      'Hi Sam Park,\n\nYour month with Maya Lopez ends on Saturday, December 12 at 7:30 AM PST. As this is written you have 45 minutes left. Time you have not used by then expires and is not paid back.\n\nYour next payment: $60.00 for 1 hour, on Saturday, December 12 at 7:30 AM PST. It is first only held on your card.\n\nTo cancel before then, use "Cancel membership" here: https://app.example.test/memberships/m1\n',
    );
    expect(email.facts).toBe('{"kind":"renewal","totalCents":6000,"minutes":60,"goesBack":false}');
    expect([email.to, email.dedupeKey, email.expiresAt]).toEqual(["sam@example.test", "month-reminder:mo1", MONTH.endsAt]);
  });

  it("an offer of less time: the English email to the letter, and the offer's numbers and id as facts", async () => {
    const email = await write({ membership: { offerId: "of_1", offeredMinutes: 30 } });
    expect(email.subject).toBe("Your membership with Maya Lopez: an offer to answer before your month ends");
    expect(email.body).toBe(
      "Hi Sam Park,\n\nYour month with Maya Lopez ends on Saturday, December 12 at 7:30 AM PST. As this is written you have 45 minutes left. Time you have not used by then expires and is not paid back.\n\nMaya Lopez has offered you less time. Accept by Saturday, December 12 at 7:30 AM PST to go on with 30 minutes a month for $30.00. Otherwise your membership is paused then, and nothing is charged.\n\nAnswer here: https://app.example.test/memberships/m1?offer=of_1\n",
    );
    expect(email.facts).toBe('{"kind":"offer","offeredMinutes":30,"offeredTotalCents":3000,"offerId":"of_1","goesBack":false}');
  });

  it("a pause: the English email to the letter, and the reason as a name", async () => {
    const email = await write({ membership: { memberStoppedAt: AT }, month: { hostCallsPausedAt: AT } });
    expect(email.subject).toBe("Your membership with Maya Lopez will be paused when your month ends");
    expect(email.body).toBe(
      "Hi Sam Park,\n\nYour month with Maya Lopez ends on Saturday, December 12 at 7:30 AM PST. As this is written you have 45 minutes left. Time you have not used by then goes back to your card.\n\nYour membership is paused then, because you cancelled it. No payment is taken. A paused membership costs nothing, and you can resume it when there is room.\n\nYour membership: https://app.example.test/memberships/m1\n",
    );
    expect(email.facts).toBe('{"kind":"pause","reason":"member_cancelled","goesBack":true}');
  });

  const EVERY: Array<[string, Given, string]> = [
    ["member_cancelled", { membership: { memberStoppedAt: AT } }, "because you cancelled it."],
    ["said_no_to_offer", { membership: { hostStoppedAt: AT, pausedReason: "offer" } }, 'because you said "No thanks" to the smaller time that was offered.'],
    ["host_paused", { membership: { hostStoppedAt: AT } }, "because the host paused it after this month."],
    ["host_switched_off", { membership: { offerStoppedAt: AT } }, "because the host switched the membership off during this month."],
    ["host_not_offering", { offerOn: false }, "because the host is not offering a membership at the moment."],
    ["not_renewed", { on: false }, "because memberships are not being renewed at the moment."],
  ];

  it("each reason for a pause is kept by its name, beside the English words the member reads", async () => {
    for (const [reason, given, words] of EVERY) {
      written.length = 0;
      const email = await write(given);
      expect(readReminderFacts(email.facts), reason).toEqual({ kind: "pause", reason, goesBack: false });
      expect(email.body, reason).toContain(`Your membership is paused then, ${words} No payment is taken.`);
    }
  });

  // Tom moved from Sydney to London and offers his membership in US dollars; Mia agreed to hers in Australian dollars
  // (plans/182-a-hosts-own-currency.md, part 11). After the offer and the switch, the look reads what she agreed to.
  it("no next payment is announced to a member who agreed in another money than the membership of today: a pause, as when it is not offered", async () => {
    const mia = { membership: { agreementId: "ag_aud", ownPricePer15Cents: 2000, ownMinutes: 120 } } as Given;
    const membership = { ...MEMBERSHIP, ...mia.membership };
    reads.push([{ membership, month: MONTH }], [], [MEMBER], [{ displayName: "Tom" }], [{ on: true, currency: "usd" }], [{ currency: "aud" }]);
    expect(await writeMembershipReminders(NOW)).toBe(1);
    expect(reads).toEqual([]);
    const email = written[0] as { subject: string; body: string; facts: string | null };
    expect(readReminderFacts(email.facts)).toEqual({ kind: "pause", reason: "host_not_offering", goesBack: false });
    expect(email.subject).toBe("Your membership with Tom will be paused when your month ends");
    expect(email.body).toContain("Your membership is paused then, because the host is not offering a membership at the moment. No payment is taken.");
    expect(email.body).not.toMatch(/next payment|\$|A\$/);
  });

  it("and in the same money the next payment is announced as always, with what was agreed read once", async () => {
    const membership = { ...MEMBERSHIP, agreementId: "ag_usd" };
    reads.push([{ membership, month: MONTH }], [], [MEMBER], [{ displayName: "Maya Lopez" }], [{ on: true, currency: "usd" }], [{ currency: "usd" }]);
    expect(await writeMembershipReminders(NOW)).toBe(1);
    expect(reads).toEqual([]);
    const email = written[0] as { subject: string; facts: string | null };
    expect(email.subject).toBe("Your membership with Maya Lopez renews soon");
    expect(email.facts).toBe('{"kind":"renewal","totalCents":6000,"minutes":60,"goesBack":false}');
  });

  it("a reminder of a renewal that waits is dropped once the membership is offered in another money", async () => {
    const email = await write();
    reads.push([{ membership: { ...MEMBERSHIP, agreementId: "ag_aud" }, month: MONTH }], [{ on: true, currency: "usd" }], [{ currency: "aud" }]);
    expect(await membershipReminderProblem("mo1", email)).not.toBeNull();
    expect(reads).toEqual([]);
  });

  it("what is written today still holds the English an old reminder is asked by: nothing queued at the deploy differs from it", async () => {
    const cases: Given[] = [{}, { membership: { ownPricePer15Cents: 1000, ownMinutes: 90 } }, { month: { hostCallsPausedAt: AT } }, { membership: { offerId: "of_1", offeredMinutes: 30 } }, ...EVERY.map(([, given]) => given)];
    for (const given of cases) {
      written.length = 0;
      const email = await write(given);
      const facts = readReminderFacts(email.facts)!;
      for (const sentence of oldSentencesOf(facts)) expect(email.body).toContain(sentence);
      // Asked the old way (as if it had been written before the facts were kept), and by its facts: true both ways.
      expect(reminderProblem({ ...email, facts: null }, facts)).toBeNull();
      expect(reminderProblem(email, facts)).toBeNull();
    }
  });
});

describe("the reminder is written in the member's language, with the same facts beside it (plans/171, part 5, piece 5d)", () => {
  const CASES: Given[] = [{}, { month: { hostCallsPausedAt: AT, hostCausedCents: 500 } }, { membership: { offerId: "of_1", offeredMinutes: 30 } }, { membership: { memberStoppedAt: AT } }, { membership: { hostStoppedAt: AT, pausedReason: "offer" } }, { on: false }];

  it("a member who reads German gets it in German whole: every sentence, the moments and the lengths; what is kept beside it is the same to the letter", async () => {
    for (const given of CASES) {
      written.length = 0;
      const english = await write(given);
      written.length = 0;
      openLanguages = ["de"];
      const german = await write({ ...given, member: { language: "de" } });
      openLanguages = [];
      // The facts do not depend on the language; nor do the receiver, the key and the moment it is no longer sent.
      expect(german.facts).toBe(english.facts);
      expect([german.to, german.dedupeKey, german.expiresAt]).toEqual([english.to, english.dedupeKey, english.expiresAt]);
      // Nothing of it is still written in the code: take every made-up sentence away, and the link, and nothing is left.
      let left = `${german.subject}\n${german.body}`;
      for (let before = ""; before !== left; ) {
        before = left;
        left = left.replace(/⟦[^⟦⟧]*⟧/g, "");
      }
      expect(left.trim()).toBe("");
      expect(german.body).toContain("Samstag, 12. Dezember um 07:30 GMT-8");
      expect(german.body).not.toMatch(/Saturday|December/);
      expect(german.body).toContain("https://app.example.test/memberships/m1");
      // Asked when it is about to be sent: still true, by its facts. An English word is never looked for in it.
      expect(await ask(german, given)).toBeNull();
      expect(await ask(german, { ...given, membership: { ...given.membership, status: "paused" } })).toBe("the membership is paused, ended or in a later month");
    }
  });

  it("the German renewal, to the letter of the made-up translation: the amount, the time and the day where the translator put them", async () => {
    openLanguages = ["de"];
    const email = await write({ member: { language: "de" } });
    expect(email.subject).toBe("⟦Your membership with  renews soon ← Maya Lopez⟧");
    expect(email.body).toBe(
      "⟦Hi , ← Sam Park⟧\n\n⟦Your month with  ends on Samstag, 12. Dezember um 07:30 GMT-8. As this is written you have ⟦45 minutes⟧ left. ← Maya Lopez⟧ ⟦Time_you have not used by then expires and is not paid back.⟧\n\n⟦Your next payment:  for ⟦1 hour⟧, on Samstag, 12. Dezember um 07:30 GMT-8. It is first only held on your card. ← $60.00⟧\n\n⟦To cancel before then, use \"\" here: https://app.example.test/memberships/m1 ← ⟦Cancel_membership⟧⟧\n",
    );
    // If the price is lowered before it is sent, it is dropped: by the facts, whatever it is written in.
    expect(await ask(email, { membership: { ownPricePer15Cents: 1200 } })).toBe("what this reminder says about the payment is no longer so");
  });

  it("a member whose language the founder has not opened gets the English reminder, to the letter", async () => {
    const english = await write();
    written.length = 0;
    // German kept on the account, and closed.
    const closed = await write({ member: { language: "de" } });
    expect(closed).toEqual(english);
  });

  it("a host with no page is called \"your host\", in the language of the sentence", async () => {
    const english = await write({ noHostPage: true });
    expect(english.subject).toBe("Your membership with your host renews soon");
    expect(english.body).toContain("Your month with your host ends on Saturday, December 12 at 7:30 AM PST.");
    written.length = 0;
    openLanguages = ["de"];
    const german = await write({ noHostPage: true, member: { language: "de" } });
    expect(german.subject).toBe("⟦Your membership with  renews soon ← ⟦your_host⟧⟧");
  });
});

describe("the question at sending reads how things stand, and compares facts", () => {
  it("nothing changed: it is sent, by its facts and the old way", async () => {
    const email = await write();
    expect(await ask(email)).toBeNull();
    expect(await ask({ ...email, facts: null })).toBeNull();
    // Written for a German member: the same facts, other words.
    expect(await ask({ subject: "Deine Mitgliedschaft bei Maya Lopez verlängert sich bald", body: "Hallo Sam, …", facts: email.facts })).toBeNull();
  });

  it("each reason it gives, for an English reminder with facts, a German one, and one from before the facts", async () => {
    const english = await write();
    const emails = [english, { subject: "Deine Mitgliedschaft bei Maya Lopez verlängert sich bald", body: "Hallo Sam, …", facts: english.facts }, { ...english, facts: null }];
    for (const email of emails) {
      expect(await ask(email, { gone: true })).toBe("the month is gone");
      expect(await ask(email, { membership: { status: "paused" } })).toBe("the membership is paused, ended or in a later month");
      expect(await ask(email, { membership: { currentMonthId: "mo2" } })).toBe("the membership is paused, ended or in a later month");
      expect(await ask(email, { month: { hostCallsPausedAt: AT }, hostPausedNow: true })).toBe("the host is not taking calls, so no new month is charged");
      expect(await ask(email, { month: { hostCallsPausedAt: AT } })).toBe("the host was paused for missed calls after this reminder was written, so its unused time is paid back");
      expect(await ask(email, { membership: { memberStoppedAt: AT } })).toBe("the membership changed after this reminder was written");
      expect(await ask(email, { on: false })).toBe("the membership changed after this reminder was written");
      // The price was lowered; the member's time changed.
      expect(await ask(email, { membership: { ownPricePer15Cents: 1200 } })).toBe("what this reminder says about the payment is no longer so");
      expect(await ask(email, { membership: { ownMinutes: 90 } })).toBe("what this reminder says about the payment is no longer so");
    }
  });

  it("words of the email that happen to hold today's sentence do not pass for facts (a member named like a payment line)", async () => {
    const email = await write();
    // The price was lowered after the reminder was written. The sentence an old reminder is asked by, for today's facts:
    const lowered = { membership: { ownPricePer15Cents: 1200 } };
    const [todays] = oldSentencesOf(readReminderFacts(JSON.stringify({ ...JSON.parse(email.facts!), totalCents: 4800 }))!);
    expect(todays).toContain("$48.00");
    // It stands in the greeting, as a person's name would: the email still promises the old amount.
    const named = { ...email, body: `Hi ${todays},\n${email.body}` };
    expect(named.body).toContain("$60.00");
    expect(await ask(named, lowered)).toBe("what this reminder says about the payment is no longer so");
    // An email from before the facts is asked by its words, as it always was, and that old weakness stays with it.
    expect(await ask({ ...named, facts: null }, lowered)).toBeNull();
  });

  it("an offer that was replaced by another, and a pause whose reason changed, are no longer so", async () => {
    const offer = await write({ membership: { offerId: "of_1", offeredMinutes: 30 } });
    written.length = 0;
    const pause = await write({ membership: { hostStoppedAt: AT } });
    for (const facts of [true, false]) {
      const offered = facts ? offer : { ...offer, facts: null };
      expect(await ask(offered, { membership: { offerId: "of_1", offeredMinutes: 30 } })).toBeNull();
      expect(await ask(offered, { membership: { offerId: "of_2", offeredMinutes: 30 } })).toBe("what this reminder says about the payment is no longer so");
      expect(await ask(offered, { membership: { offerId: "of_1", offeredMinutes: 45 } })).toBe("what this reminder says about the payment is no longer so");
      expect(await ask(offered, {})).toBe("the membership changed after this reminder was written");
      const paused = facts ? pause : { ...pause, facts: null };
      expect(await ask(paused, { membership: { hostStoppedAt: AT } })).toBeNull();
      expect(await ask(paused, { membership: { hostStoppedAt: AT, pausedReason: "offer" } })).toBe("what this reminder says about the payment is no longer so");
      expect(await ask(paused, { membership: { memberStoppedAt: AT } })).toBe("what this reminder says about the payment is no longer so");
    }
  });
});
