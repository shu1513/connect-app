import { describe, expect, it } from "vitest";
import { isRefusal, Refusal } from "@/lib/home/refusal";
import { say } from "@/lib/home/say";
import { sentenceParts } from "@/lib/home/sentence-parts";
import { AREAS } from "@/words/areas";
import { refusalAreas, refusalSaid } from "@/words/said";
import { PROPOSAL_REFUSALS } from "./proposal-refusals";
import { PROPOSAL } from "./proposal-rules";
import { proposalSaid } from "./proposal-said";
import { aroundMoment, endedSaid, ENGLISH_PROPOSAL, formSaid, MOVE_CALL_WORDS, MOVE_TERMS_WORDS, overSaid, PROPOSAL_PAGE_WORDS, type ProposalSaid, sentOverSaid, zoneInSentence } from "./proposal-words";

/**
 * "Propose another time", a proposal's page and moving a call, said in the reader's language
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3p). The English of every sentence is pinned to the
 * letter in ./proposal-words.test.ts, through the form it had before; here: what a moved screen reads, and that a
 * translation may put its words in another order.
 */

/** A made-up translation: other words, and the moment, the name and the number where another language would put them. */
const MADE_UP: ProposalSaid = {
  ...ENGLISH_PROPOSAL,
  language: "de",
  proposal: {
    ...PROPOSAL_PAGE_WORDS,
    chooseUntil: "Bis <when></when> wählen." as never,
    sentOpen: "Bis <when></when> kann {other} wählen." as never,
    listLine: "<when></when>: bis dann wählt {name}." as never,
    keyExtra: "Für {name} dazu" as never,
    send: "An {name} senden" as never,
    hint: "{hours, plural, one {# Stunde} other {# Stunden}} zum Wählen. Die Anfrage endet." as never,
    typedWrong: "Mindestens {minutes, plural, one {# Minute} other {# Minuten}}." as never,
    included: "Zeitzone: {zone}. Offene Zeiten sind dabei." as never,
    over: { ...PROPOSAL_PAGE_WORDS.over, taken_back: "Zurückgenommen von {other}." as never },
    sentOver: { ...PROPOSAL_PAGE_WORDS.sentOver, chosen: "Gewählt hat {other}." as never },
  },
  move: {
    ...MOVE_CALL_WORDS,
    included: "{zone} ist deine Zeitzone. Grün: {host} ist offen." as never,
    keyOpen: "Offen: {host}" as never,
    hintCustomer: "Bis {host} wählt, bleibt der Anruf." as never,
    hintHost: "Bis {name} wählt, bleibt der Anruf." as never,
    noneDone: "Keine passt. Der Anruf bleibt." as never,
  },
  terms: { moves: "Neu: <when></when>, dorthin zieht der Anruf." as never, same: "Sonst bleibt alles." as never },
  remove: "Entfernen",
};

describe("what a moved screen of 'Propose another time' reads", () => {
  it("the areas are listed, each with its own object, and the refusals as an area made for refusals", () => {
    expect(AREAS.proposal).toBe(PROPOSAL_PAGE_WORDS);
    expect(AREAS["move-call"]).toBe(MOVE_CALL_WORDS);
    expect(AREAS["move-terms"]).toBe(MOVE_TERMS_WORDS);
    expect(AREAS["proposal-refusals"]).toBe(PROPOSAL_REFUSALS);
    expect(refusalAreas()).toContain("proposal-refusals");
    // What a press agrees to stands apart, and holds nothing else.
    expect(MOVE_TERMS_WORDS).toEqual({ moves: "The call moves to <when></when>.", same: "Everything else stays the same." });
  });

  it("in English it hands out the areas as they are written, with the few words of other areas", () => {
    const said = proposalSaid("en");
    expect(said).toEqual(ENGLISH_PROPOSAL);
    expect([said.close, said.remove, said.open]).toEqual(["Close", "Remove", "Open"]);
    expect(said.wentWrong).toBe("Something went wrong. Nothing was changed. Please try again.");
    expect(said.proposal.pageTitle).toBe("Proposed times");
  });

  it("a sentence with a moment is whole, and the page writes the moment where the sentence has it", () => {
    expect(sentenceParts(PROPOSAL_PAGE_WORDS.chooseUntil, {}, { when: "T" }, "en")).toEqual(["Choose by ", { time: "T" }, "."]);
    expect(sentenceParts(MOVE_CALL_WORDS.mine, { other: "Sam" }, { when: "T" }, "en")).toEqual(["You proposed other times. Sam can choose until ", { time: "T" }, "."]);
    expect(sentenceParts(MOVE_TERMS_WORDS.moves, {}, { when: "T" }, "en")).toEqual(["The call moves to ", { time: "T" }, "."]);
    // In another order: the moment first, the name after it.
    expect(sentenceParts(MADE_UP.proposal.listLine, { name: "Sam" }, { when: "T" }, "de")).toEqual([{ time: "T" }, ": bis dann wählt Sam."]);
  });

  it("the apps are sent what stands before the moment and what stands after it", () => {
    expect(aroundMoment(PROPOSAL_PAGE_WORDS.sentOpen, { other: "Sam" }, "en")).toEqual({ before: "Sam can choose a time until ", after: "." });
    expect(aroundMoment(MOVE_CALL_WORDS.chooserNow, {}, "en")).toEqual({ before: "Your call is now at ", after: "." });
    expect(aroundMoment(MADE_UP.proposal.sentOpen, { other: "Sam" }, "de")).toEqual({ before: "Bis ", after: " kann Sam wählen." });
    expect(aroundMoment(MADE_UP.terms.moves, {}, "de")).toEqual({ before: "Neu: ", after: ", dorthin zieht der Anruf." });
    // A name that looks like a mark stays the letters it is.
    expect(aroundMoment(PROPOSAL_PAGE_WORDS.listLine, { name: "<when></when>" }, "en")).toEqual({ before: "<when></when> can choose until ", after: "." });
  });
});

describe("the form's sentences, filled in", () => {
  it("a host's form on a waiting request", () => {
    expect(formSaid(ENGLISH_PROPOSAL, "request", { name: "Sam", zone: "America/Los_Angeles", minutes: 30 })).toEqual({
      zone: "Pacific Time (Los Angeles)",
      included: "Your open hours are already included. Times are in your calendar's time zone, America/Los Angeles.",
      how: "Tap the calendar to add another hour, for this person only.",
      keyOpen: "My open hours",
      keyExtra: "Extra time for Sam",
      noExtra: "Drag on the calendar to add extra time.",
      noExtraTouch: "Tap the calendar to add extra time.",
      remove: "Remove",
      hint: "This ends their request. They have 24 hours to choose a time; it is then booked without asking you again.",
      tooShort: "Choose a day you can still be booked on, and a start and an end at least 30 minutes apart.",
      send: "Send to Sam",
    });
  });

  it("a host's form for a booked call says what her form on a request says, but for what follows and what is too short", () => {
    const request = formSaid(ENGLISH_PROPOSAL, "request", { name: "Sam", zone: "America/New_York", minutes: 45 });
    expect(formSaid(ENGLISH_PROPOSAL, "call-host", { name: "Sam", zone: "America/New_York", minutes: 45 })).toEqual({
      ...request,
      hint: "The call stays as it is until Sam chooses a time.",
      tooShort: "Choose a day the call can still be moved to, and a start and an end at least 45 minutes apart.",
    });
  });

  it("a customer's form for a booked call", () => {
    expect(formSaid(ENGLISH_PROPOSAL, "call-customer", { name: "Maya", zone: "America/New_York", minutes: 30 })).toEqual({
      zone: "Eastern Time (New York, Toronto)",
      included: "Green is when Maya is usually open. Times are in your time zone, America/New York.",
      how: "Tap the calendar to mark an hour you are free.",
      keyOpen: "Maya's open hours",
      keyExtra: "When I am free",
      noExtra: "Drag on the calendar to mark when you are free.",
      noExtraTouch: "Tap the calendar to mark when you are free.",
      remove: "Remove",
      hint: "The call stays as it is until Maya chooses one of your times.",
      tooShort: "Choose a day the call can still be moved to, and a start and an end at least 30 minutes apart.",
      send: "Send to Maya",
    });
    // The zone stands inside the sentence: a German reader whose sentence still waits in English keeps the English zone.
    const waits: ProposalSaid = { ...ENGLISH_PROPOSAL, language: "de" };
    expect(formSaid(waits, "request", { name: "Sam", zone: "America/Los_Angeles", minutes: 30 }).included).toBe("Your open hours are already included. Times are in your calendar's time zone, America/Los Angeles.");
    expect(formSaid(waits, "call-customer", { name: "Maya", zone: "America/New_York", minutes: 30 }).included).toBe("Green is when Maya is usually open. Times are in your time zone, America/New York.");
  });

  it("in another language the name, the number and the zone stand where that language puts them", () => {
    const hers = formSaid(MADE_UP, "request", { name: "Sam", zone: "America/Los_Angeles", minutes: 1 });
    expect(hers.keyExtra).toBe("Für Sam dazu");
    expect(hers.send).toBe("An Sam senden");
    expect(hers.hint).toBe(`${PROPOSAL.answerHours} Stunden zum Wählen. Die Anfrage endet.`);
    expect(hers.tooShort).toBe("Mindestens 1 Minute.");
    expect(hers.remove).toBe("Entfernen");
    // The zone is named plainly, never by its key: "America/Los Angeles" is only what English always wrote here.
    expect(hers.included).toBe("Zeitzone: Pacific Time (Los Angeles). Offene Zeiten sind dabei.");
    const his = formSaid(MADE_UP, "call-customer", { name: "Maya", zone: "America/Los_Angeles", minutes: 30 });
    expect(his.included).toBe("Pacific Time (Los Angeles) ist deine Zeitzone. Grün: Maya ist offen.");
    expect(his.keyOpen).toBe("Offen: Maya");
    expect(his.hint).toBe("Bis Maya wählt, bleibt der Anruf.");
    expect(formSaid(MADE_UP, "call-host", { name: "Sam", zone: "America/Los_Angeles", minutes: 30 }).hint).toBe("Bis Sam wählt, bleibt der Anruf.");
  });

  it("the time zone rule: English as it was, another language by the zone's plain name", () => {
    expect(zoneInSentence(ENGLISH_PROPOSAL, "America/Los_Angeles")).toBe("America/Los Angeles");
    expect(zoneInSentence(MADE_UP, "America/Los_Angeles")).toBe("Pacific Time (Los Angeles)");
    expect(zoneInSentence({ language: "de", zones: { ...ENGLISH_PROPOSAL.zones, names: { ...ENGLISH_PROPOSAL.zones.names, losAngeles: "Pazifische Zeit (Los Angeles)" as never } } }, "America/Los_Angeles")).toBe("Pazifische Zeit (Los Angeles)");
  });
});

describe("a proposal that is over, and one that was just ended", () => {
  it("for the one who would have chosen", () => {
    expect(overSaid(ENGLISH_PROPOSAL, "request", "chosen", "Maya")).toBe("A time was chosen, and the call is booked.");
    expect(overSaid(ENGLISH_PROPOSAL, "request", "taken_back", "Maya")).toBe("Maya took back the proposed times. Nothing was booked.");
    expect(overSaid(ENGLISH_PROPOSAL, "call", "none", "Maya")).toBe("You said none of these times work. Your call stays as it is.");
    expect(overSaid(ENGLISH_PROPOSAL, "call", "taken_back", "Maya")).toBe("Maya took back the proposed times. Your call stays as it is.");
    expect(overSaid(ENGLISH_PROPOSAL, "call", "ran_out", "Maya")).toBe("The time to choose has passed. Your call stays as it is.");
    expect(overSaid(ENGLISH_PROPOSAL, "request", "replaced", "Maya")).toBe("These times can no longer be chosen.");
    expect(overSaid(MADE_UP, "request", "taken_back", "Maya")).toBe("Zurückgenommen von Maya.");
  });

  it("for the one who sent it", () => {
    expect(sentOverSaid(ENGLISH_PROPOSAL, "request", "chosen", "Sam")).toBe("Sam chose a time, and the call is booked.");
    expect(sentOverSaid(ENGLISH_PROPOSAL, "request", "taken_back", "Sam")).toBe("You took this proposal back. Nothing was booked.");
    expect(sentOverSaid(ENGLISH_PROPOSAL, "call", "none", "Sam")).toBe("Sam answered that none of the times work. Your call stays as it is.");
    expect(sentOverSaid(ENGLISH_PROPOSAL, "call", "ran_out", "Sam")).toBe("Sam did not choose in time. Your call stays as it is.");
    expect(sentOverSaid(ENGLISH_PROPOSAL, "call", "replaced", "Sam")).toBe("These times can no longer be chosen.");
    expect(sentOverSaid(MADE_UP, "request", "chosen", "Sam")).toBe("Gewählt hat Sam.");
  });

  it("what the one who ended it reads: a booked call stays as it is, and the sentence says so", () => {
    expect(endedSaid(ENGLISH_PROPOSAL, "request", "none")).toBe("Answered: none of the times work. Nothing was booked.");
    expect(endedSaid(ENGLISH_PROPOSAL, "request", "taken_back")).toBe("Taken back. Nothing was booked.");
    expect(endedSaid(ENGLISH_PROPOSAL, "call", "none")).toBe("Answered: none of the times work. Your call stays as it is.");
    expect(endedSaid(ENGLISH_PROPOSAL, "call", "taken_back")).toBe("Taken back. Your call stays as it is.");
    expect(endedSaid(MADE_UP, "call", "none")).toBe("Keine passt. Der Anruf bleibt.");
  });
});

describe("what proposing, answering and moving are refused with", () => {
  it("a refusal knows its sentence and its number, and its message is the English one", () => {
    const tooLate = new Refusal(PROPOSAL_REFUSALS.tooLate, { hours: PROPOSAL.lastBeforeCallHours });
    expect(tooLate.message).toBe("A call can be moved until 2 hours before it starts.");
    expect(isRefusal(tooLate, PROPOSAL_REFUSALS.tooLate)).toBe(true);
    expect(isRefusal(tooLate, PROPOSAL_REFUSALS.notMovable)).toBe(false);
    expect(refusalSaid(tooLate, "en")).toBe(tooLate.message);
    expect(new Refusal(PROPOSAL_REFUSALS.tooManyStretches, { most: PROPOSAL.stretchesAtMost }).message).toBe("A proposal can hold up to 30 added times. Remove some and send again.");
    expect(new Refusal(PROPOSAL_REFUSALS.needOne, { minutes: 30 }).message).toBe("Mark at least one time you are free, 30 minutes or longer.");
    expect(new Refusal(PROPOSAL_REFUSALS.needOne, { minutes: 1 }).message).toBe("Mark at least one time you are free, 1 minute or longer.");
    // A changed time zone is found by its sentence, not by its English text.
    expect(isRefusal(new Refusal(PROPOSAL_REFUSALS.zoneChanged), PROPOSAL_REFUSALS.zoneChanged)).toBe(true);
    expect(isRefusal(new Error(PROPOSAL_REFUSALS.zoneChanged), PROPOSAL_REFUSALS.zoneChanged)).toBe(false);
  });

  it("the host who is taken at every marked time is named, and where her name cannot be read nobody is", () => {
    const named = new Refusal(PROPOSAL_REFUSALS.hostTaken, { host: "Maya" });
    expect(named.message).toBe("Maya is taken at every time you marked. Mark another time and send again.");
    expect(new Refusal(PROPOSAL_REFUSALS.hostTakenNameless).message).toBe("The host is taken at every time you marked. Mark another time and send again.");
    // In another language her name stands where that language puts it.
    expect(say("Zu jeder markierten Zeit ist {host} vergeben." as string, named.values, "de")).toBe("Zu jeder markierten Zeit ist Maya vergeben.");
    // Until a round of translating, a reader of another language is shown the English sentence, whole.
    expect(refusalSaid(named, "de")).toBe(named.message);
  });

  it("every entry is a sentence, and none stands twice", () => {
    const all = Object.values(PROPOSAL_REFUSALS);
    for (const one of all) expect(typeof one).toBe("string");
    expect(new Set(all).size).toBe(all.length);
  });
});
