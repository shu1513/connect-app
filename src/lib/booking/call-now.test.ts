import { describe, expect, it } from "vitest";
import { CALL_NOW_WORDS } from "@/lib/home/call-now-words";
import { NOW_CARD_TERMS_WORDS } from "@/lib/home/now-card-terms-words";
import { Refusal, isRefusal } from "@/lib/home/refusal";
import { say } from "@/lib/home/say";
import { sentencesOf, translated } from "@/lib/home/translated";
import { faultsOfEnglish } from "@/lib/home/translation-rules";
import { AREAS } from "@/words/areas";
import { refusalAreas, refusalSaid } from "@/words/said";
import type { Part } from "./book-words";
import { NOW_REFUSALS, NOW_REFUSAL_VALUES } from "./now-refusal-words";
import { NOW, PAY_AFTER } from "./now-rules";
import { endedInBoxFor, nowSaid, storedNowRefusal } from "./now-said";
import { askingSaid, clockOf, endedInBox, ENGLISH_NOW, goneSaid, NOW_WORDS, nowButton, nowPoints, nowWaitWords, payAfterOffer, payAfterPoints, payAfterPrice, PREPAID_IN_BOX, type NowSaid } from "./now-words";
import { AFTER_CALL_MINUTES } from "./rules";

/**
 * "Call now" as a customer reads it (plans/171, piece 2j): its sentences moved into words objects (the areas
 * "call-now", and what it refuses with in "booking-refusals"; the card's are held in ./now-card-terms.test.ts). English must read as it
 * did, so each is held against THE CODE AS IT STOOD BEFORE THE MOVE, copied below unchanged but for the names
 * ending in "Before" (src/lib/booking/now-words.ts and bookings.ts at commit 61a7bca4).
 */
type Where = "website" | "app";

const BEFORE = {
  callNow: "Call now",
  goneTitle: (hostName: string) => `${hostName} is not available right now`,
  goneBack: "Back to their page",
  callTitle: (hostName: string) => `Call ${hostName} now`,
  pointsTitle: "How a call now works",
  button: (paid: boolean) => (paid ? "Save my card and ask now" : "Ask now"),
  notForNow: "cannot be used for a call now",
  asking: (hostName: string) => `Asking ${hostName}…`,
  theyHaveBefore: "They have ",
  theyHaveAfter: " to answer. ",
  theirTimeUp: "Their time to answer is up; this request is ending. ",
  whileWaiting: (where: Where) => `Keep ${where === "app" ? "the app" : "this page"} open: when they accept, the call starts and it takes you there.`,
};

const CAMERA_ON_BEFORE = ", with your camera and microphone on";

function nowPointsBefore(input: { hostName: string; hostToo: boolean; where: Where }): Part[][] {
  const { hostName } = input;
  const points: Part[][] = [
    [`${hostName} has `, { bold: `${NOW.answerMinutes} minutes` }, " to accept. If they do not, the request ends by itself and nothing is held or charged."],
    ["When they accept, the call starts ", { bold: "at once" }, `${CAMERA_ON_BEFORE}. Keep ${input.where === "app" ? "the app" : "this tab"} open: it takes you to the call.`],
    ["You can cancel the request for free until it is accepted."],
  ];
  if (input.hostToo) points.push([{ bold: "You are a host too:" }, " while this request waits, and during the call, nobody can book you at this time."]);
  return points;
}

/** Since plans/194, part 5 (the founder, 30 December 2026): by the minute for the customer, per hour for the host. */
function payAfterPriceBefore(perHour: string, perMinute: string, role: "host" | "customer" = "customer"): string {
  return role === "host" ? `${perHour} per hour. The customer pays for the minutes you talk.` : `${perMinute} a minute. You pay for the minutes you talk.`;
}

function payAfterOfferBefore(hostName: string): string {
  return `${hostName} can take a call right away. They answer within ${NOW.answerMinutes} minutes and the call starts when they accept. There is no length to choose: the call goes on until one of you ends it.`;
}

const PREPAID_IN_BOX_BEFORE = "A prepaid card cannot be used for a call now. Use a credit or debit card.";

function endedInBoxBefore(reason: string | null): string {
  if (reason?.startsWith("a prepaid card cannot be used for a call now")) return PREPAID_IN_BOX_BEFORE;
  const words = (reason ?? "").trim().replace(/\.$/, "");
  return words ? `${words[0].toUpperCase()}${words.slice(1)}.` : "Your request could not be sent. Please try again.";
}

/** What a call asked for right now refused with, as bookings.ts and the box's action wrote it. */
const REFUSED_BEFORE = {
  notAvailable: "This host is not available right now.",
  takenSoon: `You have a request or a call of your own now or in the next ${PAY_AFTER.offBeforeMinutes} minutes, so you cannot ask for a call now.`,
  takenNow: `You already have a request or a call at this time, or within ${AFTER_CALL_MINUTES} minutes of it.`,
  alreadyAsking: "You already have a request for a call now. Wait for the answer, or cancel it.",
  tooManyToday: "You have asked for a lot of calls today. Please try again tomorrow.",
  cannotTake: `This host cannot take your call right now. You can ask again ${NOW.cooldownMinutes} minutes after your last request ended.`,
  notAnswered: `This host did not answer your last request. You can ask again ${NOW.cooldownMinutes} minutes after it ended.`,
  cardNotChecked: "This card could not be checked. Choose another card.",
};
const UNSURE_BEFORE = "Something went wrong, and we could not tell whether your request was sent. Please try again.";

/** A point as a reader gets it: its words in order, with which of them are stressed. (Two plain pieces side by side read as one.) */
function read(point: Part[]): Part[] {
  const out: Part[] = [];
  for (const part of point) {
    const last = out[out.length - 1];
    if (typeof part === "string" && typeof last === "string") out[out.length - 1] = last + part;
    else if (part !== "") out.push(part);
  }
  return out;
}

/** The wait's one line as the website's component writes it (src/components/now-waiting.tsx). */
const waitLine = (said: NowSaid, where: Where, seconds: number) => {
  const words = nowWaitWords(said, where);
  return say(words.row, { before: seconds > 0 ? say(words.theyHave, { clock: clockOf(seconds) }, said.language) : words.theirTimeUp, next: words.keepOpen }, said.language);
};
/** The same line as a phone app writes it, from the three pieces it has always been sent. */
const appLine = (said: NowSaid, seconds: number) => {
  const words = nowWaitWords(said, "app");
  return `${seconds > 0 ? `${words.before}${clockOf(seconds)}${words.after}` : words.up}${words.keepOpen}`;
};

describe('"Call now" as a customer reads it, word for word as before', () => {
  it("the single words and titles", () => {
    expect(CALL_NOW_WORDS.callNow).toBe(BEFORE.callNow);
    expect(NOW_WORDS.callNow).toBe(BEFORE.callNow);
    expect(NOW_WORDS.goneBack).toBe(BEFORE.goneBack);
    expect(NOW_WORDS.pointsTitle).toBe(BEFORE.pointsTitle);
    expect(NOW_WORDS.notForNow).toBe(BEFORE.notForNow);
    for (const name of ["Maya", "Hana Sato"]) {
      expect(goneSaid(ENGLISH_NOW, name)).toBe(BEFORE.goneTitle(name));
      expect(NOW_WORDS.goneTitle(name)).toBe(BEFORE.goneTitle(name));
      expect(NOW_WORDS.callTitle(name)).toBe(BEFORE.callTitle(name));
      expect(say(CALL_NOW_WORDS.title, { host: name }, "en")).toBe(BEFORE.callTitle(name));
      expect(askingSaid(ENGLISH_NOW, name)).toBe(BEFORE.asking(name));
      expect(NOW_WORDS.asking(name)).toBe(BEFORE.asking(name));
    }
    for (const paid of [false, true]) {
      expect(nowButton(ENGLISH_NOW, paid)).toBe(BEFORE.button(paid));
      expect(NOW_WORDS.button(paid)).toBe(BEFORE.button(paid));
    }
    expect(CALL_NOW_WORDS.unsure).toBe(UNSURE_BEFORE);
  });

  it("the price and the offer", () => {
    for (const [per15, perMinute] of [
      ["$20.00", "$1.33"],
      ["$2,500.00", "$166.67"],
    ])
      for (const role of ["customer", "host"] as const) {
        expect(payAfterPrice(per15, perMinute, role)).toBe(payAfterPriceBefore(per15, perMinute, role));
        expect(payAfterPrice(per15, perMinute, role, ENGLISH_NOW)).toBe(payAfterPriceBefore(per15, perMinute, role));
      }
    expect(payAfterPrice("$80.00", "$1.33")).toBe("$1.33 a minute. You pay for the minutes you talk.");
    expect(payAfterPrice("$80.00", "$1.33", "host")).toBe("$80.00 per hour. The customer pays for the minutes you talk.");
    expect(payAfterOffer("Maya")).toBe(payAfterOfferBefore("Maya"));
    expect(payAfterOffer("Maya", ENGLISH_NOW)).toBe("Maya can take a call right away. They answer within 2 minutes and the call starts when they accept. There is no length to choose: the call goes on until one of you ends it.");
  });

  it("the points, for a host who does not charge and for the first points of one who does", () => {
    for (const hostToo of [false, true])
      for (const where of ["website", "app"] as const) {
        const input = { hostName: "Hana Sato", hostToo, where };
        expect(nowPoints(input).map(read)).toEqual(nowPointsBefore(input).map(read));
        expect(nowPoints(input, ENGLISH_NOW)).toEqual(nowPoints(input));
      }
    const points = payAfterPoints({ hostName: "Maya", per15: "$20.00", perMinute: "$1.33", hostToo: true, where: "app" }).map(read);
    expect(points.slice(0, 5)).toEqual([
      ["Maya has ", { bold: "2 minutes" }, " to accept. If they do not, the request ends by itself and nothing is charged."],
      ["When they accept, the call starts ", { bold: "at once" }, ", with your camera and microphone on. Keep the app open: it takes you to the call."],
      ["You can cancel the request for free until it is accepted. After that you can end the call at any time."],
      [{ bold: "There is no length to choose." }, " The call goes on until one of you ends it or leaves it, for up to 6 hours. If Maya or you have a booked call coming up, this call ends 2 minutes before it, and the call screen says so from the start."],
      [{ bold: "You are a host too:" }, " while this request waits, and during the call, nobody can book you at this time."],
    ]);
  });

  it("the wait while it rings: the three pieces a phone app is sent, and the one line both write", () => {
    const website = nowWaitWords(ENGLISH_NOW, "website");
    expect([website.before, website.after, website.up]).toEqual([BEFORE.theyHaveBefore, BEFORE.theyHaveAfter, BEFORE.theirTimeUp]);
    expect([NOW_WORDS.theyHaveBefore, NOW_WORDS.theyHaveAfter, NOW_WORDS.theirTimeUp]).toEqual([BEFORE.theyHaveBefore, BEFORE.theyHaveAfter, BEFORE.theirTimeUp]);
    for (const where of ["website", "app"] as const) {
      expect(nowWaitWords(ENGLISH_NOW, where).keepOpen).toBe(BEFORE.whileWaiting(where));
      expect(NOW_WORDS.whileWaiting(where)).toBe(BEFORE.whileWaiting(where));
      for (const seconds of [119, 65, 1]) expect(waitLine(ENGLISH_NOW, where, seconds)).toBe(`${BEFORE.theyHaveBefore}${clockOf(seconds)}${BEFORE.theyHaveAfter}${BEFORE.whileWaiting(where)}`);
      expect(waitLine(ENGLISH_NOW, where, 0)).toBe(`${BEFORE.theirTimeUp}${BEFORE.whileWaiting(where)}`);
    }
    expect(waitLine(ENGLISH_NOW, "website", 119)).toBe("They have 1:59 to answer. Keep this page open: when they accept, the call starts and it takes you there.");
    expect(appLine(ENGLISH_NOW, 119)).toBe("They have 1:59 to answer. Keep the app open: when they accept, the call starts and it takes you there.");
    expect(appLine(ENGLISH_NOW, 0)).toBe("Their time to answer is up; this request is ending. Keep the app open: when they accept, the call starts and it takes you there.");
  });

  it("a request that ended at its card, said in the box", () => {
    expect(PREPAID_IN_BOX).toBe(PREPAID_IN_BOX_BEFORE);
    for (const reason of [null, "", "  ", "a prepaid card cannot be used for a call now: use a credit or debit card", "the bank said no to this card.", "this card could not be checked", ...Object.values(REFUSED_BEFORE)]) {
      expect(endedInBox(reason), String(reason)).toBe(endedInBoxBefore(reason));
      expect(endedInBox(reason, ENGLISH_NOW), String(reason)).toBe(endedInBoxBefore(reason));
      expect(endedInBoxFor(reason, "en"), String(reason)).toBe(endedInBoxBefore(reason));
    }
  });
});

describe("what a call asked for right now refuses with (in the area \"booking-refusals\")", () => {
  const filled = (name: keyof typeof NOW_REFUSALS) => say(NOW_REFUSALS[name] as string, (NOW_REFUSAL_VALUES as Record<string, Record<string, number>>)[name] ?? {}, "en");

  it("each reads in English as it was thrown before, with the numbers of the rules", () => {
    expect(Object.keys(NOW_REFUSALS).sort()).toEqual(Object.keys(REFUSED_BEFORE).sort());
    for (const name of Object.keys(NOW_REFUSALS) as (keyof typeof NOW_REFUSALS)[]) expect(filled(name), name).toBe(REFUSED_BEFORE[name]);
    expect(filled("takenSoon")).toBe("You have a request or a call of your own now or in the next 10 minutes, so you cannot ask for a call now.");
    expect(filled("takenNow")).toBe("You already have a request or a call at this time, or within 2 minutes of it.");
    expect(filled("cannotTake")).toBe("This host cannot take your call right now. You can ask again 15 minutes after your last request ended.");
    expect(filled("notAnswered")).toBe("This host did not answer your last request. You can ask again 15 minutes after it ended.");
  });

  it("a refusal knows its sentence and its number, and its message is the English one", () => {
    const refusal = new Refusal(NOW_REFUSALS.cannotTake, NOW_REFUSAL_VALUES.cannotTake);
    expect(refusal.message).toBe(REFUSED_BEFORE.cannotTake);
    expect(isRefusal(refusal, NOW_REFUSALS.cannotTake)).toBe(true);
    expect(isRefusal(refusal, NOW_REFUSALS.notAnswered)).toBe(false);
    expect(refusalSaid(refusal, "en")).toBe(refusal.message);
    // A made-up translation, only to show that the number goes where another language puts it. No translation file is read.
    const german = translated(NOW_REFUSALS, { cannotTake: [NOW_REFUSALS.cannotTake, "Erst {minutes, plural, one {# Minute} other {# Minuten}} nach Ihrer letzten Anfrage können Sie wieder fragen."] });
    expect(say(german.cannotTake as string, refusal.values, "de")).toBe("Erst 15 Minuten nach Ihrer letzten Anfrage können Sie wieder fragen.");
  });

  it("is an area made for refusals, so the box and the apps' door find its sentences", () => {
    // The sentences stand once, in booking's own area of refusals (piece 2h): a refusal is never said two ways.
    expect(refusalAreas()).toContain("booking-refusals");
    expect(refusalAreas()).not.toContain("call-now-refusals");
    for (const sentence of Object.values(NOW_REFUSALS)) expect(Object.values(AREAS["booking-refusals"])).toContain(sentence);
    // Until a round of translating, a reader of another language is shown the English sentence, whole.
    expect(refusalSaid(new Refusal(NOW_REFUSALS.notAvailable), "de")).toBe("This host is not available right now.");
    expect(refusalSaid(new Refusal(NOW_REFUSALS.takenNow, NOW_REFUSAL_VALUES.takenNow), "de")).toBe(REFUSED_BEFORE.takenNow);
  });

  it("a reason kept in English on a request that ended is read back as the refusal it was", () => {
    for (const name of Object.keys(NOW_REFUSALS) as (keyof typeof NOW_REFUSALS)[]) {
      const again = storedNowRefusal(REFUSED_BEFORE[name]);
      expect(again && isRefusal(again, NOW_REFUSALS[name]), name).toBe(true);
      expect(again?.message, name).toBe(REFUSED_BEFORE[name]);
    }
    // Any other reason is no refusal of a call now: the box shows it as it was stored.
    for (const reason of [null, "", "the bank said no to this card", "a prepaid card cannot be used for a call now: use a credit or debit card"]) expect(storedNowRefusal(reason)).toBeNull();
    expect(endedInBoxFor("the bank said no to this card", "de")).toBe("The bank said no to this card.");
  });
});

describe("the areas of \"Call now\"", () => {
  it("are listed, and the server reads them for a language", () => {
    expect(AREAS["call-now"]).toBe(CALL_NOW_WORDS);
    expect(nowSaid("en")).toEqual(ENGLISH_NOW);
    // No translation exists yet: another language is handed the English sentences.
    expect(nowSaid("de").now.callNow).toBe("Call now");
    expect(nowSaid("de").terms.nothingNow).toBe(NOW_CARD_TERMS_WORDS.nothingNow);
    // (A sentence that counts keeps counting the English way while it is English.)
    expect(payAfterOffer("Maya", nowSaid("de"))).toBe(payAfterOfferBefore("Maya"));
    expect(payAfterPoints({ hostName: "Maya", per15: "$20.00", perMinute: "$1.33", hostToo: true, where: "website" }, nowSaid("de"))).toEqual(payAfterPoints({ hostName: "Maya", per15: "$20.00", perMinute: "$1.33", hostToo: true, where: "website" }));
    expect(nowSaid("de").language).toBe("de");
  });

  it("hold sentences only, each sound English for a translating round", () => {
    for (const area of [CALL_NOW_WORDS, NOW_REFUSALS]) {
      const all = sentencesOf(area);
      expect(all.length).toBeGreaterThan(0);
      for (const { name, english } of all) {
        expect(typeof english, name).toBe("string");
        expect(faultsOfEnglish(english), name).toEqual([]);
      }
    }
    // Every entry is a sentence or a group of sentences: no function, no number, no list.
    const plain = (value: unknown): boolean => typeof value === "string" || (value !== null && typeof value === "object" && !Array.isArray(value) && Object.values(value).every(plain));
    expect(plain(CALL_NOW_WORDS)).toBe(true);
    expect(Object.values(NOW_REFUSALS).every((one) => typeof one === "string")).toBe(true);
  });

  it("a translated sentence may put its name, its number, its stressed words and its clock in another order", () => {
    const german: NowSaid = {
      ...ENGLISH_NOW,
      language: "de",
      now: translated(CALL_NOW_WORDS, {
        gone: [CALL_NOW_WORDS.gone, "Gerade nicht erreichbar: {host}"],
        price: [CALL_NOW_WORDS.price, "{perMinute} pro Minute."],
        priceHost: [CALL_NOW_WORDS.priceHost, "{perHour} pro Stunde."],
        customerPays: [CALL_NOW_WORDS.customerPays, "Der Kunde zahlt die gesprochenen Minuten."],
        offer: [CALL_NOW_WORDS.offer, "In {minutes, plural, one {# Minute} other {# Minuten}} antwortet {host}."],
        "points.acceptNoCharge": [CALL_NOW_WORDS.points.acceptNoCharge, "Nach <b>{minutes, plural, one {# Minute} other {# Minuten}}</b> ohne Antwort von {host} endet die Anfrage."],
        "points.noLength": [CALL_NOW_WORDS.points.noLength, "Höchstens {hours, plural, one {# Stunde} other {# Stunden}}; {gap, plural, one {# Minute} other {# Minuten}} vor einem Termin von {host} ist Schluss. <b>Keine Länge zu wählen.</b>"],
        theyHave: [CALL_NOW_WORDS.theyHave, "{clock} bleiben zum Antworten."],
        theirTimeUp: [CALL_NOW_WORDS.theirTimeUp, "Die Zeit ist um."],
        keepAppOpen: [CALL_NOW_WORDS.keepAppOpen, "App offen lassen."],
        row: [CALL_NOW_WORDS.row, "{before} – {next}"],
        otherCard: [CALL_NOW_WORDS.otherCard, "Nehmen Sie eine Kredit- oder Debitkarte."],
        notSent: [CALL_NOW_WORDS.notSent, "Nicht gesendet."],
      }),
    };
    expect(goneSaid(german, "Hana")).toBe("Gerade nicht erreichbar: Hana");
    // (That the customer pays for the minutes is a sentence of the card terms, which are English here.)
    expect(payAfterPrice("$80.00", "$1.33", "customer", german)).toBe("$1.33 pro Minute. You pay for the minutes you talk.");
    expect(payAfterPrice("$80.00", "$1.33", "host", german)).toBe("$80.00 pro Stunde. – Der Kunde zahlt die gesprochenen Minuten.");
    expect(payAfterOffer("Hana", german)).toBe("In 2 Minuten antwortet Hana.");
    expect(nowPoints({ hostName: "Hana", hostToo: false, where: "website" }, german).map(read)[0]).toEqual(["Nach ", { bold: "2 Minuten" }, " ohne Antwort von Hana endet die Anfrage."]);
    expect(payAfterPoints({ hostName: "Hana", per15: "$20.00", perMinute: "$1.33", hostToo: false, where: "app" }, german).map(read)[3]).toEqual(["Höchstens 6 Stunden; 2 Minuten vor einem Termin von Hana ist Schluss. ", { bold: "Keine Länge zu wählen." }]);
    // The clock stands first in this language: the website fills the blank, and a phone app is sent the pieces around it.
    expect(waitLine(german, "app", 65)).toBe("1:05 bleiben zum Antworten. – App offen lassen.");
    expect(waitLine(german, "app", 0)).toBe("Die Zeit ist um. – App offen lassen.");
    const pieces = nowWaitWords(german, "app");
    expect([pieces.before, pieces.after, pieces.up]).toEqual(["", " bleiben zum Antworten. – ", "Die Zeit ist um. – "]);
    expect(appLine(german, 65)).toBe(waitLine(german, "app", 65));
    expect(appLine(german, 0)).toBe(waitLine(german, "app", 0));
    expect(endedInBox("a prepaid card cannot be used for a call now: use a credit or debit card", german)).toBe("A prepaid card cannot be used for a call now. Nehmen Sie eine Kredit- oder Debitkarte.");
    expect(endedInBox(null, german)).toBe("Nicht gesendet.");
  });
});
