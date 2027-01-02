import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

// Nothing is read from the database here: the file `whenFor` lives in opens it.
vi.mock("@/db", async () => ({ db: {}, schema: await vi.importActual("@/db/schema") }));

import { HOST_WORDS } from "@/lib/home/host-words";
import { LENGTH_WORDS } from "@/lib/home/length-words";
import { sentencesOf, shownWaiting, translated } from "@/lib/home/translated";
import { momentWritten } from "@/lib/moment-written";
import { AREAS, words } from "@/words/areas";
import { whenFor } from "./emails";
import { KEPT_WORDS } from "./kept-words";
import { ENGLISH_TIMES_EMAIL, INVITE_WORDS, MOVE_TERMS_WORDS, MOVE_WORDS, PROPOSAL_WORDS } from "./proposal-words";
import { lengthWords } from "./rules";
import { namelessOther, timesEmailFor, timesEmailSet, timesEmailWith } from "./times-email";
import { TIMES_EMAIL, TIMES_EMAIL_TERMS, timesEmailIn, type TimesEmailSet } from "./times-email-words";

const read = (file: string) => readFileSync(path.join(process.cwd(), file), "utf8");

/**
 * The messages as the code wrote them BEFORE piece 5c (plans/171, part 5): copied to the letter from
 * ./kept-words.ts and ./proposal-words.ts as they stood, glued English with the moment handed in as text. The
 * tests below hold what is written today equal to these, for an English receiver.
 */
const BEFORE = {
  keptSubject: (hostName: string) => `${hostName} has kept a time for you`,
  keptText: (hostName: string, when: string, minutes: number) =>
    `${hostName} has kept a time for a call with you: ${when}, for ${lengthWords(minutes)}.\n\nNobody else can ask ${hostName} for this time. When you book it, the call is fixed at once, without waiting for an answer, at ${hostName}'s usual price. Open the link to see the details and book it.`,
  removedSubject: (hostName: string) => `${hostName} is no longer keeping a time for you`,
  removedText: (hostName: string, when: string, minutes: number) => `${hostName} is no longer keeping ${when} (${lengthWords(minutes)}) for you. Nothing was booked.`,
  proposedSubject: (hostName: string) => `${hostName} has proposed another time`,
  proposedText: (hostName: string, oldWhen: string, when: string, minutes: number, until: string, cardStays = false) =>
    `${hostName} cannot do ${oldWhen}, and has kept another time for you instead: ${when}, for ${lengthWords(minutes)}. It is kept for you until ${until}.\n\nYour request for ${oldWhen} has ended. Nothing was held or charged for it${cardStays ? "" : ", and any card details saved for it are removed"}. When you book the new time, the call is fixed at once, without waiting for an answer, at ${hostName}'s usual price. Open the link to see the details and book it. If the new time does not suit you, you can ask ${hostName} for a different one.`,
  sentSubject: (hostName: string, minutes: number) => `${hostName} proposes another time for your ${minutes}-minute call`,
  inviteSubject: (hostName: string, minutes: number) => `${hostName} invites you to a ${minutes}-minute call`,
  sentText: (until: string) => `Choose by ${until}.`,
  noneSubject: (other: string) => `${other}: none of the proposed times work`,
  noneText: (other: string) => `${other} answered that none of the times you proposed work. Nothing was booked.`,
  takenBackSubject: (other: string) => `${other} took back the proposed times`,
  takenBackText: (other: string) => `${other} took back the times proposed for your call. Nothing was booked. You can ask for another time on their page.`,
  callSentText: (until: string, now: string) => `Choose by ${until}. Until you choose, the call stays at ${now}.`,
  movedSubject: (other: string, when: string) => `Your call with ${other} moved to ${when}`,
  movedText: (was: string, heldAmount: string | null) =>
    `It was at ${was}. Everything else stays the same.${heldAmount ? ` Your bank may show the earlier ${heldAmount} as pending for a few days. It will not be charged. ${heldAmount} is held again 2 days before the new time.` : ""}`,
  callNoneText: (other: string) => `${other} answered that none of the times you proposed work. Your call stays as it is.`,
  callTakenBackText: (other: string) => `${other} took back the times proposed for your call. Your call stays as it is.`,
  ranOutSubject: (other: string) => `${other} did not choose another time`,
  ranOutText: (other: string, when: string) => `${other} did not choose one of the times you proposed. Your call stays at ${when}.`,
};

const NY = { timeZone: "America/New_York" };
const START = new Date("2026-12-04T01:00:00Z"); // Thursday, December 3 at 8:00 PM EST
const OLD = new Date("2026-12-02T23:30:00Z"); // Wednesday, December 2 at 6:30 PM EST
const UNTIL = new Date("2026-12-03T22:00:00Z"); // Thursday, December 3 at 5:00 PM EST

describe("the messages about kept, proposed and moved times, for an English receiver: to the letter what they were", () => {
  const said = timesEmailFor(NY, "en");

  it("a host keeps a time: the subject, the time in the person's own time zone, the length, and what booking it means", () => {
    expect(said.kept({ host: "Maria", startsAt: START, minutes: 45 })).toEqual({
      subject: "Maria has kept a time for you",
      text: "Maria has kept a time for a call with you: Thursday, December 3 at 8:00 PM EST, for 45 minutes.\n\nNobody else can ask Maria for this time. When you book it, the call is fixed at once, without waiting for an answer, at Maria's usual price. Open the link to see the details and book it.",
    });
    // The subject is the title of the box on her page: it stands once, there.
    expect(said.kept({ host: "Maria", startsAt: START, minutes: 45 }).subject).toBe(HOST_WORDS.keptTitle.replace("{host}", "Maria"));
  });

  it("she no longer keeps it", () => {
    expect(said.removed({ host: "Maria", startsAt: START, minutes: 60 })).toEqual({ subject: "Maria is no longer keeping a time for you", text: "Maria is no longer keeping Thursday, December 3 at 8:00 PM EST (1 hour) for you. Nothing was booked." });
  });

  it("one other time in place of a request: both readings, with a card that is removed and one that stays", () => {
    const removed = said.proposed({ host: "Maria", oldStartsAt: OLD, startsAt: START, minutes: 30, until: UNTIL, cardStays: false });
    expect(removed.subject).toBe("Maria has proposed another time");
    expect(removed.text).toBe(
      "Maria cannot do Wednesday, December 2 at 6:30 PM EST, and has kept another time for you instead: Thursday, December 3 at 8:00 PM EST, for 30 minutes. It is kept for you until Thursday, December 3 at 5:00 PM EST.\n\nYour request for Wednesday, December 2 at 6:30 PM EST has ended. Nothing was held or charged for it, and any card details saved for it are removed. When you book the new time, the call is fixed at once, without waiting for an answer, at Maria's usual price. Open the link to see the details and book it. If the new time does not suit you, you can ask Maria for a different one.",
    );
    const stays = said.proposed({ host: "Maria", oldStartsAt: OLD, startsAt: START, minutes: 30, until: UNTIL, cardStays: true });
    expect(stays.text).toBe(removed.text.replace(", and any card details saved for it are removed", ""));
    expect(stays.text).toContain("Nothing was held or charged for it. When you book the new time");
  });

  it("every time that works, an invitation, and times for a booked call", () => {
    expect(said.sent({ host: "Maya", minutes: 30, until: UNTIL, invitation: false })).toEqual({ subject: "Maya proposes another time for your 30-minute call", text: "Choose by Thursday, December 3 at 5:00 PM EST." });
    expect(said.sent({ host: "Hanna", minutes: 30, until: UNTIL, invitation: true })).toEqual({ subject: "Hanna invites you to a 30-minute call", text: "Choose by Thursday, December 3 at 5:00 PM EST." });
    expect(said.sent({ host: "Maya", minutes: 1, until: UNTIL, invitation: false }).subject).toBe("Maya proposes another time for your 1-minute call");
    expect(said.sentForCall({ from: "Sam", role: "customer", minutes: 45, until: UNTIL, callStartsAt: START })).toEqual({
      subject: "Sam proposes another time for your 45-minute call",
      text: "Choose by Thursday, December 3 at 5:00 PM EST. Until you choose, the call stays at Thursday, December 3 at 8:00 PM EST.",
    });
    // Whoever proposes cannot be named: what they are in the call, at the start of the subject.
    expect(said.sentForCall({ from: undefined, role: "host", minutes: 45, until: UNTIL, callStartsAt: START }).subject).toBe("Your host proposes another time for your 45-minute call");
    expect(said.sentForCall({ from: null, role: "customer", minutes: 45, until: UNTIL, callStartsAt: START }).subject).toBe("Your guest proposes another time for your 45-minute call");
  });

  it("a proposal that ended without a time, for a request and for a booked call", () => {
    expect(said.ended({ other: "Sam", how: "none", about: "request" })).toEqual({ subject: "Sam: none of the proposed times work", text: "Sam answered that none of the times you proposed work. Nothing was booked." });
    expect(said.ended({ other: "Sam", how: "none", about: "call" })).toEqual({ subject: "Sam: none of the proposed times work", text: "Sam answered that none of the times you proposed work. Your call stays as it is." });
    expect(said.ended({ other: "Maya", how: "taken_back", about: "request" })).toEqual({ subject: "Maya took back the proposed times", text: "Maya took back the times proposed for your call. Nothing was booked. You can ask for another time on their page." });
    expect(said.ended({ other: "Maya", how: "taken_back", about: "call" })).toEqual({ subject: "Maya took back the proposed times", text: "Maya took back the times proposed for your call. Your call stays as it is." });
  });

  it("a call that moved, with and without the card hold that is let go, and one nobody chose for", () => {
    expect(said.moved({ other: "Maya", movedTo: START, movedFrom: OLD, heldAmount: null })).toEqual({ subject: "Your call with Maya moved to Thursday, December 3 at 8:00 PM EST", text: "It was at Wednesday, December 2 at 6:30 PM EST. Everything else stays the same." });
    expect(said.moved({ other: "Maya", movedTo: START, movedFrom: OLD, heldAmount: "$50.00" }).text).toBe(
      "It was at Wednesday, December 2 at 6:30 PM EST. Everything else stays the same. Your bank may show the earlier $50.00 as pending for a few days. It will not be charged. $50.00 is held again 2 days before the new time.",
    );
    // "Everything else stays the same." is the sentence under the chosen time on the page: it stands once, there.
    expect(said.moved({ other: "Maya", movedTo: START, movedFrom: OLD, heldAmount: null }).text.endsWith(` ${MOVE_TERMS_WORDS.same}`)).toBe(true);
    // The other person cannot be named: "your host" and "your customer", each from the area that first wrote it.
    expect(said.moved({ other: namelessOther("host", "en"), movedTo: START, movedFrom: OLD, heldAmount: null }).subject).toBe("Your call with your host moved to Thursday, December 3 at 8:00 PM EST");
    expect(said.moved({ other: namelessOther("customer", "en"), movedTo: START, movedFrom: OLD, heldAmount: null }).subject).toBe("Your call with your guest moved to Thursday, December 3 at 8:00 PM EST");
    expect([namelessOther("host", "en"), namelessOther("customer", "en")]).toEqual([
      { said: AREAS.membership.yourHost, english: "your host" },
      { said: AREAS["delete-account"].yourCustomer, english: "your guest" },
    ]);
    expect(said.ranOut({ other: "Sam", callStartsAt: START })).toEqual({ subject: "Sam did not choose another time", text: "Sam did not choose one of the times you proposed. Your call stays at Thursday, December 3 at 8:00 PM EST." });
  });

  it("is what the code wrote before, for a spread of people, moments, time zones and lengths", () => {
    let compared = 0;
    const same = (now: { subject: string; text: string }, subject: string, text: string, what: string) => {
      expect(now.subject, what).toBe(subject);
      expect(now.text, what).toBe(text);
      compared++;
    };
    const HOUR = 3_600_000;
    for (const timeZone of ["America/New_York", "America/Los_Angeles", "Europe/Berlin", "Asia/Kolkata", null]) {
      const to = { timeZone };
      const now = timesEmailFor(to, "en");
      for (const start of ["2026-12-03T01:00:00Z", "2027-03-14T06:30:00Z", "2027-07-04T16:00:00Z", "2026-12-31T23:59:00Z"].map((at) => new Date(at))) {
        const [oldStart, until, from] = [26, 3, 49].map((hours) => new Date(start.getTime() - hours * HOUR));
        const [when, oldWhen, untilWhen, fromWhen] = [start, oldStart, until, from].map((moment) => whenFor(to, moment));
        // (A name with braces and marks in it is written as it is: what goes into a blank is never read again.)
        for (const name of ["Maria", "Maya Lopez", "Dr. {host} O'Neil $& <b>"]) {
          const what = `${timeZone} ${start.toISOString()} ${name}`;
          for (const minutes of [1, 5, 30, 45, 60, 61, 90, 120, 360]) {
            same(now.kept({ host: name, startsAt: start, minutes }), BEFORE.keptSubject(name), BEFORE.keptText(name, when, minutes), what);
            same(now.removed({ host: name, startsAt: start, minutes }), BEFORE.removedSubject(name), BEFORE.removedText(name, when, minutes), what);
            for (const cardStays of [false, true]) same(now.proposed({ host: name, oldStartsAt: oldStart, startsAt: start, minutes, until, cardStays }), BEFORE.proposedSubject(name), BEFORE.proposedText(name, oldWhen, when, minutes, untilWhen, cardStays), what);
            same(now.sent({ host: name, minutes, until, invitation: false }), BEFORE.sentSubject(name, minutes), BEFORE.sentText(untilWhen), what);
            same(now.sent({ host: name, minutes, until, invitation: true }), BEFORE.inviteSubject(name, minutes), BEFORE.sentText(untilWhen), what);
            for (const role of ["host", "customer"] as const) {
              same(now.sentForCall({ from: name, role, minutes, until, callStartsAt: start }), BEFORE.sentSubject(name, minutes), BEFORE.callSentText(untilWhen, when), what);
              same(now.sentForCall({ from: undefined, role, minutes, until, callStartsAt: start }), BEFORE.sentSubject(role === "host" ? "Your host" : "Your guest", minutes), BEFORE.callSentText(untilWhen, when), what);
            }
          }
          same(now.ended({ other: name, how: "none", about: "request" }), BEFORE.noneSubject(name), BEFORE.noneText(name), what);
          same(now.ended({ other: name, how: "none", about: "call" }), BEFORE.noneSubject(name), BEFORE.callNoneText(name), what);
          same(now.ended({ other: name, how: "taken_back", about: "request" }), BEFORE.takenBackSubject(name), BEFORE.takenBackText(name), what);
          same(now.ended({ other: name, how: "taken_back", about: "call" }), BEFORE.takenBackSubject(name), BEFORE.callTakenBackText(name), what);
          for (const amount of [null, "$20.00", "$1,250.50"]) {
            same(now.moved({ other: name, movedTo: start, movedFrom: from, heldAmount: amount }), BEFORE.movedSubject(name, when), BEFORE.movedText(fromWhen, amount), what);
            for (const other of ["host", "customer"] as const) same(now.moved({ other: namelessOther(other, "en"), movedTo: start, movedFrom: from, heldAmount: amount }), BEFORE.movedSubject(`your ${other === "customer" ? "guest" : other}`, when), BEFORE.movedText(fromWhen, amount), what);
          }
          same(now.ranOut({ other: name, callStartsAt: start }), BEFORE.ranOutSubject(name), BEFORE.ranOutText(name, when), what);
        }
      }
    }
    // Five time zones, four moments, three names; for each, nine lengths of ten messages, four endings, nine moves and one that ran out.
    expect(compared).toBe(5 * 4 * 3 * (9 * 10 + 4 + 9 + 1));
  });

  it("the old English names the check scripts read are built on the areas, and say the same", () => {
    const when = "Thursday, December 3 at 8:00 PM EST";
    expect([KEPT_WORDS.keptSubject("Maria"), KEPT_WORDS.keptText("Maria", when, 45)]).toEqual([BEFORE.keptSubject("Maria"), BEFORE.keptText("Maria", when, 45)]);
    expect([KEPT_WORDS.removedSubject("Maria"), KEPT_WORDS.removedText("Maria", when, 60)]).toEqual([BEFORE.removedSubject("Maria"), BEFORE.removedText("Maria", when, 60)]);
    expect([KEPT_WORDS.proposedSubject("Maria"), KEPT_WORDS.proposedText("Maria", "Friday 6:30 PM", "Saturday 5:00 PM", 30, "Friday 5:00 PM"), KEPT_WORDS.proposedText("Maria", "Friday 6:30 PM", "Saturday 5:00 PM", 30, "Friday 5:00 PM", true)]).toEqual([
      BEFORE.proposedSubject("Maria"),
      BEFORE.proposedText("Maria", "Friday 6:30 PM", "Saturday 5:00 PM", 30, "Friday 5:00 PM"),
      BEFORE.proposedText("Maria", "Friday 6:30 PM", "Saturday 5:00 PM", 30, "Friday 5:00 PM", true),
    ]);
    expect([PROPOSAL_WORDS.sentSubject("Maya", 30), PROPOSAL_WORDS.sentText(when), INVITE_WORDS.sentSubject("Hanna", 30)]).toEqual([BEFORE.sentSubject("Maya", 30), BEFORE.sentText(when), BEFORE.inviteSubject("Hanna", 30)]);
    expect([PROPOSAL_WORDS.noneSubject("Sam"), PROPOSAL_WORDS.noneText("Sam"), PROPOSAL_WORDS.takenBackSubject("Maya"), PROPOSAL_WORDS.takenBackText("Maya")]).toEqual([BEFORE.noneSubject("Sam"), BEFORE.noneText("Sam"), BEFORE.takenBackSubject("Maya"), BEFORE.takenBackText("Maya")]);
    expect([MOVE_WORDS.sentText(when, when), MOVE_WORDS.movedSubject("Maya", when), MOVE_WORDS.movedText(when, null), MOVE_WORDS.movedText(when, "$50.00")]).toEqual([BEFORE.callSentText(when, when), BEFORE.movedSubject("Maya", when), BEFORE.movedText(when, null), BEFORE.movedText(when, "$50.00")]);
    expect([MOVE_WORDS.noneText("Sam"), MOVE_WORDS.takenBackText("Maya"), MOVE_WORDS.ranOutSubject("Sam"), MOVE_WORDS.ranOutText("Sam", when)]).toEqual([BEFORE.callNoneText("Sam"), BEFORE.callTakenBackText("Maya"), BEFORE.ranOutSubject("Sam"), BEFORE.ranOutText("Sam", when)]);
    // No second copy of a sentence: the two words files hold none of the messages' English any more.
    for (const file of ["src/lib/booking/kept-words.ts", "src/lib/booking/proposal-words.ts"]) {
      const text = read(file);
      for (const english of ["is no longer keeping", "has proposed another time", "cannot do", "none of the proposed times work", "did not choose another time", "It was at", "Until you choose", "held again 2 days", "invites you to a ${"]) expect(text, `${file}: ${english}`).not.toContain(english);
    }
    // In English the set is the two areas themselves, and the sentences of the other areas they borrow.
    expect(ENGLISH_TIMES_EMAIL).toEqual({ language: "en", words: TIMES_EMAIL, terms: TIMES_EMAIL_TERMS, hostPage: HOST_WORDS, lengths: LENGTH_WORDS, moveTerms: MOVE_TERMS_WORDS });
    expect(timesEmailSet("en")).toEqual({ language: "en", words: TIMES_EMAIL, terms: TIMES_EMAIL_TERMS, hostPage: AREAS["host-page"], lengths: AREAS.lengths, moveTerms: AREAS["move-terms"] });
  });
});

/**
 * A German receiver, while whoever caused the message reads English: a made-up translation of every sentence (no
 * language has one yet), with sentences that say things in another order and blanks that moved.
 */
const GERMAN: TimesEmailSet = {
  language: "de",
  words: translated(TIMES_EMAIL, {
    kept: [TIMES_EMAIL.kept, "Für {length} am {when}: {host} hält eine Zeit für ein Gespräch mit dir frei."],
    openLink: [TIMES_EMAIL.openLink, "Öffne den Link, um alles zu sehen und zu buchen."],
    removedSubject: [TIMES_EMAIL.removedSubject, "Die Zeit bei {host} ist nicht mehr für dich reserviert"],
    removed: [TIMES_EMAIL.removed, "Nichts wurde gebucht. {when} ({length}) hält {host} nicht mehr für dich frei."],
    proposedSubject: [TIMES_EMAIL.proposedSubject, "Neuer Vorschlag von {host}"],
    proposed: [TIMES_EMAIL.proposed, "Statt {oldWhen} hält {host} dir {when} frei, für {length}."],
    askDifferent: [TIMES_EMAIL.askDifferent, "Passt es nicht, frag {host} nach einer anderen Zeit."],
    sentSubject: [TIMES_EMAIL.sentSubject, "Dein Gespräch von {minutes, plural, one {# Minute} other {# Minuten}}: {name} schlägt eine andere Zeit vor"],
    inviteSubject: [TIMES_EMAIL.inviteSubject, "Einladung von {host} zu {minutes, plural, one {# Minute} other {# Minuten}} Gespräch"],
    noneSubject: [TIMES_EMAIL.noneSubject, "Keine der Zeiten passt für {other}"],
    none: [TIMES_EMAIL.none, "Nichts wurde gebucht: {other} passt keine deiner Zeiten."],
    noneCall: [TIMES_EMAIL.noneCall, "Dein Gespräch bleibt, wie es ist: {other} passt keine deiner Zeiten."],
    takenBackSubject: [TIMES_EMAIL.takenBackSubject, "Vorschlag zurückgezogen: {other}"],
    takenBack: [TIMES_EMAIL.takenBack, "Nichts wurde gebucht. {other} hat die Zeiten zurückgezogen. Auf der Seite kannst du nach einer anderen Zeit fragen."],
    takenBackCall: [TIMES_EMAIL.takenBackCall, "Dein Gespräch bleibt, wie es ist. {other} hat die Zeiten zurückgezogen."],
    movedSubject: [TIMES_EMAIL.movedSubject, "Neu am {when}: dein Gespräch mit {other}"],
    movedWas: [TIMES_EMAIL.movedWas, "Vorher: {was}."],
    ranOutSubject: [TIMES_EMAIL.ranOutSubject, "Keine neue Zeit von {other}"],
    ranOut: [TIMES_EMAIL.ranOut, "Dein Gespräch bleibt am {when}: {other} hat keine deiner Zeiten gewählt."],
    yourHostFirst: [TIMES_EMAIL.yourHostFirst, "Deine Gastgeberin"],
    yourCustomerFirst: [TIMES_EMAIL.yourCustomerFirst, "Dein Kunde"],
  }),
  terms: translated(TIMES_EMAIL_TERMS, {
    keptRule: [TIMES_EMAIL_TERMS.keptRule, "Zum üblichen Preis von {host} ist das Gespräch sofort fest, wenn du buchst. Niemand sonst kann {host} um diese Zeit bitten."],
    proposedUntil: [TIMES_EMAIL_TERMS.proposedUntil, "Bis {until} bleibt sie für dich frei."],
    requestEnded: [TIMES_EMAIL_TERMS.requestEnded, "Nichts wurde reserviert oder abgebucht, und gespeicherte Kartendaten sind gelöscht. Deine Anfrage für {oldWhen} ist beendet."],
    requestEndedCardStays: [TIMES_EMAIL_TERMS.requestEndedCardStays, "Nichts wurde reserviert oder abgebucht. Deine Anfrage für {oldWhen} ist beendet."],
    proposedRule: [TIMES_EMAIL_TERMS.proposedRule, "Zum üblichen Preis von {host} ist das Gespräch sofort fest, wenn du die neue Zeit buchst."],
    chooseBy: [TIMES_EMAIL_TERMS.chooseBy, "Bis {until} kannst du wählen."],
    staysMeanwhile: [TIMES_EMAIL_TERMS.staysMeanwhile, "Solange bleibt das Gespräch am {now}."],
    heldAgain: [TIMES_EMAIL_TERMS.heldAgain, "{amount} wird 2 Tage vor der neuen Zeit wieder reserviert. Die früheren {amount} können einige Tage als vorgemerkt erscheinen und werden nicht abgebucht."],
  }),
  hostPage: translated(HOST_WORDS, { keptTitle: [HOST_WORDS.keptTitle, "Für dich hält {host} eine Zeit frei"] }),
  lengths: translated(LENGTH_WORDS, {
    hours: [LENGTH_WORDS.hours, "{hours, plural, one {# Stunde} other {# Stunden}}"],
    minutes: [LENGTH_WORDS.minutes, "{minutes, plural, one {# Minute} other {# Minuten}}"],
    both: [LENGTH_WORDS.both, "{hours} und {minutes}"],
  }),
  moveTerms: translated(MOVE_TERMS_WORDS, { same: [MOVE_TERMS_WORDS.same, "Alles andere bleibt gleich."] }),
};

describe("the same messages for a German receiver, caused by someone who reads English", () => {
  // His time zone is his own too: Berlin, whatever the host's calendar runs on.
  const BERLIN = { timeZone: "Europe/Berlin" };
  const said = timesEmailWith(BERLIN, GERMAN);
  const [start, old, until] = [START, OLD, UNTIL].map((moment) => momentWritten(BERLIN, "de", moment));

  it("a moment is written the German way, in his time zone", () => {
    expect(start).not.toBe(whenFor(BERLIN, START));
    expect(start).toContain("Dezember");
    expect(start).toMatch(/\b4\. Dezember\b/);
    expect(whenFor(BERLIN, START)).toContain("December 4");
  });

  it("a kept time, removed, and one proposed time: every sentence German, each thing where the translator put it", () => {
    expect(said.kept({ host: "Maria", startsAt: START, minutes: 45 })).toEqual({
      subject: "Für dich hält Maria eine Zeit frei",
      text: `Für 45 Minuten am ${start}: Maria hält eine Zeit für ein Gespräch mit dir frei.\n\nZum üblichen Preis von Maria ist das Gespräch sofort fest, wenn du buchst. Niemand sonst kann Maria um diese Zeit bitten. Öffne den Link, um alles zu sehen und zu buchen.`,
    });
    expect(said.removed({ host: "Maria", startsAt: START, minutes: 90 })).toEqual({ subject: "Die Zeit bei Maria ist nicht mehr für dich reserviert", text: `Nichts wurde gebucht. ${start} (1 Stunde und 30 Minuten) hält Maria nicht mehr für dich frei.` });
    const proposed = said.proposed({ host: "Maria", oldStartsAt: OLD, startsAt: START, minutes: 60, until: UNTIL, cardStays: false });
    expect(proposed.subject).toBe("Neuer Vorschlag von Maria");
    expect(proposed.text).toBe(
      `Statt ${old} hält Maria dir ${start} frei, für 1 Stunde. Bis ${until} bleibt sie für dich frei.\n\nNichts wurde reserviert oder abgebucht, und gespeicherte Kartendaten sind gelöscht. Deine Anfrage für ${old} ist beendet. Zum üblichen Preis von Maria ist das Gespräch sofort fest, wenn du die neue Zeit buchst. Öffne den Link, um alles zu sehen und zu buchen. Passt es nicht, frag Maria nach einer anderen Zeit.`,
    );
    expect(said.proposed({ host: "Maria", oldStartsAt: OLD, startsAt: START, minutes: 60, until: UNTIL, cardStays: true }).text).toContain(`\n\nNichts wurde reserviert oder abgebucht. Deine Anfrage für ${old} ist beendet. Zum üblichen Preis`);
    for (const one of [said.kept({ host: "Maria", startsAt: START, minutes: 45 }), proposed]) expect(`${one.subject} ${one.text}`).not.toMatch(/has kept|Nobody else|Open the link|minutes|hour|December|EST|cannot do|Your request/);
  });

  it("proposed times, an invitation and times for a booked call", () => {
    expect(said.sent({ host: "Maya", minutes: 30, until: UNTIL, invitation: false })).toEqual({ subject: "Dein Gespräch von 30 Minuten: Maya schlägt eine andere Zeit vor", text: `Bis ${until} kannst du wählen.` });
    expect(said.sent({ host: "Maya", minutes: 1, until: UNTIL, invitation: true })).toEqual({ subject: "Einladung von Maya zu 1 Minute Gespräch", text: `Bis ${until} kannst du wählen.` });
    expect(said.sentForCall({ from: "Sam", role: "customer", minutes: 45, until: UNTIL, callStartsAt: START })).toEqual({ subject: "Dein Gespräch von 45 Minuten: Sam schlägt eine andere Zeit vor", text: `Bis ${until} kannst du wählen. Solange bleibt das Gespräch am ${start}.` });
    // A name that cannot be read: the stand-in, in the language of the sentence it stands in.
    expect(said.sentForCall({ from: null, role: "host", minutes: 45, until: UNTIL, callStartsAt: START }).subject).toBe("Dein Gespräch von 45 Minuten: Deine Gastgeberin schlägt eine andere Zeit vor");
    expect(said.sentForCall({ from: undefined, role: "customer", minutes: 45, until: UNTIL, callStartsAt: START }).subject).toBe("Dein Gespräch von 45 Minuten: Dein Kunde schlägt eine andere Zeit vor");
  });

  it("a proposal that ended, a call that moved, and one nobody chose for", () => {
    expect(said.ended({ other: "Sam", how: "none", about: "request" })).toEqual({ subject: "Keine der Zeiten passt für Sam", text: "Nichts wurde gebucht: Sam passt keine deiner Zeiten." });
    expect(said.ended({ other: "Sam", how: "none", about: "call" })).toEqual({ subject: "Keine der Zeiten passt für Sam", text: "Dein Gespräch bleibt, wie es ist: Sam passt keine deiner Zeiten." });
    expect(said.ended({ other: "Maya", how: "taken_back", about: "request" })).toEqual({ subject: "Vorschlag zurückgezogen: Maya", text: "Nichts wurde gebucht. Maya hat die Zeiten zurückgezogen. Auf der Seite kannst du nach einer anderen Zeit fragen." });
    expect(said.ended({ other: "Maya", how: "taken_back", about: "call" })).toEqual({ subject: "Vorschlag zurückgezogen: Maya", text: "Dein Gespräch bleibt, wie es ist. Maya hat die Zeiten zurückgezogen." });
    expect(said.moved({ other: "Maya", movedTo: START, movedFrom: OLD, heldAmount: null })).toEqual({ subject: `Neu am ${start}: dein Gespräch mit Maya`, text: `Vorher: ${old}. Alles andere bleibt gleich.` });
    // The amount stays as it is written everywhere.
    expect(said.moved({ other: "Maya", movedTo: START, movedFrom: OLD, heldAmount: "$50.00" }).text).toBe(
      `Vorher: ${old}. Alles andere bleibt gleich. $50.00 wird 2 Tage vor der neuen Zeit wieder reserviert. Die früheren $50.00 können einige Tage als vorgemerkt erscheinen und werden nicht abgebucht.`,
    );
    expect(said.moved({ other: { said: "deiner Gastgeberin", english: "your host" }, movedTo: START, movedFrom: OLD, heldAmount: null }).subject).toBe(`Neu am ${start}: dein Gespräch mit deiner Gastgeberin`);
    expect(said.ranOut({ other: "Sam", callStartsAt: START })).toEqual({ subject: "Keine neue Zeit von Sam", text: `Dein Gespräch bleibt am ${start}: Sam hat keine deiner Zeiten gewählt.` });
  });

  it("a sentence that still waits for its translation is English whole: the moment, the length and the stand-in inside it too", () => {
    // Only the lengths, the stand-ins and one sentence are translated; everything else waits.
    const half: TimesEmailSet = {
      ...GERMAN,
      words: translated(TIMES_EMAIL, { removed: [TIMES_EMAIL.removed, "Nichts wurde gebucht. {when} ({length}) hält {host} nicht mehr für dich frei."], yourHostFirst: [TIMES_EMAIL.yourHostFirst, "Deine Gastgeberin"] }),
      terms: translated(TIMES_EMAIL_TERMS, {}),
      hostPage: translated(HOST_WORDS, {}),
      moveTerms: translated(MOVE_TERMS_WORDS, {}),
    };
    const waiting = timesEmailWith(BERLIN, half);
    const english = timesEmailFor(BERLIN, "en");
    // The one translated sentence is German, with a German moment and length.
    expect(waiting.removed({ host: "Maria", startsAt: START, minutes: 60 }).text).toBe(`Nichts wurde gebucht. ${start} (1 Stunde) hält Maria nicht mehr für dich frei.`);
    // Every other message is English to the letter, still in HIS time zone: no German day, no "Stunde", no "Deine Gastgeberin".
    expect(waiting.kept({ host: "Maria", startsAt: START, minutes: 60 })).toEqual(english.kept({ host: "Maria", startsAt: START, minutes: 60 }));
    expect(waiting.kept({ host: "Maria", startsAt: START, minutes: 60 }).text).toContain("Friday, December 4 at 2:00 AM GMT+1, for 1 hour.");
    expect(waiting.proposed({ host: "Maria", oldStartsAt: OLD, startsAt: START, minutes: 90, until: UNTIL, cardStays: false })).toEqual(english.proposed({ host: "Maria", oldStartsAt: OLD, startsAt: START, minutes: 90, until: UNTIL, cardStays: false }));
    expect(waiting.sentForCall({ from: null, role: "host", minutes: 45, until: UNTIL, callStartsAt: START })).toEqual(english.sentForCall({ from: null, role: "host", minutes: 45, until: UNTIL, callStartsAt: START }));
    expect(waiting.moved({ other: { said: "deiner Gastgeberin", english: "your host" }, movedTo: START, movedFrom: OLD, heldAmount: "$50.00" })).toEqual(english.moved({ other: namelessOther("host", "en"), movedTo: START, movedFrom: OLD, heldAmount: "$50.00" }));
    expect(waiting.ranOut({ other: "Sam", callStartsAt: START })).toEqual(english.ranOut({ other: "Sam", callStartsAt: START }));
    // A test server that marks what waits shows each sentence between its marks, English inside.
    const marked = timesEmailWith(BERLIN, { ...GERMAN, words: translated(TIMES_EMAIL, {}, true), terms: translated(TIMES_EMAIL_TERMS, {}, true), moveTerms: translated(MOVE_TERMS_WORDS, {}, true) });
    expect(marked.ranOut({ other: "Sam", callStartsAt: START }).text).toBe(shownWaiting(english.ranOut({ other: "Sam", callStartsAt: START }).text));
    expect(marked.moved({ other: "Maya", movedTo: START, movedFrom: OLD, heldAmount: null }).text).toBe(`‹It was at ${whenFor(BERLIN, OLD)}.› ‹Everything else stays the same.›`);
  });

  it("a translation made from an older English sentence is not used", () => {
    const stale = timesEmailIn({ ...ENGLISH_TIMES_EMAIL, language: "de", words: translated(TIMES_EMAIL, { ranOutSubject: ["{other} chose no other time", "Keine neue Zeit von {other}"] }) });
    expect(stale.ranOutSubject("Sam")).toBe("Sam did not choose another time");
  });

  it("the real words of a language with no translation of these areas yet write English, in the receiver's time zone", () => {
    const real = timesEmailFor(BERLIN, "de");
    const english = timesEmailFor(BERLIN, "en");
    expect(real.kept({ host: "Maria", startsAt: START, minutes: 45 })).toEqual(english.kept({ host: "Maria", startsAt: START, minutes: 45 }));
    expect(real.moved({ other: namelessOther("host", "de"), movedTo: START, movedFrom: OLD, heldAmount: "$50.00" })).toEqual(english.moved({ other: namelessOther("host", "en"), movedTo: START, movedFrom: OLD, heldAmount: "$50.00" }));
  });
});

describe("the two areas of these messages", () => {
  it("are listed, hold sentences only, and are read by their names", () => {
    expect(AREAS["times-email"]).toBe(TIMES_EMAIL);
    expect(AREAS["times-email-terms"]).toBe(TIMES_EMAIL_TERMS);
    expect(words("en", "times-email")).toBe(TIMES_EMAIL);
    expect(sentencesOf(TIMES_EMAIL)).toHaveLength(Object.keys(TIMES_EMAIL).length);
    expect(sentencesOf(TIMES_EMAIL_TERMS)).toHaveLength(Object.keys(TIMES_EMAIL_TERMS).length);
    expect(sentencesOf(TIMES_EMAIL).length + sentencesOf(TIMES_EMAIL_TERMS).length).toBe(29);
  });

  it("what tells about money, a deadline or a rule is in the area a round of translating can leave out, and only there", () => {
    const terms = Object.values(TIMES_EMAIL_TERMS).join("\n");
    for (const english of ["usual price", "It is kept for you until", "Nothing was held or charged", "card details", "Choose by", "Until you choose", "It will not be charged", "held again 2 days"]) expect(terms, english).toContain(english);
    const ordinary = Object.values(TIMES_EMAIL).join("\n");
    for (const english of ["price", "held", "charged", "card", "Choose by", "until", "bank"]) expect(ordinary, english).not.toContain(english);
  });

  it("no sentence stands twice: what a screen already says is read from its own area", () => {
    const mine = [...Object.values(TIMES_EMAIL), ...Object.values(TIMES_EMAIL_TERMS)];
    expect(new Set(mine).size).toBe(mine.length);
    for (const elsewhere of [HOST_WORDS.keptTitle, MOVE_TERMS_WORDS.same, AREAS.membership.yourHost, AREAS["delete-account"].yourCustomer]) expect(mine).not.toContain(elsewhere);
    // And no other area holds one of these.
    const others = Object.entries(AREAS).filter(([name]) => name !== "times-email" && name !== "times-email-terms");
    for (const [name, area] of others) {
      const theirs = new Set(sentencesOf(area).map((one) => one.english));
      for (const sentence of mine) expect(theirs.has(sentence), `${name}: ${sentence}`).toBe(false);
    }
  });

  it("the phone apps do not carry them: an email is written by the server", () => {
    const bundled = read("mobile/src/lib/words.ts");
    expect(bundled).not.toContain("times-email");
    expect(bundled).not.toContain("TIMES_EMAIL");
  });
});

describe("the steps write for the RECEIVER: their language is read beside their time zone", () => {
  it("keeping, removing and proposing one time", () => {
    const step = read("src/lib/booking/kept-times.ts");
    expect(step.match(/timeZone: schema\.user\.timeZone, language: schema\.user\.language/g)).toHaveLength(2);
    expect(step.match(/const language = await receiverLanguages\(tx\)\.of\(to\);/g)).toHaveLength(2);
    expect(step.match(/timesEmailFor\(to, language\)/g)).toHaveLength(2);
    // Each message is handed to `tell` with that language, for the email's own two lines.
    expect(step.match(/await tell\(tx, \{ to, key: .*, language \}\);/g)).toHaveLength(2);
    expect(step).not.toMatch(/KEPT_WORDS|whenFor\(|viewerLanguage/);
  });

  it("proposing every time that works, inviting, and ending a proposal", () => {
    const step = read("src/lib/booking/proposals.ts");
    expect(step.match(/timeZone: schema\.user\.timeZone, language: schema\.user\.language/g)).toHaveLength(2);
    expect(step.match(/const language = await receiverLanguages\(tx\)\.of\(to\);/g)).toHaveLength(2);
    expect(step.match(/timesEmailFor\(to, language\)/g)).toHaveLength(2);
    expect(step.match(/await tell\(tx, \{ to, key, .*, language \}\);|^ +language,\n +\}\);/gm)).toHaveLength(2);
    expect(step).not.toMatch(/PROPOSAL_WORDS|MOVE_WORDS|INVITE_WORDS|whenFor\(|viewerLanguage/);
  });

  it("proposing for a booked call, the move itself (each of the two in their own language), and the helper's round", () => {
    const step = read("src/lib/booking/move-call.ts");
    // Four reads of a receiver: the one who chooses, the two people of a moved call, the one who proposed.
    expect(step.match(/timeZone: schema\.user\.timeZone, language: schema\.user\.language/g)).toHaveLength(4);
    expect(step.match(/const language = await receiverLanguages\(tx\)\.of\(to\);/g)).toHaveLength(2);
    expect(step).toContain("const languages = receiverLanguages(tx);");
    expect(step).toContain("const language = await languages.of(to);");
    expect(step.match(/timesEmailFor\(to, language\)/g)).toHaveLength(3);
    expect(step.match(/await tell\(tx, \{ to, key, .*, language \}\);|^ +language,\n +\}\);/gm)).toHaveLength(3);
    // No English is written here any more, and no stand-in for a name: those are the areas' sentences.
    expect(step).not.toMatch(/PROPOSAL_WORDS|MOVE_WORDS|whenFor\(|viewerLanguage|\?\? "\w/);
    // The helper has no reader of its own: nothing here asks for one.
    expect(step).not.toContain("receiverLanguages()");
  });

  it("a host's own words under a message from the app are drawn in the language of the one looking", () => {
    const notes = read("src/lib/booking/host-notes.ts");
    expect(notes).toContain('hostWroteSaid(words(language, "host-requests"), hostName, note, language)');
    expect(notes).not.toContain("HOST_NOTE_WORDS");
    expect(read("src/app/messages/page.tsx")).toContain("await hostNotesFor(user.id, messages, language)");
    expect(read("src/lib/app-door/connect-messages.ts")).toContain("await hostNotesFor(person.id, messages, language)");
  });
});
