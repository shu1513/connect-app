import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// The money formatter lives beside code that reads the database; nothing here reads anything.
vi.mock("@/db", () => ({ db: {}, schema: {} }));

import type { MembershipMonth } from "@/db/schema";
import type { Part } from "@/lib/booking/book-words";
import { APP_NAME } from "@/lib/home/app-name";
import { MEMBERSHIP_APP_WORDS } from "@/lib/home/membership-app-words";
import { LENGTH_WORDS } from "@/lib/home/length-words";
import { sentencesOf } from "@/lib/home/translated";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { MEMBER_REFUSALS, MEMBER_TERMS, MEMBERSHIP_WEB_WORDS, MEMBERSHIP_WORDS, type MemberTerms, type MembershipWords } from "./member-sentences";
import { MEMBERSHIP_EMAIL } from "./email-sentences";
import { ENGLISH_MEMBER, MEMBER_WORDS, memberSaid, reasonShown, standingWords, type MemberSet } from "./member-words";
import { FOURTEEN_DAYS_TERMS } from "./fourteen-days-words";
import { MEMBERSHIP_REASONS } from "./reason-words";
import { ACCOUNT_PAUSE, HOST_CALLS_PAUSE } from "./rules";

/** A sentence in parts as plain words: a moment as <its ISO time>, stressed words between stars. */
const plain = (parts: Part[]) => parts.map((part) => (typeof part === "string" ? part : "bold" in part ? `*${part.bold}*` : `<${part.time}>`)).join("");
const at = new Date("2026-12-01T10:00:00.000Z");
const later = new Date("2026-12-31T10:00:00.000Z");
const T = "<2026-12-01T10:00:00.000Z>";
const L = "<2026-12-31T10:00:00.000Z>";

const month = (over: Partial<MembershipMonth>): MembershipMonth =>
  ({ id: "m", number: 2, status: "running", endedHow: null, problem: null, pricePer15Cents: 750, includedMinutes: 120, totalCents: 6000, takenCents: 6000, takenAt: at, startsAt: at, endsAt: later, usedCents: 1500, setAsideCents: 750, freeCents: 3000, expiredCents: 0, paidBackCents: 500, toPayBackCents: 0, dispute: "none", ...over }) as MembershipMonth;

/**
 * A made-up translation of a few sentences, each with its blanks and marks in another order than the English one has.
 * Every other sentence is left as the English object has it: that is how a sentence reaches a reader while it still
 * waits for its translation.
 */
const german: MemberSet = {
  words: {
    ...MEMBERSHIP_WORDS,
    yourHost: "deine Gastgeberin",
    timeLeft: "Bis <when></when>: <b>noch {time} in diesem Monat</b>.",
    paused: "Pausiert.",
    pausedWhy: { ...MEMBERSHIP_WORDS.pausedWhy, host: "Pausiert, weil die Gastgeberin sie pausiert hat." },
    pausedCanBook: "Wie jeder Kunde kannst du {host} weiter buchen.",
    receiptHeadDays: "<from></from> bis <to></to>: Monat {number}",
    standing: { ...MEMBERSHIP_WORDS.standing, paused: "Pausiert" },
  } as unknown as MembershipWords,
  terms: {
    ...MEMBER_TERMS,
    youCancelled: "Am <when></when> <b>endet</b> deine Mitgliedschaft. Du hast gekündigt.",
    keepNext: "Am <when></when> wären für {time} {amount} fällig. Dafür braucht es Platz in den Zeiten von {host}.",
    fourteenFor: "Bis zum Ende des {day} (UTC) gilt „Innerhalb von 14 Tagen kündigen“.",
    receiptWhat: "{total}: {time} Gesprächszeit.",
    notCharged: { ...MEMBER_TERMS.notCharged, no_room: "Nichts wurde abgebucht, weil kein Platz war." },
    nothingCharged: "Nichts wurde abgebucht.",
    receiptPaidOn: "Am <when></when> bezahlt: {amount}.",
    payBack: { ...MEMBER_TERMS.payBack, paidOn: "Am <when></when> auf deine Karte zurückgezahlt: {amount}." },
    receiptPlacesToPay: "Noch zurückzuzahlen: {toPay}. Zurückgezahlt: {paidBack}. Verfallen: {expired}. Noch frei: {free}. Für Buchungen zurückgelegt: {aside}. Für Anrufe genutzt: {used}.",
  } as unknown as MemberTerms,
  lengths: { ...LENGTH_WORDS, hours: "{hours, plural, one {# Stunde} other {# Stunden}}", minutes: "{minutes, plural, one {# Minute} other {# Minuten}}" } as unknown as typeof LENGTH_WORDS,
  reasons: MEMBERSHIP_REASONS,
  fourteen: { ...FOURTEEN_DAYS_TERMS, problem: "Erst muss das Zahlungsproblem gelöst sein." } as unknown as typeof FOURTEEN_DAYS_TERMS,
  notNow: "Nicht jetzt",
  memberships: "Meine Mitgliedschaften",
  notYet: "Noch nicht",
  checkAgain: "Noch einmal prüfen",
  cardNotHeld: "Deine Karte konnte nicht belastet werden.",
  wentWrong: "Etwas ist schiefgegangen.",
};
const G = memberSaid(german, "de");
const E = memberSaid(ENGLISH_MEMBER, "en");

describe("a member's own pages in another language", () => {
  it("fills a translated sentence in the order the translation has, with member time in the reader's language", () => {
    expect(plain(G.timeLeft(150, later))).toBe(`Bis ${L}: *noch 2 Stunden 30 Minuten in diesem Monat*.`);
    expect(plain(G.keepNext(6000, 60, later, "Maya"))).toBe(`Am ${L} wären für 1 Stunde $60.00 fällig. Dafür braucht es Platz in den Zeiten von Maya.`);
    expect(plain(G.youCancelled(later))).toBe(`Am ${L} *endet* deine Mitgliedschaft. Du hast gekündigt.`);
    expect(plain(G.receiptHead(month({})))).toBe(`${T} bis ${L}: Monat 2`);
    expect(G.receiptPlaces(month({ toPayBackCents: 250 }))).toBe("Noch zurückzuzahlen: $2.50. Zurückgezahlt: $5.00. Verfallen: $0.00. Noch frei: $30.00. Für Buchungen zurückgelegt: $7.50. Für Anrufe genutzt: $15.00.");
    expect(G.yourHost).toBe("deine Gastgeberin");
    expect(G.popNotNow).toBe("Nicht jetzt");
    expect(G.sureNo).toBe("Noch nicht");
    expect(G.sheetCheckAgain).toBe("Noch einmal prüfen");
    expect([G.listTitle, G.sheetFailed, G.wrongNothingChanged]).toEqual(["Meine Mitgliedschaften", "Deine Karte konnte nicht belastet werden.", "Etwas ist schiefgegangen."]);
  });

  it("writes member time and a day in English inside a sentence that still waits for its translation", () => {
    // Not half one language and half another: "2 hours", never "2 Stunden", inside an English sentence.
    expect(G.keepWouldCost(6000, 120)).toBe("A next month would cost $60.00 for 2 hours.");
    expect(G.cancelIntro("Maya")).toBe(E.cancelIntro("Maya"));
    // The one day that is written out: the reader's way in a translated sentence, the American way in an English one.
    expect(E.fourteenFor("2026-12-09", null)).toBe("\"Cancel within 14 days\" is for a new membership, until the end of Dec 9, 2026 (UTC).");
    const day = G.fourteenFor("2026-12-09", null);
    expect(day).toMatch(/^Bis zum Ende des .*2026.* \(UTC\) gilt „Innerhalb von 14 Tagen kündigen“\.$/);
    expect(day).not.toContain("Dec 9, 2026");
    // A request on record names its day as the record has it, in every language.
    expect(G.fourteenFor("2026-12-09", { day: "2026-12-05", inWriting: false })).toBe(E.fourteenFor("2026-12-09", { day: "2026-12-05", inWriting: false }));
  });

  it("names a host with no name to show in the language of each sentence: English inside one that still waits", () => {
    // Translated: the stand-in as the reader's language has it. A host's own name is never touched.
    expect(plain(G.keepNext(6000, 120, later, G.yourHost))).toBe(`Am ${L} wären für 2 Stunden $60.00 fällig. Dafür braucht es Platz in den Zeiten von deine Gastgeberin.`);
    expect(plain(G.keepNext(6000, 120, later, "Maya"))).toBe(`Am ${L} wären für 2 Stunden $60.00 fällig. Dafür braucht es Platz in den Zeiten von Maya.`);
    // Still waiting: the whole sentence is English, stand-in and all.
    expect(G.title(G.yourHost)).toBe(MEMBER_WORDS.title("your host"));
    expect(plain(G.hostNotTakingCalls(G.yourHost, later))).toBe(plain(MEMBER_WORDS.hostNotTakingCalls("your host", later)));
    expect(G.title("Maya")).toBe(MEMBER_WORDS.title("Maya"));
    // A pay-back because she cancelled: the reason's own sentence still waits, so it begins "Your host".
    expect(plain(G.payBack({ amountCents: 500, reason: "The host cancelled the booking.", finishedAt: at }, "paid", G.yourHost))).toBe("Am <2026-12-01T10:00:00.000Z> auf deine Karte zurückgezahlt: $5.00. Your host cancelled the booking.");
  });

  it("says why a membership is paused and why a month was not charged from the sentence of that reason", () => {
    expect(plain(G.paused("host", "Maya"))).toBe("*Pausiert, weil die Gastgeberin sie pausiert hat.*");
    // A reason that waits for its translation is the English sentence, whole.
    expect(plain(G.paused("payment", "Maya"))).toBe("*Paused, because the monthly payment did not go through.*");
    // A reason nobody wrote a sentence for is not said, and neither is a word that only looks like one.
    for (const reason of [null, "something new", "toString", "constructor"]) expect(plain(G.paused(reason, "Maya"))).toBe("*Pausiert.*");
    expect(plain(G.receipt(month({ status: "given_up", endedHow: "no_room", takenCents: null })))).toBe("$60.00: 2 Stunden Gesprächszeit. Nichts wurde abgebucht, weil kein Platz war.");
    for (const endedHow of ["something new", "toString", "constructor"]) expect(plain(G.receipt(month({ status: "given_up", endedHow, takenCents: null })))).toBe("$60.00: 2 Stunden Gesprächszeit. Nichts wurde abgebucht.");
    expect(plain(G.receipt(month({})))).toBe(`$60.00: 2 Stunden Gesprächszeit. Am ${T} bezahlt: $60.00.`);
    expect(G.standing({ status: "paused", memberStoppedAt: null })).toBe("Pausiert");
    expect(standingWords({ status: "paused", memberStoppedAt: null }, german.words)).toBe("Pausiert");
  });

  it("shows a reason the database keeps as it was saved, after the sentence about its amount", () => {
    const line = { amountCents: 750, reason: "Your host cancelled the booking.", finishedAt: at };
    expect(plain(G.payBack(line, "paid"))).toBe(`Am ${T} auf deine Karte zurückgezahlt: $7.50. Your host cancelled the booking.`);
    expect(plain(E.payBack(line, "paid"))).toBe(`$7.50 paid back to your card on ${T}. Your host cancelled the booking.`);
    expect(plain(E.payBack({ ...line, finishedAt: null }, "on_its_way"))).toBe("$7.50 is being paid back to your card. Your host cancelled the booking.");
    expect(plain(E.payBack({ ...line, byHand: "not_owed" }, "paid"))).toBe(`$7.50 was to be paid back to you. ${APP_NAME} closed this on ${T} with nothing paid: it is not owed any more. If that is wrong, write to ${SUPPORT_EMAIL}.`);
    expect(plain(E.ended("one of the two accounts was closed", "Maya"))).toBe("*Ended: one of the two accounts was closed.* You are not charged for it again. It cannot be resumed or switched back on; coming back needs a new invitation from Maya. Your receipts, and anything paid back, are below.");
    // Her own "End membership" is given as no reason (plans/196): the line says "Ended." alone.
    expect(plain(E.ended("the host ended it", "Maya"))).toBe("*Ended.* You are not charged for it again. It cannot be resumed or switched back on; coming back needs a new invitation from Maya. Your receipts, and anything paid back, are below.");
    // The look-up: a text it does not know comes back as it is, whoever reads; the saved sentence about a booking
    // she cancelled names her, as the reader knows her.
    for (const language of ["en", "de", "ja"] as const) expect(reasonShown("Your host cancelled the booking.", MEMBERSHIP_REASONS, language)).toBe("Your host cancelled the booking.");
    expect(reasonShown("The host cancelled the booking.", MEMBERSHIP_REASONS, "en", "Maya")).toBe("Maya cancelled the booking.");
    expect(reasonShown("The host cancelled the booking.", MEMBERSHIP_REASONS, "en", "your host")).toBe("Your host cancelled the booking.");
    expect(plain(E.payBack({ ...line, reason: "The host cancelled the booking." }, "paid", "Maya"))).toBe(`$7.50 paid back to your card on ${T}. Maya cancelled the booking.`);
    // What stops a request to cancel within 14 days: the rule's sentence by its name, as this reader is told it.
    expect(G.fourteenStops({ blockedBy: FOURTEEN_DAYS_TERMS.problem, blockedWhy: "problem" })).toBe("Erst muss das Zahlungsproblem gelöst sein.");
    expect(E.fourteenStops({ blockedBy: FOURTEEN_DAYS_TERMS.problem, blockedWhy: "problem" })).toBe(FOURTEEN_DAYS_TERMS.problem);
    expect(E.fourteenStops({ blockedBy: null, blockedWhy: null })).toBeNull();
  });
});

describe("the old English object, built on the areas' sentences", () => {
  it("an email says why a membership is paused in a whole sentence of its own, with the very words of the page's sentence", () => {
    // (Until plans/171, part 5, emails.ts cut the page's sentence by its length and wrote the rest after "because".
    // Now each reason has its own sentence for the member's email (./email-sentences.ts): in English it ends as the
    // page's sentence does, so the page and the email can never give two reasons for one pause.)
    const PAUSED = MEMBERSHIP_EMAIL.pausedMember as Record<string, string>;
    for (const [reason, sentence] of Object.entries(MEMBERSHIP_WORDS.pausedWhy)) {
      // ("Paused because of {host}'s availability." has no comma: the founder's words, 29 December 2026.)
      expect(/^Paused,? because /.test(sentence)).toBe(true);
      expect(sentence.endsWith(".")).toBe(true);
      expect(PAUSED[reason], reason).toBe(sentence.replace(/^Paused/, "Your membership with {host} is paused"));
    }
    // One for each reason the page knows, and one for a reason that has no sentence.
    expect(Object.keys(PAUSED).sort()).toEqual([...Object.keys(MEMBERSHIP_WORDS.pausedWhy), "other"].sort());
    // The two reasons the rules name by a constant are the ones the sentences are kept under.
    expect(PAUSED[ACCOUNT_PAUSE]).toBe("Your membership with {host} is paused, because one of the two accounts was paused.");
    expect(PAUSED[HOST_CALLS_PAUSE]).toBe("Your membership with {host} is paused, because the host is not taking calls at the moment.");
    expect(PAUSED.hold_lost).toBe("Your membership with {host} is paused, because your bank released the hold on your card before the payment was taken.");
  });

  it("keeps the forms only the old readers use", () => {
    expect(MEMBER_WORDS.youCancelled).toEqual({ before: "You cancelled. Your membership ", stress: "ends on ", after: " and is then paused. Until then nothing changes: your bookings stay, and the time you have left can still be booked and used. No new month is charged." });
    expect(plain(E.youCancelled(later))).toBe(`You cancelled. Your membership *ends on* ${L} and is then paused. Until then nothing changes: your bookings stay, and the time you have left can still be booked and used. No new month is charged.`);
    const asked = { day: "2026-12-05", inWriting: false };
    expect(MEMBER_WORDS.fourteenFor("", asked, "on your membership's page")).toBe("You pressed \"Cancel within 14 days\" on 2026-12-05 (UTC), in time, and it could not be finished yet. It is on record, so the 14 days cannot run out on it: we keep trying to finish it by ourselves, and you can press the button again on your membership's page.");
    expect(MEMBER_WORDS.fourteenFor("", asked)).toBe(E.fourteenFor("", asked));
    expect(MEMBER_WORDS.fourteenFor("2026-12-09", null, "on your membership's page")).toBe(E.fourteenFor("2026-12-09", null));
    expect(MEMBER_WORDS.movedOnPay).toBe("Your membership has moved on since this page was opened. Nothing was started. Please look at it again.");
    expect(MEMBER_WORDS.movedOnCancel).toBe("Your membership has moved on to another month since this page was opened. Nothing was changed. Please look at it again.");
    expect(MEMBER_WORDS.keepAmountChanged).toBe("The monthly amount has changed since this page was opened. Look at it again. Nothing was changed.");
    expect(MEMBER_WORDS.keepAmountUnseen).toBe("The monthly amount of this membership has changed. Please update the app to keep it.");
    expect(MEMBER_WORDS.moreAmountChanged).toBe("The amount has changed. Look at the offer again. Nothing was changed.");
    expect(MEMBER_WORDS.popNotNow).toBe("Not now");
    expect(MEMBER_WORDS.sureNo).toBe("Not yet");
    expect(MEMBER_WORDS.sheetCheckAgain).toBe("Check again");
    // Three more that stand in another area and are read from there.
    expect([MEMBER_WORDS.listTitle, MEMBER_WORDS.sheetFailed, MEMBER_WORDS.wrongNothingChanged]).toEqual(["My memberships", "Your card could not be held. Please try another card.", "Something went wrong. Nothing was changed. Please try again."]);
  });
});

describe("what the phone apps may be sent", () => {
  const all = (area: unknown) => sentencesOf(area).map((one) => one.english);

  it("no sentence a member's pages say is about a project, a contribution, a diary or a tip", () => {
    const said = [...all(MEMBERSHIP_WORDS), ...all(MEMBER_TERMS), ...all(MEMBER_REFUSALS), ...all(MEMBERSHIP_APP_WORDS), ...all(MEMBERSHIP_WEB_WORDS)];
    expect(said.length).toBeGreaterThan(200);
    for (const sentence of said) expect(sentence).not.toMatch(/project|contribut|diary|\btips?\b|gift/i);
  });

  it("the door for the phone apps never reads the area that is the website's alone", () => {
    const here = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
    for (const file of ["../app-door/membership.ts", "./member-said.ts", "./member-words.ts", "./member-steps.ts", "../../app/api/app/memberships/route.ts", "../../app/api/app/memberships/[id]/route.ts", "../../app/api/app/memberships/[id]/[step]/route.ts"]) {
      const text = here(file);
      expect(text, file).not.toContain("MEMBERSHIP_WEB_WORDS");
      expect(text, file).not.toMatch(/words\([^)]*"membership-web"\)/);
    }
    // And it answers in the asker's language at each of its three addresses.
    expect(here("../../app/api/app/memberships/route.ts")).toContain("asked.language");
    expect(here("../../app/api/app/memberships/[id]/route.ts")).toContain("asked.language");
    expect(here("../../app/api/app/memberships/[id]/[step]/route.ts")).toContain("const { language } = asked;");
  });
});
