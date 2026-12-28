import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// A moment is written for the receiver's time zone by the emails' own writer, whose file opens the database.
vi.mock("@/db", async () => ({ db: {}, schema: await vi.importActual("@/db/schema") }));

import { whenFor } from "@/lib/booking/emails";
import { APP_NAME } from "@/lib/home/app-name";
import { FRAME_WORDS } from "@/lib/home/frame-words";
import { HOSTING_FRAME_WORDS } from "@/lib/home/hosting-frame-words";
import { sentencesOf, translated, type Translations } from "@/lib/home/translated";
import { faultsOfEnglish } from "@/lib/home/translation-rules";
import { AREAS, words, type Area } from "@/words/areas";
import { DISPUTE_EMAIL_ENGLISH, disputeEmails, type DisputeEmailTold, type EmailFacts } from "./email-lines";
import { disputeEmailsIn } from "./email-said";
import { DISPUTE_EMAIL, DISPUTE_EMAIL_TERMS } from "./email-words";
import { DISPUTE_TERMS, DISPUTE_WORDS } from "./page-words";
import type { Plan } from "./rules";
import type { Thing } from "./said-parts";
import { reasonWords, type Outcome, type Stage, type Standing } from "./status";
import * as Old from "./testing/old-email-words";
import { DISPUTE_WEB_WORDS } from "./web-words";
import { whenSaid } from "./when-said";
import { appealWords, beganWords, endedWords, lateWords, type Facts } from "./words";

const UNTIL = new Date("2026-11-22T01:00:00.000Z");
const CALL = new Date("2026-11-16T20:00:00.000Z");
const NEW_YORK = { timeZone: "America/New_York" };
const BERLIN = { timeZone: "Europe/Berlin" };

const THINGS: Thing[] = [
  { kind: "call", startsAt: CALL, added: false },
  { kind: "call", startsAt: CALL, added: true },
  { kind: "month", number: 2 },
  { kind: "gift", tip: true, callStartsAt: null, project: null },
  { kind: "gift", tip: true, callStartsAt: CALL, project: null },
  { kind: "gift", tip: false, callStartsAt: null, project: null },
  { kind: "gift", tip: false, callStartsAt: null, project: "Garden" },
];
const OUTCOMES: Outcome[] = ["closed", "won", "lost"];
const STAGES: Stage[] = ["question", "chargeback"];
const STANDINGS: Standing[] = ["waiting", "with_bank", "won", "lost", "closed"];
const PLANS: Plan[] = ["leave", "answer", "ask"];
/** Stripe's nine reasons, one this app has no words for, and a name of the words object that is no reason. */
const REASONS = ["fraudulent", "unrecognized", "product_not_received", "product_unacceptable", "subscription_canceled", "duplicate", "credit_not_processed", "noncompliant", "general", "something_new", "other"];
/** Plain names, and names that hold what a sentence's own marks and blanks are written with: they stay the letters they are. */
const NAMES = [
  { hostName: "Ana", customerName: "Ben" },
  { hostName: "Ana <what></what> {host}", customerName: "Ben <when></when> {customer} <b>x</b>" },
];

/** A chargeback over $13.33 for a call, waiting for its host's choice: for an English receiver in New York, to be changed case by case. */
const person: EmailFacts = {
  stage: "chargeback",
  standing: "waiting",
  noAnswer: false,
  plan: "ask",
  askUntil: UNTIL,
  thing: THINGS[0],
  amount: "$13.33",
  reason: "fraudulent",
  stopStays: false,
  membership: false,
  hostName: "Ana",
  customerName: "Ben",
  supportEmail: "support@connect.example",
  receiver: NEW_YORK,
};
const question: EmailFacts = { ...person, stage: "question", plan: "answer", askUntil: null };

const english = disputeEmails(DISPUTE_EMAIL_ENGLISH);
const all = (told: { subject: string; text: string }) => `${told.subject}\n${told.text}`;

/** The same dispute as the words were handed it BEFORE: each thing already written out in English, for this reader (src/lib/disputes/record.ts, as it was). */
function before(role: Old.Role, facts: EmailFacts, more: Partial<Old.Facts> = {}): Old.Facts {
  return {
    stage: facts.stage,
    standing: facts.standing,
    noAnswer: facts.noAnswer,
    plan: facts.plan,
    compliance: false,
    askUntil: facts.askUntil ? whenFor(facts.receiver, facts.askUntil) : null,
    what: Old.oldWhat(facts.thing, whenFor)(role, facts.receiver, { host: facts.hostName, customer: facts.customerName }),
    amount: facts.amount,
    reason: reasonWords(facts.reason),
    dueBy: null,
    duePassed: false,
    appealWaits: false,
    stopStays: facts.stopStays,
    membership: facts.membership,
    hostName: facts.hostName,
    customerName: facts.customerName,
    supportEmail: facts.supportEmail,
    ...more,
  };
}

/** Every state a message is written from that a sentence looks at: 3,360. (Every reason of the bank, every time zone and odd names have a test of their own.) */
function everyState(): EmailFacts[] {
  const every: EmailFacts[] = [];
  for (const stage of STAGES)
    for (const standing of STANDINGS)
      for (const noAnswer of [false, true])
        for (const plan of PLANS)
          for (const askUntil of [null, UNTIL])
            for (const membership of [false, true])
              for (const stopStays of [false, true])
                for (const thing of THINGS) every.push({ ...person, stage, standing, noAnswer, plan, askUntil, membership, stopStays, thing });
  return every;
}

describe("what a host and a customer are written about a bank dispute, for an English receiver: to the letter what it was", () => {
  it("every message, in every state: the subject and the words are what the old functions glued together", () => {
    let compared = 0;
    const same = (now: { subject: string; text: string }, was: { subject: string; text: string }, about: () => string) => {
      // (Compared first and only then handed to `expect`, which is slow when asked 30,240 times.)
      if (now.subject !== was.subject || now.text !== was.text) expect(now, about()).toEqual(was);
      compared++;
    };
    for (const facts of everyState()) {
      const about = () => JSON.stringify(facts);
      for (const role of ["host", "customer"] as const) {
        same(english.began(role, facts), Old.beganWords(role, before(role, facts)), about);
        for (const outcome of OUTCOMES) same(english.ended(role, facts, outcome), Old.endedWords(role, before(role, facts), outcome), about);
      }
      same(english.choice(facts), Old.choiceWords(before("host", facts)), about);
    }
    expect(compared).toBe(3_360 * 9);
  }, 60_000);

  it("every reason of the bank, every payment, every time zone, and names that hold a mark or a blank", () => {
    let compared = 0;
    for (const reason of REASONS)
      for (const thing of THINGS)
        for (const receiver of [NEW_YORK, BERLIN, { timeZone: "Asia/Tokyo" }, { timeZone: null }])
          for (const names of NAMES) {
            const facts = { ...person, reason, thing, receiver, ...names };
            for (const role of ["host", "customer"] as const) {
              expect(english.began(role, facts), `${reason} ${JSON.stringify(thing)}`).toEqual(Old.beganWords(role, before(role, facts)));
              expect(english.ended(role, facts, "lost")).toEqual(Old.endedWords(role, before(role, facts), "lost"));
              compared += 2;
            }
            expect(english.choice(facts)).toEqual(Old.choiceWords(before("host", facts)));
            compared++;
          }
    expect(compared).toBe(11 * 7 * 4 * 2 * 5);
  });

  it("two of them written out: a host asked to choose, and a customer whose bank decided for them after the app's own proof", () => {
    expect(english.began("host", person)).toEqual({
      subject: "Ben's bank is disputing a payment",
      text:
        "Ben's bank has opened a dispute over the payment for your call with Ben on Monday, November 16 at 3:00 PM EST ($13.33). This means the customer asked their bank to take the payment back.\n\n" +
        "The bank's reason: the cardholder says they did not make this payment.\n\n" +
        `You choose what ${APP_NAME} does: fight the dispute, or give the money back. Choose by Saturday, November 21 at 8:00 PM EST on the dispute's page. If you do not choose by then, ${APP_NAME} fights it: it sends the bank its record of this payment.\n\n` +
        "While the dispute is open, the money for this payment cannot be collected. The bank decides how it ends, which can take up to three months. We will tell you when it has.\n\n" +
        "Please do not contact the customer about it.",
    });
    expect(english.ended("customer", { ...person, stopStays: true, thing: THINGS[6] }, "lost")).toEqual({
      subject: "A bank dispute has ended: your bank decided in your favour",
      text:
        'The dispute your bank had opened over a contribution to "Garden" you gave Ana has ended: your bank decided in your favour. The $13.33 is yours again; your bank can tell you when it shows on your account.\n\n' +
        `${APP_NAME} had sent your bank its record of this payment, which shows the charge was right. Because of that, starting new bookings and payments stays switched off for your account. If you think that is wrong, write to us at support@connect.example and a person will look at it.`,
    });
    // The two places a host is sent to are named as her screens name them.
    expect(english.ended("host", person, "won").text).toContain('"My earnings" on the Hosting page shows when the money for this payment can be collected.');
    expect([HOSTING_FRAME_WORDS.app.earnings, FRAME_WORDS.hosting]).toEqual(["My earnings", "Hosting"]);
  });
});

describe("what a host is written when the money is another one (plans/182, part 14)", () => {
  const NETWORK = `This is a dispute about the card network's own rules. Fighting one costs ${APP_NAME} 500 dollars each time, so ${APP_NAME} does not fight one of this size by itself.`;
  const SHARE = `Your share of that money is no longer yours, and the money for this payment stays held back. If you had already collected it, ${APP_NAME} asks Stripe to take it back from your Stripe balance: you get a message with the amount first, and nothing is taken for 14 days after that.`;
  const left: EmailFacts = { ...person, plan: "leave", askUntil: null };

  it("a dispute about the network's rules over a payment in Australian dollars: the reason is the money, never its size", () => {
    const usd = english.began("host", left);
    expect(usd.text).toContain(`\n\n${NETWORK}\n\n`);
    expect(english.began("host", { ...left, otherMoney: false })).toEqual(usd);
    const aud = english.began("host", { ...left, amount: "A$13.33", otherMoney: true });
    expect(aud.subject).toBe(usd.subject);
    // The same message, with the one sentence exchanged and the amount in its money.
    expect(aud.text).toBe(usd.text.replace("$13.33", "A$13.33").replace(NETWORK, `This is a dispute about the card network's own rules. ${APP_NAME} fights one by itself only when the payment is in US dollars.`));
    expect(aud.text).not.toMatch(/of this size/);
    // Only that sentence follows the money: a host who is asked reads what she always read.
    expect(english.began("host", { ...person, otherMoney: true })).toEqual(english.began("host", person));
    expect(english.choice({ ...person, otherMoney: true })).toEqual(english.choice(person));
  });

  it("lost, with the bank's figure in another money than the payment: a person settles it, so no message and no 14 days are promised", () => {
    const usual = english.ended("host", person, "lost");
    expect(usual.text).toContain(`\n\n${SHARE}\n\n`);
    expect(english.ended("host", { ...person, bankOtherMoney: false }, "lost")).toEqual(usual);
    const byHand = english.ended("host", { ...person, bankOtherMoney: true }, "lost");
    expect(byHand.subject).toBe(usual.subject);
    // The same message; the one paragraph stops where it stops being true.
    expect(byHand.text).toBe(usual.text.replace(SHARE, "Your share of that money is no longer yours, and the money for this payment stays held back."));
    expect(byHand.text).not.toMatch(/14 days|message with the amount|asks Stripe/);
    // Nobody else's words, and no other ending, follow it.
    expect(english.ended("customer", { ...person, bankOtherMoney: true }, "lost")).toEqual(english.ended("customer", person, "lost"));
    for (const outcome of ["won", "closed"] as const) expect(english.ended("host", { ...person, bankOtherMoney: true }, outcome), outcome).toEqual(english.ended("host", person, outcome));
  });
});

describe("what the founder is written about a bank dispute stays English, to the letter what it was", () => {
  it("every notice, in every state", () => {
    let compared = 0;
    for (const stage of STAGES)
      for (const standing of STANDINGS)
        for (const noAnswer of [false, true])
          for (const plan of PLANS)
            for (const compliance of [false, true])
              for (const askUntil of [null, "Saturday, November 21 at 8:00 PM EST"])
                for (const dueBy of [null, "Friday, November 27 at 6:59 PM EST"])
                  for (const duePassed of [false, true])
                    for (const appealWaits of [false, true])
                      for (const stopStays of [false, true]) {
                        const facts: Facts = { stage, standing, noAnswer, plan, compliance, askUntil, what: "the payment for the call of Ana (host) and Ben (customer) on Monday", amount: "$13.33", reason: reasonWords("general"), dueBy, duePassed, appealWaits, stopStays, hostName: "Ana", customerName: "Ben" };
                        const was: Old.Facts = { ...facts, membership: false, supportEmail: "support@connect.example" };
                        expect(beganWords(facts)).toEqual(Old.beganWords("founder", was));
                        for (const outcome of OUTCOMES) expect(endedWords(facts, outcome)).toEqual(Old.endedWords("founder", was, outcome));
                        expect(appealWords(facts)).toEqual(Old.appealWords(was));
                        for (const error of [null, "No such dispute"]) expect(lateWords(facts, error)).toEqual(Old.lateWords(was, error));
                        compared += 7;
                      }
    expect(compared).toBe(3_840 * 7);
  });

  it("is written in the file it always was, with no words object and no language in it", () => {
    const file = readFileSync("src/lib/disputes/words.ts", "utf8");
    for (const sentence of ["A bank has opened a dispute over", "Nothing is needed from you.", "This one needs you: please answer it by hand in Stripe before the deadline.", "The customer cannot start new payments until you allow it again"]) expect(file, sentence).toContain(sentence);
    expect(file).not.toMatch(/from "@\/words\/areas"|from "@\/lib\/home\/say"|from "@\/lib\/home\/languages"/);
    // Nothing of the founder's stands in the two areas.
    for (const { english: sentence } of [...sentencesOf(DISPUTE_EMAIL), ...sentencesOf(DISPUTE_EMAIL_TERMS)]) expect(sentence).not.toMatch(/\bthe app\b|Stripe shows|by hand/i);
  });
});

/** A made-up translation: for each sentence's name, other words, with its blanks standing somewhere else. */
const pairs = (words: unknown, made: Record<string, string>): Translations => {
  const sentences = sentencesOf(words);
  for (const name of Object.keys(made)) if (!sentences.some((one) => one.name === name)) throw new Error(`No sentence is named "${name}".`);
  return Object.fromEntries(sentences.flatMap((one) => (made[one.name] ? [[one.name, [one.english, made[one.name]] as const]] : [])));
};

describe("what a host and a customer are written about a bank dispute, for a German receiver (made-up translations)", () => {
  const WORDS_DE = translated(
    DISPUTE_EMAIL,
    pairs(DISPUTE_EMAIL, {
      "what.call": "die Zahlung vom <when></when> für dein Gespräch mit {host}",
      "what.month": "eine Zahlung (Monat {number}) für deine Mitgliedschaft bei {host}",
      "what.contributionTo": "ein Beitrag an {host} für „{project}“",
      closedQuestionSubject: "Die Frage der Bank zu einer Zahlung ist erledigt",
      closedDisputeSubject: "Der Streit der Bank um eine Zahlung ist erledigt",
      wonSubject: "Ein Bankstreit ist zu Ende: die Zahlung bleibt",
      "host.questionSubject": "Die Bank von {customer} fragt nach einer Zahlung",
      "host.questionOpening": "({amount}) Zu <what></what> hat die Bank von {customer} gefragt.",
      "host.questionMeans": "Das ist eine Frage der Bank, noch kein Streit.",
      "host.answering": "Mit seinen Aufzeichnungen antwortet {app} jetzt.",
      "host.disputeSubject": "Die Bank von {customer} bestreitet eine Zahlung",
      "host.disputeOpening": "Um <what></what> ({amount}) hat die Bank von {customer} einen Streit eröffnet.",
      "host.disputeMeans": "Der Kunde will die Zahlung zurück.",
      "host.reason": "{reason}: so begründet es die Bank.",
      "host.noContact": "Bitte schreibe dem Kunden nicht deswegen.",
      "host.choiceSubject": "Zum Streit von {customer}: du kannst jetzt wählen, was {app} tut",
      "host.choiceOpening": "Offen ist ein Streit der Bank von {customer} um <what></what> ({amount}).",
      "host.lostSubject": "Ein Bankstreit ist zu Ende: die Bank entschied für den Kunden",
      "host.writeIfWrong": "Schreib an {supportEmail}, wenn du das für falsch hältst.",
      "customer.questionSubject": "Auf {app}: deine Bank hat uns nach einer Zahlung gefragt",
      "customer.questionOpening": "({amount}) Deine Bank hat uns nach <what></what> gefragt.",
      "customer.questionMeans": "Du musst nichts tun.",
      "customer.wentWrong": "Unter {supportEmail} sieht es sich ein Mensch an, wenn etwas schiefging.",
      "customer.disputeSubject": "Auf {app}: deine Bank hat einen Streit um eine Zahlung eröffnet",
      "customer.disputeOpening": "Du hast <what></what> ({amount}) bestritten, sagt deine Bank.",
      "customer.mistake": "War das ein Versehen, kannst du deine Bank bitten, den Streit zurückzunehmen.",
      "customer.lostSubject": "Ein Bankstreit ist zu Ende: deine Bank entschied für dich",
      "customer.writeIfWrong": "Schreib an {supportEmail}, wenn du das für falsch hältst.",
    }),
  );
  const TERMS_DE = translated(
    DISPUTE_EMAIL_TERMS,
    pairs(DISPUTE_EMAIL_TERMS, {
      "host.alreadyDeciding": "Die Bank entscheidet schon, es gibt nichts zu wählen.",
      "host.noAnswer": "Die Bank nimmt keine Antwort an. Sie entscheidet allein.",
      "host.choose": "Bis {when} wählst du auf der Seite des Streits, was {app} tut. Sonst kämpft {app}.",
      "host.noTime": "Es bleibt keine Zeit zu fragen, also kämpft {app} jetzt.",
      "host.questionHeld": "Solange die Frage offen ist, kann das Geld nicht abgeholt werden.",
      "host.disputeHeld": "Solange der Streit offen ist, kann das Geld nicht abgeholt werden.",
      "host.bankDecides": "Die Bank entscheidet, das kann drei Monate dauern.",
      "host.closedQuestion": "({amount}) Die Frage der Bank von {customer} zu <what></what> ist erledigt.",
      "host.closedDispute": "({amount}) Der Streit der Bank von {customer} um <what></what> wurde ohne Entscheidung geschlossen.",
      "host.closedFrees": "Er hält das Geld nicht mehr zurück.",
      "host.won": "Der Streit der Bank von {customer} um <what></what> ({amount}) ist zu Ende: die Zahlung bleibt.",
      "host.wonFrees": "Dieser Streit hält das Geld nicht mehr zurück.",
      "host.earnings": "Auf der Seite {hosting} zeigt „{earnings}“, wann das Geld abgeholt werden kann.",
      "host.lost": "Die {amount} kommen nicht zu {app} zurück: der Streit der Bank von {customer} um <what></what> ging an den Kunden.",
      "host.lostShare": "Dein Anteil gehört dir nicht mehr. {app} bittet Stripe, ihn zurückzuholen, frühestens nach 14 Tagen.",
      "customer.cannotStart": "Auf {app} kannst du nichts Neues beginnen, das Geld kostet, solange der Streit offen ist.",
      "customer.membershipEnds": "Deine Mitgliedschaft bei {host} endet durch diesen Streit.",
      "customer.bookedStays": "Was du schon gebucht hast, bleibt.",
      "customer.bankDecides": "Deine Bank entscheidet, das kann drei Monate dauern.",
      "customer.closedQuestion": "({amount}) Die Frage deiner Bank zu <what></what> ist erledigt.",
      "customer.closedDispute": "({amount}) Der Streit deiner Bank um <what></what> wurde ohne Entscheidung geschlossen.",
      "customer.nothingChanges": "Für dich ändert sich nichts.",
      "customer.paysAgain": "Auf {app} hält dich dieser Streit nicht mehr von neuen Buchungen ab.",
      "customer.won": "Der Streit deiner Bank um <what></what> ({amount}) ist zu Ende: die Zahlung bleibt.",
      "customer.lost": "Deine Bank entschied für dich: der Streit um <what></what> ist zu Ende.",
      "customer.yoursAgain": "Die {amount} gehören wieder dir.",
      "customer.stopStays": "Unter {supportEmail} sieht es sich ein Mensch an. Neue Buchungen bleiben für dein Konto aus, weil {app} der Bank seine Aufzeichnungen geschickt hatte.",
    }),
  );
  /** The other areas these messages read, as a German reader's words have them. */
  const PAGE_DE = translated(
    DISPUTE_WORDS,
    pairs(DISPUTE_WORDS, {
      "what.call": "die Zahlung vom <when></when> für dein Gespräch mit {customer}",
      "what.month": "eine Zahlung (Monat {number}) für die Mitgliedschaft von {customer} bei dir",
      "reasons.fraudulent": "der Karteninhaber sagt, er habe nicht gezahlt",
      "reasons.other": "ein Grund ohne Worte (bei Stripe „{reason}“)",
    }),
  );
  const WEB_DE = translated(DISPUTE_WEB_WORDS, pairs(DISPUTE_WEB_WORDS, { "what.tipOn": "ein Trinkgeld von {customer} für das Gespräch am <when></when>" }));
  const NETWORK_DE = `Das ist ein Streit um die Regeln des Kartennetzes, den {app} nicht allein führt.`;
  const german: DisputeEmailTold = {
    language: "de",
    words: WORDS_DE,
    terms: TERMS_DE,
    hostWhat: { said: PAGE_DE.what, english: DISPUTE_WORDS.what, web: { said: WEB_DE.what, english: DISPUTE_WEB_WORDS.what } },
    reasons: PAGE_DE.reasons,
    network: NETWORK_DE,
    networkOtherMoney: DISPUTE_TERMS.means.networkOtherMoney,
    earnings: "Meine Einnahmen",
    hosting: "Gastgeben",
  };
  const xx = disputeEmails(german);
  /** The German host lives in Berlin; the English customer who caused the dispute, in New York. */
  const hers: EmailFacts = { ...person, receiver: BERLIN };
  const callDe = whenSaid(BERLIN, CALL, "de");
  const untilDe = whenSaid(BERLIN, UNTIL, "de");

  it("a moment is written the German way, for her own time zone", () => {
    expect(callDe).toContain("Montag, 16. November");
    expect(untilDe).toContain("Sonntag, 22. November");
    expect([callDe, untilDe]).not.toContain(whenFor(BERLIN, CALL));
  });

  it("the bank asked a question: the host's message and the customer's", () => {
    expect(xx.began("host", { ...hers, stage: "question", plan: "answer", askUntil: null })).toEqual({
      subject: "Die Bank von Ben fragt nach einer Zahlung",
      text:
        `($13.33) Zu die Zahlung vom ${callDe} für dein Gespräch mit Ben hat die Bank von Ben gefragt.\n\n` +
        `Das ist eine Frage der Bank, noch kein Streit. Mit seinen Aufzeichnungen antwortet ${APP_NAME} jetzt. Solange die Frage offen ist, kann das Geld nicht abgeholt werden.\n\n` +
        "Bitte schreibe dem Kunden nicht deswegen.",
    });
    // While the app does not answer by itself, the sentence about answering is left out.
    expect(xx.began("host", { ...hers, stage: "question", plan: "ask", askUntil: null }).text).not.toContain("antwortet");
    expect(xx.began("customer", { ...hers, stage: "question", plan: "answer", askUntil: null, thing: THINGS[2] })).toEqual({
      subject: `Auf ${APP_NAME}: deine Bank hat uns nach einer Zahlung gefragt`,
      text: "($13.33) Deine Bank hat uns nach eine Zahlung (Monat 2) für deine Mitgliedschaft bei Ana gefragt.\n\nDu musst nichts tun.\n\nUnter support@connect.example sieht es sich ein Mensch an, wenn etwas schiefging.",
    });
  });

  it("the bank opened a dispute: the host's message, with the reason and her time to choose", () => {
    expect(xx.began("host", hers)).toEqual({
      subject: "Die Bank von Ben bestreitet eine Zahlung",
      text:
        `Um die Zahlung vom ${callDe} für dein Gespräch mit Ben ($13.33) hat die Bank von Ben einen Streit eröffnet. Der Kunde will die Zahlung zurück.\n\n` +
        "der Karteninhaber sagt, er habe nicht gezahlt: so begründet es die Bank.\n\n" +
        `Bis ${untilDe} wählst du auf der Seite des Streits, was ${APP_NAME} tut. Sonst kämpft ${APP_NAME}.\n\n` +
        "Solange der Streit offen ist, kann das Geld nicht abgeholt werden. Die Bank entscheidet, das kann drei Monate dauern.\n\n" +
        "Bitte schreibe dem Kunden nicht deswegen.",
    });
    // What the app does next, state by state.
    const next = (over: Partial<EmailFacts>) => xx.began("host", { ...hers, ...over }).text.split("\n\n")[2];
    expect(next({ standing: "with_bank" })).toBe("Die Bank entscheidet schon, es gibt nichts zu wählen.");
    expect(next({ noAnswer: true })).toBe("Die Bank nimmt keine Antwort an. Sie entscheidet allein.");
    expect(next({ plan: "leave", askUntil: null })).toBe(`Das ist ein Streit um die Regeln des Kartennetzes, den ${APP_NAME} nicht allein führt.`);
    expect(next({ askUntil: null })).toBe(`Es bleibt keine Zeit zu fragen, also kämpft ${APP_NAME} jetzt.`);
    // A reason this app has no words for: Stripe's own word stands where the translator put it.
    expect(xx.began("host", { ...hers, reason: "something_new" }).text).toContain("ein Grund ohne Worte (bei Stripe „something_new“): so begründet es die Bank.");
  });

  it("the bank opened a dispute: the customer's message, for a call and for a membership's month", () => {
    expect(xx.began("customer", hers)).toEqual({
      subject: `Auf ${APP_NAME}: deine Bank hat einen Streit um eine Zahlung eröffnet`,
      text:
        `Du hast die Zahlung vom ${callDe} für dein Gespräch mit Ana ($13.33) bestritten, sagt deine Bank.\n\n` +
        "War das ein Versehen, kannst du deine Bank bitten, den Streit zurückzunehmen.\n\n" +
        "Unter support@connect.example sieht es sich ein Mensch an, wenn etwas schiefging.\n\n" +
        `Auf ${APP_NAME} kannst du nichts Neues beginnen, das Geld kostet, solange der Streit offen ist. Was du schon gebucht hast, bleibt.\n\n` +
        "Deine Bank entscheidet, das kann drei Monate dauern.",
    });
    expect(xx.began("customer", { ...hers, membership: true, thing: THINGS[2] }).text.split("\n\n")[3]).toBe(`Auf ${APP_NAME} kannst du nichts Neues beginnen, das Geld kostet, solange der Streit offen ist. Deine Mitgliedschaft bei Ana endet durch diesen Streit.`);
  });

  it("a host can now choose", () => {
    expect(xx.choice(hers)).toEqual({
      subject: `Zum Streit von Ben: du kannst jetzt wählen, was ${APP_NAME} tut`,
      text: `Offen ist ein Streit der Bank von Ben um die Zahlung vom ${callDe} für dein Gespräch mit Ben ($13.33).\n\nBis ${untilDe} wählst du auf der Seite des Streits, was ${APP_NAME} tut. Sonst kämpft ${APP_NAME}.`,
    });
  });

  it("it ended with no decision", () => {
    const quiet = { ...hers, stage: "question" as const };
    expect(xx.ended("host", quiet, "closed")).toEqual({
      subject: "Die Frage der Bank zu einer Zahlung ist erledigt",
      text: `($13.33) Die Frage der Bank von Ben zu die Zahlung vom ${callDe} für dein Gespräch mit Ben ist erledigt. Er hält das Geld nicht mehr zurück. Auf der Seite Gastgeben zeigt „Meine Einnahmen“, wann das Geld abgeholt werden kann.`,
    });
    expect(xx.ended("host", hers, "closed").subject).toBe("Der Streit der Bank um eine Zahlung ist erledigt");
    expect(xx.ended("host", hers, "closed").text).toContain("wurde ohne Entscheidung geschlossen. Er hält das Geld nicht mehr zurück.");
    expect(xx.ended("customer", quiet, "closed")).toEqual({
      subject: "Die Frage der Bank zu einer Zahlung ist erledigt",
      text: `($13.33) Die Frage deiner Bank zu die Zahlung vom ${callDe} für dein Gespräch mit Ana ist erledigt. Für dich ändert sich nichts.`,
    });
    expect(xx.ended("customer", hers, "closed").text).toBe(`($13.33) Der Streit deiner Bank um die Zahlung vom ${callDe} für dein Gespräch mit Ana wurde ohne Entscheidung geschlossen. Auf ${APP_NAME} hält dich dieser Streit nicht mehr von neuen Buchungen ab.`);
  });

  it("the bank let the payment stand", () => {
    expect(xx.ended("host", hers, "won")).toEqual({
      subject: "Ein Bankstreit ist zu Ende: die Zahlung bleibt",
      text: `Der Streit der Bank von Ben um die Zahlung vom ${callDe} für dein Gespräch mit Ben ($13.33) ist zu Ende: die Zahlung bleibt. Dieser Streit hält das Geld nicht mehr zurück. Auf der Seite Gastgeben zeigt „Meine Einnahmen“, wann das Geld abgeholt werden kann.`,
    });
    expect(xx.ended("customer", hers, "won")).toEqual({
      subject: "Ein Bankstreit ist zu Ende: die Zahlung bleibt",
      text: `Der Streit deiner Bank um die Zahlung vom ${callDe} für dein Gespräch mit Ana ($13.33) ist zu Ende: die Zahlung bleibt. Auf ${APP_NAME} hält dich dieser Streit nicht mehr von neuen Buchungen ab.\n\nSchreib an support@connect.example, wenn du das für falsch hältst.`,
    });
  });

  it("the bank decided for the customer", () => {
    expect(xx.ended("host", hers, "lost")).toEqual({
      subject: "Ein Bankstreit ist zu Ende: die Bank entschied für den Kunden",
      text:
        `Die $13.33 kommen nicht zu ${APP_NAME} zurück: der Streit der Bank von Ben um die Zahlung vom ${callDe} für dein Gespräch mit Ben ging an den Kunden.\n\n` +
        `Dein Anteil gehört dir nicht mehr. ${APP_NAME} bittet Stripe, ihn zurückzuholen, frühestens nach 14 Tagen.\n\n` +
        "Schreib an support@connect.example, wenn du das für falsch hältst.",
    });
    expect(xx.ended("customer", { ...hers, thing: THINGS[6] }, "lost")).toEqual({
      subject: "Ein Bankstreit ist zu Ende: deine Bank entschied für dich",
      text: `Deine Bank entschied für dich: der Streit um ein Beitrag an Ana für „Garden“ ist zu Ende. Die $13.33 gehören wieder dir. Auf ${APP_NAME} hält dich dieser Streit nicht mehr von neuen Buchungen ab.`,
    });
    expect(xx.ended("customer", { ...hers, stopStays: true }, "lost").text.split("\n\n")[1]).toBe(`Unter support@connect.example sieht es sich ein Mensch an. Neue Buchungen bleiben für dein Konto aus, weil ${APP_NAME} der Bank seine Aufzeichnungen geschickt hatte.`);
  });

  it("the receiver's language decides, not the other person's: the same dispute is written in English for the English customer", () => {
    // One dispute, two receivers: she reads German in Berlin's time, he reads English in New York's, to the letter as before.
    const his = { ...person, receiver: NEW_YORK };
    expect(xx.began("host", hers).subject).toBe("Die Bank von Ben bestreitet eine Zahlung");
    expect(english.began("customer", his)).toEqual(Old.beganWords("customer", before("customer", his)));
    expect(english.began("customer", his).text).toContain("on Monday, November 16 at 3:00 PM EST");
    // And the other way round: a German customer of an English host.
    expect(xx.began("customer", hers).text).toContain("sagt deine Bank");
    expect(english.began("host", his)).toEqual(Old.beganWords("host", before("host", his)));
  });

  it("a sentence and what stands inside it are written in one language: English for all of it while any part waits", () => {
    // The payment's name waits for its translation (the time added during a call; a tip): the whole opening sentence is English, and its moment too.
    expect(xx.began("host", { ...hers, thing: THINGS[1] }).text.split("\n\n")[0]).toBe(
      `Ben's bank has opened a dispute over the payment for your call with Ben on ${whenFor(BERLIN, CALL)} (the time added during the call) ($13.33). Der Kunde will die Zahlung zurück.`,
    );
    expect(xx.began("customer", { ...hers, thing: THINGS[3] }).text.split("\n\n")[0]).toBe("Your bank told us that you disputed a tip you gave Ana ($13.33).");
    // The website's own name of a tip is translated: the host's line is German, with its moment.
    expect(xx.choice({ ...hers, thing: THINGS[4] }).text.split("\n\n")[0]).toBe(`Offen ist ein Streit der Bank von Ben um ein Trinkgeld von Ben für das Gespräch am ${callDe} ($13.33).`);
    // The sentence waits while the payment's name is translated: English for both.
    const half = disputeEmails({ ...german, words: translated(DISPUTE_EMAIL, pairs(DISPUTE_EMAIL, { "host.disputeSubject": "Die Bank von {customer} bestreitet eine Zahlung", "host.reason": "{reason}: so begründet es die Bank." })) });
    expect(half.began("host", hers).text.split("\n\n")[0]).toBe(`Ben's bank has opened a dispute over the payment for your call with Ben on ${whenFor(BERLIN, CALL)} ($13.33). This means the customer asked their bank to take the payment back.`);
    expect(half.began("host", hers).subject).toBe("Die Bank von Ben bestreitet eine Zahlung");
    // The bank's reason follows the sentence it stands in: a reason that waits makes the sentence English, and a sentence that waits makes the reason English.
    expect(xx.began("host", { ...hers, reason: "duplicate" }).text.split("\n\n")[1]).toBe("The bank's reason: the cardholder says they were charged twice.");
    expect(disputeEmails({ ...german, words: DISPUTE_EMAIL }).began("host", hers).text.split("\n\n")[1]).toBe("The bank's reason: the cardholder says they did not make this payment.");
    // A moment follows its own sentence: her time to choose is English while that sentence waits, although the opening is German.
    const waits = disputeEmails({ ...german, terms: DISPUTE_EMAIL_TERMS }).began("host", hers).text.split("\n\n");
    expect(waits[0]).toContain(`vom ${callDe}`);
    expect(waits[2]).toBe(`You choose what ${APP_NAME} does: fight the dispute, or give the money back. Choose by ${whenFor(BERLIN, UNTIL)} on the dispute's page. If you do not choose by then, ${APP_NAME} fights it: it sends the bank its record of this payment.`);
    // The names of her two places are English inside a sentence that waits, German inside the German one.
    expect(disputeEmails({ ...german, terms: DISPUTE_EMAIL_TERMS }).ended("host", hers, "won").text).toContain('"My earnings" on the Hosting page shows when the money for this payment can be collected.');
    expect(xx.ended("host", hers, "won").text).toContain("Auf der Seite Gastgeben zeigt „Meine Einnahmen“");
  });

  it("a name stays the letters it is, also where it holds a mark or a blank", () => {
    const odd = { ...hers, ...NAMES[1] };
    expect(xx.began("host", odd).text.split("\n\n")[0]).toBe(
      `Um die Zahlung vom ${callDe} für dein Gespräch mit Ben <when></when> {customer} <b>x</b> ($13.33) hat die Bank von Ben <when></when> {customer} <b>x</b> einen Streit eröffnet. Der Kunde will die Zahlung zurück.`,
    );
    expect(xx.began("customer", odd).text.split("\n\n")[0]).toBe(`Du hast die Zahlung vom ${callDe} für dein Gespräch mit Ana <what></what> {host} ($13.33) bestritten, sagt deine Bank.`);
  });

  it("on a test server that marks what waits, every word of every message stands between marks: nothing is still written in the code", () => {
    const marked = disputeEmails({
      language: "de",
      words: translated(DISPUTE_EMAIL, {}, true),
      terms: translated(DISPUTE_EMAIL_TERMS, {}, true),
      hostWhat: { said: translated(DISPUTE_WORDS, {}, true).what, english: DISPUTE_WORDS.what, web: { said: translated(DISPUTE_WEB_WORDS, {}, true).what, english: DISPUTE_WEB_WORDS.what } },
      reasons: translated(DISPUTE_WORDS, {}, true).reasons,
      network: translated(DISPUTE_TERMS, {}, true).means.network,
      networkOtherMoney: translated(DISPUTE_TERMS, {}, true).means.networkOtherMoney,
      earnings: translated(HOSTING_FRAME_WORDS, {}, true).app.earnings,
      hosting: translated(FRAME_WORDS, {}, true).hosting,
    });
    expect(marked.began("host", person).text.split("\n\n").slice(0, 2)).toEqual([
      "‹Ben's bank has opened a dispute over ‹the payment for your call with Ben on Monday, November 16 at 3:00 PM EST› ($13.33).› ‹This means the customer asked their bank to take the payment back.›",
      "‹The bank's reason: ‹the cardholder says they did not make this payment›.›",
    ]);
    // (A place's name inside a sentence that waits is the English one, inside that sentence's marks.)
    expect(marked.ended("host", person, "won").text).toContain("‹\"My earnings\" on the Hosting page shows when the money for this payment can be collected.›");
    /** What is left of a text once everything between marks is taken out, the innermost first. */
    const outside = (text: string) => {
      let left = text;
      while (/‹[^‹›]*›/.test(left)) left = left.replace(/‹[^‹›]*›/g, "");
      return left.trim();
    };
    let looked = 0;
    for (const facts of everyState()) {
      const told = [marked.choice(facts), ...(["host", "customer"] as const).flatMap((role) => [marked.began(role, facts), ...OUTCOMES.map((outcome) => marked.ended(role, facts, outcome))])];
      for (const one of told) {
        if (outside(one.subject) !== "" || outside(one.text) !== "") expect([outside(one.subject), outside(one.text)], all(one)).toEqual(["", ""]);
        looked++;
      }
    }
    expect(looked).toBe(3_360 * 9);
  }, 60_000);

  it("the server's reader hands the receiver's words: English while a language has no translation, and for English", () => {
    const strip = (told: { subject: string; text: string }) => ({ subject: told.subject.replace(/[‹›]/g, ""), text: told.text.replace(/[‹›]/g, "") });
    for (const facts of [person, question, { ...person, thing: THINGS[4] }, { ...person, thing: THINGS[6], membership: true }]) {
      for (const role of ["host", "customer"] as const) {
        expect(disputeEmailsIn("en").began(role, facts)).toEqual(Old.beganWords(role, before(role, facts)));
        expect(strip(disputeEmailsIn("de").began(role, facts))).toEqual(Old.beganWords(role, before(role, facts)));
        for (const outcome of OUTCOMES) expect(disputeEmailsIn("en").ended(role, facts, outcome)).toEqual(Old.endedWords(role, before(role, facts), outcome));
      }
      expect(disputeEmailsIn("en").choice(facts)).toEqual(Old.choiceWords(before("host", facts)));
    }
    expect(disputeEmailsIn("ja").language).toBe("ja");
  });
});

describe("where the sentences of these messages stand", () => {
  const source = (path: string) => readFileSync(path, "utf8");
  const mine: Area[] = ["dispute-email", "dispute-email-terms"];

  it("in two areas of the server's list, sentences only, each sound English", () => {
    expect(AREAS["dispute-email"]).toBe(DISPUTE_EMAIL);
    expect(AREAS["dispute-email-terms"]).toBe(DISPUTE_EMAIL_TERMS);
    expect(words("en", "dispute-email")).toBe(DISPUTE_EMAIL);
    // (28: with the one sentence of plans/182, part 14, for a loss a person settles.)
    expect([sentencesOf(DISPUTE_EMAIL).length, sentencesOf(DISPUTE_EMAIL_TERMS).length]).toEqual([32, 28]);
    for (const area of mine) {
      const count = (thing: unknown): number => (typeof thing === "string" ? 1 : thing !== null && typeof thing === "object" ? Object.values(thing).reduce((sum: number, one) => sum + count(one), 0) : Number.NaN);
      expect(count(AREAS[area]), area).toBe(sentencesOf(AREAS[area]).length);
      for (const { name, english: sentence } of sentencesOf(AREAS[area])) expect(faultsOfEnglish(sentence), `${area} ${name}`).toEqual([]);
    }
    expect(source("src/lib/disputes/email-words.ts")).not.toMatch(/^import /m);
  });

  it("what tells a person about their money, a deadline or their rights stands in the area a lawyer reads first", () => {
    expect(Object.keys(DISPUTE_EMAIL_TERMS.host)).toEqual(["alreadyDeciding", "noAnswer", "choose", "noTime", "questionHeld", "disputeHeld", "bankDecides", "closedQuestion", "closedDispute", "closedFrees", "won", "wonFrees", "earnings", "lost", "lostShare", "lostShareBankOtherMoney"]);
    expect(Object.keys(DISPUTE_EMAIL_TERMS.customer)).toEqual(["cannotStart", "membershipEnds", "bookedStays", "bankDecides", "closedQuestion", "closedDispute", "nothingChanges", "paysAgain", "won", "lost", "yoursAgain", "stopStays"]);
    // No sentence of the plain area says until when, what is held, taken or switched off, or how the bank decided.
    for (const { name, english: sentence } of sentencesOf(DISPUTE_EMAIL)) {
      if (name.endsWith("Subject")) continue;
      expect(sentence, name).not.toMatch(/Choose by|cannot be collected|held back|no longer|14 days|cannot start|switched off|has ended|is closed|was closed|yours again|decides/);
    }
  });

  it("a sentence stands once: none of them is in another area, and what another area already says is read from there", () => {
    const elsewhere = new Map<string, string>();
    for (const area of Object.keys(AREAS) as Area[]) if (!mine.includes(area)) for (const one of sentencesOf(AREAS[area])) elsewhere.set(one.english, area);
    const own = mine.flatMap((area) => sentencesOf(AREAS[area]).map((one) => one.english));
    for (const sentence of own) expect(elsewhere.get(sentence), sentence).toBeUndefined();
    expect(new Set(own).size).toBe(own.length);
    // The host's names of a payment, the bank's reasons, the sentence about the card network's rules and the two places' names are other areas'.
    const lines = source("src/lib/disputes/email-lines.ts");
    const said = source("src/lib/disputes/email-said.ts");
    for (const read of ['words(language, "dispute")', 'words(language, "dispute-web").what', 'words(language, "dispute-terms").means.network', 'words(language, "dispute-terms").means.networkOtherMoney', 'words(language, "hosting").app.earnings', 'words(language, "frame").hosting']) expect(said, read).toContain(read);
    for (const sentence of ["a tip from", "the cardholder", "Fighting one costs", '"My earnings" on', "the payment for your call"]) expect(lines, sentence).not.toContain(sentence);
    expect(DISPUTE_EMAIL_ENGLISH.network).toBe(`This is a dispute about the card network's own rules. Fighting one costs {app} 500 dollars each time, so {app} does not fight one of this size by itself.`);
    expect(Object.keys(DISPUTE_EMAIL.what)).toEqual(["call", "callAdded", "month", "tip", "tipOn", "contribution", "contributionTo"]);
  });

  it("the phone apps never get them: they carry neither area, and no file of their door reads these words", () => {
    const apps = source("mobile/src/lib/words.ts");
    for (const area of mine) expect(apps, area).not.toContain(`"${area}"`);
    for (const door of ["src/lib/app-door/disputes.ts", "src/lib/app-door/owed.ts", "src/lib/app-door/disputes-shown.ts", "src/lib/app-door/connect-messages.ts", "src/lib/app-door/earnings.ts"]) {
      const file = source(door);
      for (const name of ["email-words", "email-lines", "email-said", '"dispute-email']) expect(file, `${door} ${name}`).not.toContain(name);
    }
    // A message about a dispute is none of the kinds the apps show.
    expect(new RegExp(source("src/lib/app-door/connect-message-rules.ts").match(/APP_MESSAGE_KEYS = "([^"]+)"/)![1]).test("dispute:du_1:chargeback:began:customer:u1")).toBe(false);
  });

  it("the step that writes them asks for each receiver's own language, and hands it on to the message and its email", () => {
    const record = source("src/lib/disputes/record.ts");
    expect(record).toContain("const languages = receiverLanguages(tx);");
    expect(record).toContain("const language = await languages.of(people.host);");
    expect(record).toContain("const language = await languages.of(people.customer);");
    expect(record).toContain("disputeEmailsIn(language)");
    expect(record.match(/await tell\(tx, \{[^\n]*\blanguage \}\);/g)).toHaveLength(2);
    expect(record).toContain("language: schema.user.language");
    // The founder's notice names no language: English.
    expect(record).not.toMatch(/viewerLanguage|plans\/171, part 5/);
  });
});
