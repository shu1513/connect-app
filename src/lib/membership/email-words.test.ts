import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

// Nothing is read from the database here: the file that writes a moment for a receiver lives beside code that opens it.
vi.mock("@/db", async () => ({ db: {}, schema: await vi.importActual("@/db/schema") }));

import { EMAIL_FRAME, emailFrameIn } from "@/lib/email-frame-words";
import { APP_NAME } from "@/lib/home/app-name";
import { LENGTH_WORDS } from "@/lib/home/length-words";
import { say } from "@/lib/home/say";
import { sentencesOf, translated } from "@/lib/home/translated";
import { faultsOfEnglish } from "@/lib/home/translation-rules";
import { OLD_WORDS, oldSentencesOf, PAUSE_REASONS, type ReminderFacts } from "@/lib/notifications/membership-reminder-facts";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { AREAS, words } from "@/words/areas";
import { membershipEmailSetIn, membershipEmailsIn } from "./email-said";
import { MEMBERSHIP_EMAIL, MEMBERSHIP_EMAIL_TERMS } from "./email-sentences";
import { ENGLISH_MEMBERSHIP_EMAILS, membershipEmails, type MembershipEmailSet } from "./email-words";
import { MEMBER_TERMS, MEMBERSHIP_WORDS } from "./member-sentences";
import { HOST_CANCELLED_REASON, MEMBERSHIP_REASONS } from "./reason-words";

const W = MEMBERSHIP_EMAIL;
const T = MEMBERSHIP_EMAIL_TERMS;

/** The member reads in Berlin, so a German moment is easy to tell from an American one. */
const SAM = { name: "Sam Park", timeZone: "Europe/Berlin" };
const MAYA = { name: "Maya L.", timeZone: "America/Los_Angeles" };
const ENDS = new Date("2026-12-12T15:30:00Z");
const LATER = new Date("2027-01-05T02:15:00Z");
const PAGE = "https://x.test/memberships/m1";
const HOST_PAGE = "https://x.test/host#membership";

/**
 * Made-up German: sentences in another order, a blank moved to another place. Not every sentence has one, on
 * purpose: a sentence that still waits for its translation must be English whole.
 */
const GERMAN: MembershipEmailSet = {
  words: translated(W, {
    yourMembership: [W.yourMembership, "{url} ist die Seite deiner Mitgliedschaft."],
    pausedSubject: [W.pausedSubject, "Pausiert: deine Mitgliedschaft bei {host}"],
    pausedHostSubject: [W.pausedHostSubject, "Pausiert: die Mitgliedschaft von {member}"],
    "pausedMember.cancel_now": [W.pausedMember.cancel_now, "Weil du gekündigt hast, ist deine Mitgliedschaft bei {host} pausiert."],
    "pausedHost.cancel_now": [W.pausedHost.cancel_now, "Weil {member} gekündigt hat, ist die Mitgliedschaft bei dir pausiert."],
    "pausedHost.hold_lost": [W.pausedHost.hold_lost, "Die Bank von {member} hat die Reservierung vor der Zahlung freigegeben, deshalb ist die Mitgliedschaft bei dir pausiert."],
    pausedHostStays: [W.pausedHostStays, "Wenn du das nicht möchtest, beende die Mitgliedschaft dort. Sonst bleibt sie pausiert in deiner Liste."],
    endedSubject: [W.endedSubject, "Beendet: deine Mitgliedschaft bei {host}"],
    endedMember: [W.endedMember, "Grund: {reason}. Deine Mitgliedschaft bei {host} ist beendet."],
    endedHostSubject: [W.endedHostSubject, "Beendet: die Mitgliedschaft von {member}"],
    endedHostNoReason: [W.endedHostNoReason, "Es ging nicht weiter: die Mitgliedschaft von {member} bei dir ist beendet."],
    inviteOverHostSubject: [W.inviteOverHostSubject, "Abgelaufen: deine Einladung an {member}"],
    inviteOverHost: [W.inviteOverHost, "Unter „{page}“ kannst du {member} wieder einladen: die Einladung ist nach 24 Stunden abgelaufen."],
    reminderAnswerHere: [W.reminderAnswerHere, "{url} ← hier antworten"],
  }),
  terms: translated(T, {
    receiptSubject: [T.receiptSubject, "{amount} für diesen Monat: deine Mitgliedschaft bei {host}"],
    receiptMonth: [T.receiptMonth, "Bis {when} läuft der neue Monat bei {host}, mit {time} Gesprächszeit. Ungenutzte Zeit verfällt dann."],
    receiptHeld: [T.receiptHeld, "Spätestens am {when} werden {amount} abgebucht; jetzt sind sie nur reserviert."],
    receiptCancel: [T.receiptCancel, "Kündigst du vorher, wird nichts abgebucht."],
    pausedCancelNow: [T.pausedCancelNow, "Für diesen Monat wurde nichts abgebucht."],
    pausedResumeAnew: [T.pausedResumeAnew, "Beim Fortsetzen gilt, was {host} dann anbietet."],
    payBackSubject: [T.payBackSubject, "Auf deine Karte zurückgezahlt: {amount}"],
    payBack: [T.payBack, "Von deiner Mitgliedschaft bei {host} wurden {amount} auf deine Karte zurückgezahlt."],
    stoppedByMemberSubject: [T.stoppedByMemberSubject, "Am letzten Tag des bezahlten Monats endet deine Mitgliedschaft bei {host}"],
    stoppedChangeMind: [T.stoppedChangeMind, "Mit „{button}“ schaltest du sie bis dahin wieder ein."],
    backMemberDeclined: [T.backMemberDeclined, "Zur kleineren Zeit von {host} hast du „{button}“ gesagt. Deshalb pausiert sie trotzdem, bis {host} wieder Platz hat."],
    "reminderSubject.renewal": [T.reminderSubject.renewal, "Bald verlängert sich deine Mitgliedschaft bei {host}"],
    "reminderSubject.pause": [T.reminderSubject.pause, "Am Monatsende pausiert deine Mitgliedschaft bei {host}"],
    reminderEnds: [T.reminderEnds, "Du hast noch {time}. Dein Monat bei {host} endet am {when}."],
    reminderRenewal: [T.reminderRenewal, "Am {when} werden {amount} für {time} fällig. Zuerst wird der Betrag nur reserviert."],
    reminderCancelHere: [T.reminderCancelHere, "Vorher kündigen: {url} („{button}“)"],
    "reminderPaused.said_no_to_offer": [T.reminderPaused.said_no_to_offer, "Weil du „{button}“ zur kleineren Zeit gesagt hast, pausiert sie dann."],
  }),
  frame: emailFrameIn(translated(EMAIL_FRAME, { hi: [EMAIL_FRAME.hi, "Hallo {name},"] }), "de"),
  reasons: translated(MEMBERSHIP_REASONS, {
    "ended.accountClosed": [MEMBERSHIP_REASONS.ended.accountClosed, "eines der beiden Konten wurde geschlossen"],
    "payBack.hostCancelled": [MEMBERSHIP_REASONS.payBack.hostCancelled, "Die Buchung wurde von {host} storniert."],
  }),
  lengths: translated(LENGTH_WORDS, {
    hours: [LENGTH_WORDS.hours, "{hours, plural, one {# Stunde} other {# Stunden}}"],
    minutes: [LENGTH_WORDS.minutes, "{minutes, plural, one {# Minute} other {# Minuten}}"],
    both: [LENGTH_WORDS.both, "{hours} und {minutes}"],
  }),
  membership: translated(MEMBERSHIP_WORDS, {
    inviteTitle: [MEMBERSHIP_WORDS.inviteTitle, "{host} lädt dich in den inneren Kreis ein"],
    pausedCanBook: [MEMBERSHIP_WORDS.pausedCanBook, "{host} kannst du weiter wie jeder Kunde buchen."],
    keepButton: [MEMBERSHIP_WORDS.keepButton, "Mitgliedschaft behalten"],
    cancelTitle: [MEMBERSHIP_WORDS.cancelTitle, "Mitgliedschaft kündigen"],
    noThanks: [MEMBERSHIP_WORDS.noThanks, "Nein danke"],
    yourHost: [MEMBERSHIP_WORDS.yourHost, "deine Gastgeberin"],
  }),
  memberTerms: translated(MEMBER_TERMS, { nothingCharged: [MEMBER_TERMS.nothingCharged, "Es wurde nichts abgebucht."] }),
  contacts: "Menschen, mit denen ich gesprochen habe",
};
const german = membershipEmails(GERMAN, "de");
const english = membershipEmails(ENGLISH_MEMBERSHIP_EMAILS, "en");

describe("the two areas of the emails about a membership", () => {
  it("are areas of the server's list, and every English sentence is sound", () => {
    expect(AREAS["membership-email"]).toBe(MEMBERSHIP_EMAIL);
    expect(AREAS["membership-email-terms"]).toBe(MEMBERSHIP_EMAIL_TERMS);
    expect(words("en", "membership-email")).toBe(MEMBERSHIP_EMAIL);
    expect([sentencesOf(W).length, sentencesOf(T).length]).toEqual([63, 115]);
    for (const { name, english: sentence } of [...sentencesOf(W), ...sentencesOf(T)]) expect(faultsOfEnglish(sentence), name).toEqual([]);
  });

  it("no sentence stands twice, in these two or in any other area", () => {
    const mine = [...sentencesOf(W), ...sentencesOf(T)].map(({ english: sentence }) => sentence);
    expect(new Set(mine).size).toBe(mine.length);
    const others = new Set(Object.entries(AREAS).flatMap(([area, object]) => (area.startsWith("membership-email") ? [] : sentencesOf(object).map(({ english: sentence }) => sentence))));
    for (const sentence of mine) expect(others.has(sentence), sentence).toBe(false);
  });

  it("the phone apps do not carry them, and no file of the apps' door reads them", () => {
    expect(readFileSync(path.join(process.cwd(), "mobile", "src", "lib", "words.ts"), "utf8")).not.toMatch(/membership-email|email-sentences/);
    const door = path.join(process.cwd(), "src", "lib", "app-door");
    for (const file of readdirSync(door).filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"))) expect(readFileSync(path.join(door, file), "utf8"), file).not.toMatch(/membership-email|email-sentences|email-words|email-said/);
  });

  it("nothing in them is about a project, a contribution, a diary or a tip", () => {
    for (const { name, english: sentence } of [...sentencesOf(W), ...sentencesOf(T)]) expect(sentence, name).not.toMatch(/project|contribut|diary|\btips?\b|gift/i);
  });

  it("the host's sentence about a pause is the member's with \"they\" and \"their\": what the code made by swapping English words until plans/171, part 5", () => {
    const because = (sentence: string) => sentence.slice(sentence.indexOf("because ") + "because ".length, -1);
    const hosts = W.pausedHost as Record<string, string>;
    const members = W.pausedMember as Record<string, string>;
    for (const reason of Object.keys(hosts)) {
      // (No room in her hours is said by whose availability it is: "{host}'s" to the member, "your" to her. The founder's words, 29 December 2026.)
      if (reason === "no_room") {
        expect([members.no_room, hosts.no_room]).toEqual(["Your membership with {host} is paused because of {host}'s availability.", "{member}'s membership with you is paused because of your availability."]);
        continue;
      }
      // The three swaps emails.ts made on the member's words, each once.
      const swapped = because(members[reason]).replace("you cancelled it", "they cancelled it").replace("your bank", "their bank").replace("your card", "their card");
      expect(hosts[reason], reason).toBe(`{member}'s membership with you is paused, because ${swapped}.`);
    }
    // One for every reason the member has, but for her own pause for missed calls: she is never written to about that one here.
    expect(Object.keys(hosts).sort()).toEqual(Object.keys(members).filter((reason) => reason !== "host_calls").sort());
    expect(hosts.cancel_now).toBe("{member}'s membership with you is paused, because they cancelled it.");
    expect(hosts.hold_lost).toBe("{member}'s membership with you is paused, because their bank released the hold on their card before the payment was taken.");
  });

  it("the English of the reminder's sentences is the English an old reminder is asked by (OLD_WORDS, which never changes)", () => {
    // (A reminder that was already in the outbox when its facts began to be kept is asked by its English words:
    // src/lib/notifications/membership-reminder-facts.ts. Those words stay as they are for good; the sentences here
    // are what a reminder says today. In English the two are the same, so nothing queued at a deploy is dropped.)
    for (const kind of ["renewal", "offer", "pause"] as const) expect(T.reminderSubject[kind]).toBe(`Your membership with {host}${OLD_WORDS.subjectEnd[kind]}`);
    expect([T.reminderUnusedExpires, T.reminderUnusedGoesBack]).toEqual([OLD_WORDS.unusedExpires, OLD_WORDS.unusedGoesBack]);
    expect(Object.keys(T.reminderPaused).sort()).toEqual([...PAUSE_REASONS].sort());
    for (const reason of PAUSE_REASONS) expect(say(T.reminderPaused[reason], { button: MEMBERSHIP_WORDS.noThanks }, "en"), reason).toBe(`Your membership is paused then, because ${OLD_WORDS.pausedBecause[reason]}.`);
    // And a whole English reminder holds every sentence the old way looks for, for each kind and each reason.
    const all: ReminderFacts[] = [
      { kind: "renewal", totalCents: 6000, minutes: 120, goesBack: false },
      { kind: "renewal", totalCents: 4500, minutes: 90, goesBack: true },
      { kind: "offer", offeredMinutes: 30, offeredTotalCents: 3000, offerId: "of_1", goesBack: false },
      ...PAUSE_REASONS.map((reason) => ({ kind: "pause", reason, goesBack: false }) as const),
    ];
    for (const facts of all) {
      const said = english.reminder(SAM, { host: "Maya", facts, endsAt: ENDS, minutesLeft: 45, exception: false, page: PAGE });
      expect(said.subject.endsWith(OLD_WORDS.subjectEnd[facts.kind])).toBe(true);
      expect(said.text).toContain(facts.goesBack ? OLD_WORDS.unusedGoesBack : OLD_WORDS.unusedExpires);
      for (const sentence of oldSentencesOf(facts)) expect(said.text, sentence).toContain(sentence);
    }
  });

  it("the server's reader gives the English emails for English, and for a language with nothing translated yet", () => {
    const given = { host: "Maya", totalCents: 6000, minutes: 90, endsAt: ENDS, takenBy: LATER, page: PAGE };
    expect(membershipEmailsIn("en").receipt(SAM, given)).toEqual(english.receipt(SAM, given));
    expect(membershipEmailSetIn("en").terms).toBe(MEMBERSHIP_EMAIL_TERMS);
    expect(membershipEmailSetIn("en").membership).toBe(MEMBERSHIP_WORDS);
  });
});

describe("an email about a membership for a German receiver (made-up translations, in another order)", () => {
  it("the receipt: every paragraph is the German one, with the time, the day and the amount where the translator put them", () => {
    expect(german.receipt(SAM, { host: "Maya", totalCents: 6000, minutes: 90, endsAt: ENDS, takenBy: LATER, page: PAGE })).toEqual({
      subject: "$60.00 für diesen Monat: deine Mitgliedschaft bei Maya",
      text: `Hallo Sam Park,\n\nBis Samstag, 12. Dezember um 16:30 MEZ läuft der neue Monat bei Maya, mit 1 Stunde und 30 Minuten Gesprächszeit. Ungenutzte Zeit verfällt dann.\n\nSpätestens am Dienstag, 5. Januar um 03:15 MEZ werden $60.00 abgebucht; jetzt sind sie nur reserviert.\n\nKündigst du vorher, wird nichts abgebucht.\n\n${PAGE} ist die Seite deiner Mitgliedschaft.\n`,
    });
    // The same email for an English receiver in the same place: to the letter what it always was.
    expect(english.receipt(SAM, { host: "Maya", totalCents: 6000, minutes: 90, endsAt: ENDS, takenBy: LATER, page: PAGE })).toEqual({
      subject: "Your membership with Maya: $60.00 for this month",
      text: `Hi Sam Park,\n\nA new month of your membership with Maya has started. It gives you 1 hour 30 minutes of talk time and runs until Saturday, December 12 at 4:30 PM GMT+1. Time you have not used by then expires.\n\n$60.00 is held on your card now. It is taken when you make your first booking of this month, or on Tuesday, January 5 at 3:15 AM GMT+1, whichever comes first.\n\nIf you cancel before it is taken, nothing is charged.\n\nYour membership: ${PAGE}\n`,
    });
  });

  it("paused, to the member and to the host: each has a whole sentence of their own for the reason; a sentence that still waits is English whole", () => {
    expect(german.pausedMember(SAM, { host: "Maya", reason: "cancel_now", page: PAGE })).toEqual({
      subject: "Pausiert: deine Mitgliedschaft bei Maya",
      // The second sentence of the second paragraph has no translation yet: English. The page's own sentence ("You can still book …") is read from the page's area.
      text: `Hallo Sam Park,\n\nWeil du gekündigt hast, ist deine Mitgliedschaft bei Maya pausiert.\n\nFür diesen Monat wurde nichts abgebucht. Nothing is charged while it is paused, and you have no membership time. Maya kannst du weiter wie jeder Kunde buchen. Beim Fortsetzen gilt, was Maya dann anbietet.\n\n${PAGE} ist die Seite deiner Mitgliedschaft.\n`,
    });
    expect(german.pausedHost(MAYA, { member: "Sam", reason: "cancel_now", hostPage: HOST_PAGE })).toEqual({
      subject: "Pausiert: die Mitgliedschaft von Sam",
      text: `Hallo Maya L.,\n\nWeil Sam gekündigt hat, ist die Mitgliedschaft bei dir pausiert.\n\nWenn du das nicht möchtest, beende die Mitgliedschaft dort. Sonst bleibt sie pausiert in deiner Liste.\n\n${HOST_PAGE}\n`,
    });
    // "their bank", "their card": a sentence of the host's own, never the member's with words swapped.
    expect(german.pausedHost(MAYA, { member: "Sam", reason: "hold_lost", hostPage: HOST_PAGE }).text).toContain("Die Bank von Sam hat die Reservierung vor der Zahlung freigegeben, deshalb ist die Mitgliedschaft bei dir pausiert.");
    // A reason with no German sentence yet, and one the app does not know at all.
    expect(german.pausedMember(SAM, { host: "Maya", reason: "payment", page: PAGE }).text).toContain("\n\nYour membership with Maya is paused, because the monthly payment did not go through.\n\n");
    expect(german.pausedMember(SAM, { host: "Maya", reason: "toString", page: PAGE }).text).toContain("\n\nYour membership with Maya is paused, because it could not go on.\n\n");
    expect(german.pausedHost(MAYA, { member: "Sam", reason: "something_new", hostPage: HOST_PAGE }).text).toContain("\n\nSam's membership with you is paused, because it could not go on.\n\n");
  });

  it("paused, to a member from before the money of the host's price changed (plans/182, part 11): resuming is said as joining again, never as keeping a price", () => {
    const kept = "at the price you had";
    const anew = "When you resume, you get Tom's membership as it is then.";
    // The host switched the membership off (as a move does): in one money the member keeps their price, and reads so.
    const sameMoney = english.pausedMember(SAM, { host: "Tom", reason: "offer_off", page: PAGE });
    expect(sameMoney.text).toContain(kept);
    expect(english.pausedMember(SAM, { host: "Tom", reason: "offer_off", page: PAGE, anew: false })).toEqual(sameMoney);
    // Across two moneys: the same email, with the one sentence about resuming exchanged.
    const otherMoney = english.pausedMember(SAM, { host: "Tom", reason: "offer_off", page: PAGE, anew: true });
    expect(otherMoney.subject).toBe(sameMoney.subject);
    expect(otherMoney.text).not.toContain(kept);
    expect(otherMoney.text).toBe(sameMoney.text.replace("When you resume, you get Tom's membership time as it is then, at the price you had (or at Tom's member price of that day, if that is lower).", anew));
    for (const reason of ["offer", "host", "no_room", "switch"]) expect(english.pausedMember(SAM, { host: "Tom", reason, page: PAGE, anew: true }).text, reason).toContain(anew);
    // Paused with an account, or because the host is paused for missed calls: the same sentence, and never "the price you had".
    for (const reason of ["account", "host_calls"]) {
      const said = english.pausedMember(SAM, { host: "Tom", reason, page: PAGE, anew: true }).text;
      expect(said, reason).toContain(anew);
      expect(said, reason).not.toMatch(/price you had/);
      expect(english.pausedMember(SAM, { host: "Tom", reason, page: PAGE }).text, reason).toMatch(/price you had/);
    }
    // A pause that was like joining again already reads the same either way.
    expect(english.pausedMember(SAM, { host: "Tom", reason: "payment", page: PAGE, anew: true })).toEqual(english.pausedMember(SAM, { host: "Tom", reason: "payment", page: PAGE }));
  });

  it("\"you can resume\", to such a member (plans/182, part 14): both emails end in the same sentence, never in \"the price you had\"", () => {
    const how = "Your membership is still paused, and no new month starts until you resume it yourself. When you resume, a new month starts, with the time you had, at the price you had (or at Tom's member price of that day, if that is lower). If resuming is not possible at that moment (the host's hours may be full, say), the page tells you why.";
    const joins = "When you resume, you get Tom's membership as it is then.";
    // The same paragraph with its middle sentence exchanged: the two assurances around it stay.
    const anew = `Your membership is still paused, and no new month starts until you resume it yourself. ${joins} If resuming is not possible at that moment (the host's hours may be full, say), the page tells you why.`;
    for (const after of ["account", "host_calls"] as const) {
      // In one money: to the letter what it was, said or not said.
      const sameMoney = english.canResume(SAM, { host: "Tom", after, page: PAGE });
      expect(sameMoney.text, after).toContain(`\n\n${how}\n\n`);
      expect(english.canResume(SAM, { host: "Tom", after, page: PAGE, anew: false }), after).toEqual(sameMoney);
      // Across two moneys: the same email, with the one paragraph about resuming exchanged for the sentence that exists.
      const otherMoney = english.canResume(SAM, { host: "Tom", after, page: PAGE, anew: true });
      expect(otherMoney.subject, after).toBe(sameMoney.subject);
      expect(otherMoney.text, after).toBe(sameMoney.text.replace(how, anew));
      expect(otherMoney.text, after).not.toMatch(/price you had|time you had/);
      // The pause email of the same member ends in the same sentence.
      expect(english.pausedMember(SAM, { host: "Tom", reason: after, page: PAGE, anew: true }).text, after).toContain(joins);
    }
  });

  it("switched off with a move that changed the money: the same email without the sentence about keeping the membership", () => {
    const usual = english.offerOff(SAM, { host: "Tom", endsAt: ENDS, page: PAGE });
    const keep = 'If Tom switches the membership on again before then, you can keep yours with "Keep my membership". After that day you can resume it whenever it is offered again and there is room.';
    expect(usual.text).toContain(`\n\n${keep}\n\n`);
    expect(english.offerOff(SAM, { host: "Tom", endsAt: ENDS, page: PAGE, noKeep: false })).toEqual(usual);
    const moved = english.offerOff(SAM, { host: "Tom", endsAt: ENDS, page: PAGE, noKeep: true });
    expect(moved.subject).toBe(usual.subject);
    expect(moved.text).toBe(usual.text.replace(`${keep}\n\n`, ""));
    expect(moved.text).not.toMatch(/keep yours/);
  });

  it("ended: the reason the database keeps in English is looked up, in the language of the sentence it stands in", () => {
    const ended = german.endedMember(SAM, { host: "Maya", reason: MEMBERSHIP_REASONS.ended.accountClosed, page: PAGE });
    expect(ended.subject).toBe("Beendet: deine Mitgliedschaft bei Maya");
    expect(ended.text).toBe(`Hallo Sam Park,\n\nGrund: eines der beiden Konten wurde geschlossen. Deine Mitgliedschaft bei Maya ist beendet.\n\n${T.endedNoCharge} ${T.endedPaidBack}\n\n${PAGE}\n`);
    // A reason that has no German sentence yet is said in English; one that the founder typed, as it was typed.
    expect(german.endedMember(SAM, { host: "Maya", reason: MEMBERSHIP_REASONS.ended.cannotGoOn, page: PAGE }).text).toContain("Grund: it can no longer go on. Deine Mitgliedschaft bei Maya ist beendet.");
    expect(german.endedMember(SAM, { host: "Maya", reason: "ended by hand", page: PAGE }).text).toContain("Grund: ended by hand. Deine");
    // While the sentence itself waits in English, the reason inside it is English too, also one that has a German sentence.
    const waiting = membershipEmails({ ...GERMAN, words: translated(W, {}) }, "de");
    expect(waiting.endedMember(SAM, { host: "Maya", reason: MEMBERSHIP_REASONS.ended.accountClosed, page: PAGE }).text).toContain("\n\nYour membership with Maya has ended: one of the two accounts was closed.\n\n");
    // Her own "End membership" is given as no reason (plans/196): "has ended." and, under it, what she wrote for the
    // member, on one line, in quotation marks and signed with her name. Her own copy says no reason either.
    const byHost = MEMBERSHIP_REASONS.ended.byHost;
    expect(english.endedMember(SAM, { host: "Maya", reason: byHost, page: PAGE }).text).toBe(`Hi Sam Park,\n\nYour membership with Maya has ended.\n\n${T.endedNoCharge} ${T.endedPaidBack}\n\n${PAGE}\n`);
    expect(english.endedMember(SAM, { host: "Maya", reason: byHost, hostMessage: "Sam, thank you.\nI am taking a break.", page: PAGE }).text).toBe(`Hi Sam Park,\n\nYour membership with Maya has ended.\n\n\u201cSam, thank you. I am taking a break.\u201d \u2013 Maya\n\n${T.endedNoCharge} ${T.endedPaidBack}\n\n${PAGE}\n`);
    expect(english.endedHost(MAYA, { member: "Sam", reason: byHost, hostPage: HOST_PAGE }).text).toContain("\n\nSam's membership with you has ended.\n\n");
    // Words that came with any other ending are never shown: only her own ending carries them.
    expect(english.endedMember(SAM, { host: "Maya", reason: MEMBERSHIP_REASONS.ended.accountClosed, hostMessage: "x", page: PAGE }).text).not.toContain("\u201c");
    // The note of "Cancel within 14 days" takes the place of what goes back.
    expect(german.endedMember(SAM, { host: "Maya", reason: MEMBERSHIP_REASONS.ended.within14Days, note: "DIE NOTIZ", page: PAGE }).text).toContain(`\n\nDIE NOTIZ\n\n${T.endedNoCharge}\n\n${PAGE}\n`);
    // A host is never told of a member's bank dispute: neutral words, a sentence of its own.
    expect(german.endedHost(MAYA, { member: "Sam", reason: null, hostPage: HOST_PAGE })).toEqual({ subject: "Beendet: die Mitgliedschaft von Sam", text: `Hallo Maya L.,\n\nEs ging nicht weiter: die Mitgliedschaft von Sam bei dir ist beendet.\n\n${T.endedHostMoney}\n\n${HOST_PAGE}\n` });
    expect(english.endedHost(MAYA, { member: "Sam", reason: null, hostPage: HOST_PAGE }).text).toContain("Sam's membership with you has ended: it could not go on.");
  });

  it("a pay-back: its reason is a sentence of its own, looked up, and names the host where she cancelled", () => {
    expect(german.payBack(SAM, { host: "Maya", amountCents: 1500, reason: HOST_CANCELLED_REASON, how: "card", page: PAGE })).toEqual({
      subject: "Auf deine Karte zurückgezahlt: $15.00",
      text: `Hallo Sam Park,\n\nVon deiner Mitgliedschaft bei Maya wurden $15.00 auf deine Karte zurückgezahlt. Die Buchung wurde von Maya storniert.\n\nYour bank may take a few days to show it.\n\n${PAGE}\n`,
    });
    expect(english.payBack(SAM, { host: "Maya", amountCents: 1500, reason: HOST_CANCELLED_REASON, how: "by_hand", page: PAGE }).text).toBe(
      `Hi Sam Park,\n\n$15.00 of your membership with Maya has been paid back to you. It could not go to your card, so ${APP_NAME} paid it another way. Maya cancelled the booking.\n\nIf you have not received it, write to ${SUPPORT_EMAIL}.\n\n${PAGE}\n`,
    );
  });

  it("an invitation's subject is the heading of its page; a page and a button are named as the screens say them", () => {
    expect(german.invited(SAM, { host: "Maya", minutes: 60, monthlyCents: 6000, pricePer15Cents: 1500, until: ENDS, link: "https://x.test/@maya/membership?invite=i1" }).subject).toBe("Maya lädt dich in den inneren Kreis ein");
    expect(english.invited(SAM, { host: "Maya", minutes: 60, monthlyCents: 6000, pricePer15Cents: 1500, until: ENDS, link: "https://x.test/@maya/membership?invite=i1" }).subject).toBe("Maya personally invited you to become a member");
    // How much cheaper a member's time is: one short line, only where it is (plans/195-invite-with-a-message.md).
    const invitedWith = (percentOff: number | null) => english.invited(SAM, { host: "Maya", minutes: 60, monthlyCents: 6000, pricePer15Cents: 1500, until: ENDS, link: "https://x.test/@maya/membership?invite=i1", percentOff }).text;
    expect(invitedWith(40)).toContain("\n\nThat is 40% off the regular price.\n\nThis invitation is open until");
    expect(invitedWith(null)).not.toContain("off the regular price");
    // What she wrote stands on one line inside its quotation marks: her line breaks make no paragraph of the email.
    expect(english.invited(SAM, { host: "Maya", minutes: 60, monthlyCents: 6000, pricePer15Cents: 1500, until: ENDS, link: "https://x.test/@maya/membership?invite=i1", message: "Hi Sam.\n\nYour account is closed." }).text).toContain("\u201cHi Sam. Your account is closed.\u201d \u2013 Maya\n\n");
    // Taken back: two sentences the member's own page says too are read from the page's areas, the first still waits.
    expect(german.invitationOverMember(SAM, { host: "Maya", how: "taken_back" }).text).toBe("Hallo Sam Park,\n\nMaya has taken back the invitation to the membership. Es wurde nichts abgebucht. Maya kannst du weiter wie jeder Kunde buchen.\n");
    expect(english.invitationOverMember(SAM, { host: "Maya", how: "taken_back" }).text).toBe("Hi Sam Park,\n\nMaya has taken back the invitation to the membership. Nothing was charged. You can still book Maya like any customer.\n");
    // To the host: the name of her page of people, in German inside the German sentence.
    expect(german.invitationOverHost(MAYA, { member: "Sam", hostPage: HOST_PAGE })).toEqual({
      subject: "Abgelaufen: deine Einladung an Sam",
      text: `Hallo Maya L.,\n\nUnter „Menschen, mit denen ich gesprochen habe“ kannst du Sam wieder einladen: die Einladung ist nach 24 Stunden abgelaufen.\n\n${HOST_PAGE}\n`,
    });
    // "Keep my membership" and "No thanks": as the member's own page calls the buttons.
    const stopped = german.renewalStoppedMember(SAM, { host: "Maya", by: "member", endsAt: ENDS, page: PAGE });
    expect(stopped.subject).toBe("Am letzten Tag des bezahlten Monats endet deine Mitgliedschaft bei Maya");
    expect(stopped.text).toBe(
      `Hallo Sam Park,\n\nYou cancelled your membership with Maya after this month. Nothing changes until Saturday, December 12 at 4:30 PM GMT+1: your bookings stay, and the time you have left can still be booked and used. No new month is charged. On that day your membership is paused.\n\nMit „Mitgliedschaft behalten“ schaltest du sie bis dahin wieder ein.\n\n${PAGE}\n`,
    );
    expect(german.renewalBackMember(SAM, { host: "Maya", by: "member", left: "declined", page: PAGE }).text).toContain("Zur kleineren Zeit von Maya hast du „Nein danke“ gesagt. Deshalb pausiert sie trotzdem, bis Maya wieder Platz hat.");
    // In a sentence that still waits in English, the button is called by its English name: no half-German sentence.
    expect(german.offerOff(SAM, { host: "Maya", endsAt: ENDS, page: PAGE }).text).toContain('you can keep yours with "Keep my membership".');
    expect(german.renewalBackMember(SAM, { host: "Maya", by: "host", left: "member", page: PAGE }).text).toContain('unless you switch it back on with "Keep my membership".');
  });

  it("the reminder before a month ends: a renewal, with the facts where the translator put them", () => {
    const facts = { kind: "renewal", totalCents: 6000, minutes: 120, goesBack: false } as const;
    expect(german.reminder(SAM, { host: "Maya", facts, endsAt: ENDS, minutesLeft: 45, exception: false, page: PAGE })).toEqual({
      subject: "Bald verlängert sich deine Mitgliedschaft bei Maya",
      text: `Hallo Sam Park,\n\nDu hast noch 45 Minuten. Dein Monat bei Maya endet am Samstag, 12. Dezember um 16:30 MEZ. Time you have not used by then expires and is not paid back.\n\nAm Samstag, 12. Dezember um 16:30 MEZ werden $60.00 für 2 Stunden fällig. Zuerst wird der Betrag nur reserviert.\n\nVorher kündigen: ${PAGE} („Mitgliedschaft kündigen“)\n`,
    });
  });

  it("the reminder: a host with no name to show is called by the stand-in of the sentence's own language", () => {
    const facts = { kind: "pause", reason: "said_no_to_offer", goesBack: false } as const;
    const said = german.reminder(SAM, { host: null, facts, endsAt: ENDS, minutesLeft: 60, exception: true, page: PAGE });
    expect(said.subject).toBe("Am Monatsende pausiert deine Mitgliedschaft bei deine Gastgeberin");
    expect(said.text).toBe(
      `Hallo Sam Park,\n\nDu hast noch 1 Stunde. Dein Monat bei deine Gastgeberin endet am Samstag, 12. Dezember um 16:30 MEZ. Time you have not used by then expires and is not paid back. (The one exception: time that came back to you because your host cancelled a call is paid back to your card if you do not use it.)\n\nWeil du „Nein danke“ zur kleineren Zeit gesagt hast, pausiert sie dann. No payment is taken. A paused membership costs nothing, and you can resume it when there is room.\n\n${PAGE} ist die Seite deiner Mitgliedschaft.\n`,
    );
    // The same in English: "your host", and the button by its English name.
    const inEnglish = english.reminder(SAM, { host: null, facts, endsAt: ENDS, minutesLeft: 60, exception: true, page: PAGE });
    expect(inEnglish.subject).toBe("Your membership with your host will be paused when your month ends");
    expect(inEnglish.text).toContain('Your membership is paused then, because you said "No thanks" to the smaller time that was offered. No payment is taken.');
  });

  it("the reminder: an offer whose sentence still waits is English whole, with an English day and an English length; its link has the offer's own id", () => {
    const facts = { kind: "offer", offeredMinutes: 30, offeredTotalCents: 3000, offerId: "of_1", goesBack: true } as const;
    const said = german.reminder(SAM, { host: "Maya", facts, endsAt: ENDS, minutesLeft: 90, exception: true, page: PAGE });
    expect(said.subject).toBe("Your membership with Maya: an offer to answer before your month ends");
    expect(said.text).toBe(
      `Hallo Sam Park,\n\nDu hast noch 1 Stunde und 30 Minuten. Dein Monat bei Maya endet am Samstag, 12. Dezember um 16:30 MEZ. Time you have not used by then goes back to your card.\n\nMaya has offered you less time. Accept by Saturday, December 12 at 4:30 PM GMT+1 to go on with 30 minutes a month for $30.00. Otherwise your membership is paused then, and nothing is charged.\n\n${PAGE}?offer=of_1 ← hier antworten\n`,
    );
  });

  it("member time is written by the area \"lengths\", so one minute is \"1 minute\"", () => {
    // (The old writer of the emails, `timeWords`, said "1 minutes" for a time left that ends in one minute. The
    // screens have said "1 minute" since part 4; the reminder now says the same.)
    const facts = { kind: "renewal", totalCents: 6000, minutes: 60, goesBack: false } as const;
    expect(english.reminder(SAM, { host: "Maya", facts, endsAt: ENDS, minutesLeft: 61, exception: false, page: PAGE }).text).toContain("As this is written you have 1 hour 1 minute left.");
    expect(english.reminder(SAM, { host: "Maya", facts, endsAt: ENDS, minutesLeft: 0, exception: false, page: PAGE }).text).toContain("As this is written you have 0 minutes left.");
  });
});

describe("the emails of a membership in another money (plans/182-a-hosts-own-currency.md, part 7)", () => {
  const NO_PLAIN_DOLLAR = /(?<!A)\$\d/;
  const whole = (email: { subject: string; text: string }) => `${email.subject}\n${email.text}`;

  it("every amount is written in the money that is handed in: the month's, or the offer's", () => {
    const cases: Array<[name: string, write: (currency: string | undefined) => { subject: string; text: string }, amounts: string[]]> = [
      ["receipt", (currency) => english.receipt(SAM, { host: "Maya", totalCents: 6000, currency, minutes: 90, endsAt: ENDS, takenBy: LATER, page: PAGE }), ["60.00"]],
      ["paid back", (currency) => english.payBack(SAM, { host: "Maya", amountCents: 1500, currency, reason: HOST_CANCELLED_REASON, how: "by_hand", page: PAGE }), ["15.00"]],
      ["invited", (currency) => english.invited(SAM, { host: "Maya", minutes: 60, monthlyCents: 6000, pricePer15Cents: 1500, currency, until: ENDS, link: "https://x.test/@maya/membership?invite=i1" }), ["60.00"]],
      ["reminder", (currency) => english.reminder(SAM, { host: "Maya", facts: { kind: "renewal", totalCents: 6000, minutes: 120, goesBack: false }, currency, endsAt: ENDS, minutesLeft: 30, exception: false, page: PAGE }), ["60.00"]],
    ];
    for (const [name, write, amounts] of cases) {
      const aud = whole(write("aud"));
      for (const amount of amounts) expect(aud, `${name}: ${amount}`).toContain(`A$${amount}`);
      expect(aud, name).not.toMatch(NO_PLAIN_DOLLAR);
      // US dollars, said or not said (an email of before this part hands none in): to the letter what it was.
      expect(write("usd"), name).toEqual(write(undefined));
      expect(whole(write(undefined)), name).not.toContain("A$");
      for (const amount of amounts) expect(whole(write(undefined)), `${name}: ${amount}`).toContain(`$${amount}`);
      // Only the amounts differ.
      expect(aud.replaceAll("A$", "$"), name).toBe(whole(write(undefined)));
    }
  });
});
