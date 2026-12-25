import { describe, expect, it } from "vitest";
import { PROPOSAL } from "@/lib/booking/proposal-rules";
import { INVITE_WORDS } from "@/lib/booking/proposal-words";
import { AREAS, type Area } from "@/words/areas";
import { aroundWhen } from "./home-words";
import { INVITE_HOURS_WORDS } from "./invite-hours";
import { INVITE_PAGE_WORDS, inviteChooseTitleSaid, inviteHintSaid, inviteLineSaid, inviteSendSaid, inviteTitleSaid } from "./invite-words";
import { say } from "./say";
import { TIME_WORDS } from "./time-words";
import { sentencesOf, translated } from "./translated";

const W = INVITE_PAGE_WORDS;

// Made-up translations, only to show that the blanks go where another language puts them. No translation file is read.
const GERMAN = translated(INVITE_PAGE_WORDS, {
  askedFor: [W.askedFor, "<when></when> war gewünscht"],
  title: [W.title, "{name} einladen"],
  chooseTitle: [W.chooseTitle, "Ein Gespräch von {minutes, plural, one {# Minute} other {# Minuten}}: {host} lädt dich ein."],
  hoursLine: [W.hoursLine, "Nimm {more} in deine Woche auf, um {name} einzuladen."],
  hoursSend: [W.hoursSend, "Speichern und {name} einladen"],
});
const GERMAN_TIME = translated(TIME_WORDS, {
  moreMinutes: [TIME_WORDS.moreMinutes, "{minutes, plural, one {# weitere Minute} other {# weitere Minuten}}"],
  moreHours: [TIME_WORDS.moreHours, "{hours, plural, one {# weitere Stunde} other {# weitere Stunden}}"],
});

describe("inviting a person, as sentences (plans/171, part 3, piece 3o)", () => {
  it("each sentence reads in English as the screens said it before", () => {
    expect(INVITE_PAGE_WORDS).toEqual({
      listTitle: "Earlier requests",
      askedFor: "Asked for <when></when>",
      button: "Invite",
      title: "Invite {name}",
      hint: "They have {hours, plural, one {# hour} other {# hours}} to choose a time, and the call is then booked without another step from you.",
      sent: "Sent. They were told which times they can choose from.",
      chooseTitle: "{host} invites you to a {minutes, plural, one {#-minute} other {#-minute}} call:",
      homeLine: "Invites you to a call.",
      theirs: "{host} invites you to a call.",
      hoursLine: "To invite {name}, add {more} to your week.",
      hoursSend: "Save and invite {name}",
      leave: "Leave without inviting?",
      leaveAsk: "The time you marked will be lost.",
      notKnown: "We could not tell whether that was done. Go back and look at what the screen shows before you try again.",
    });
  });

  it("filled in, each is what a person read before, to the letter", () => {
    expect(inviteTitleSaid(W, "Sam", "en")).toBe("Invite Sam");
    expect(inviteHintSaid(W, PROPOSAL.answerHours, "en")).toBe("They have 24 hours to choose a time, and the call is then booked without another step from you.");
    expect(inviteChooseTitleSaid(W, "Hanna", 30, "en")).toBe("Hanna invites you to a 30-minute call:");
    expect(say(W.theirs, { host: "Hanna" }, "en")).toBe("Hanna invites you to a call.");
    expect(inviteSendSaid(W, "Sam", "en")).toBe("Save and invite Sam");
    expect(inviteLineSaid(W, TIME_WORDS, "Sam", 30, "en")).toBe("To invite Sam, add 30 more minutes to your week.");
    expect(inviteLineSaid(W, TIME_WORDS, "Ben", 150, "en")).toBe("To invite Ben, add 2 more hours and 30 minutes to your week.");
    expect(inviteLineSaid(W, TIME_WORDS, "Ben", 60, "en")).toBe("To invite Ben, add 1 more hour to your week.");
    // "Asked for ", and the moment the reader's own device writes.
    expect(aroundWhen(W.askedFor)).toEqual({ before: "Asked for ", after: "" });
  });

  it("another language puts the name, the length and the moment in its own order", () => {
    expect(inviteTitleSaid(GERMAN, "Sam", "de")).toBe("Sam einladen");
    expect(inviteChooseTitleSaid(GERMAN, "Hanna", 30, "de")).toBe("Ein Gespräch von 30 Minuten: Hanna lädt dich ein.");
    expect(inviteSendSaid(GERMAN, "Sam", "de")).toBe("Speichern und Sam einladen");
    expect(aroundWhen(GERMAN.askedFor)).toEqual({ before: "", after: " war gewünscht" });
    expect(inviteLineSaid(GERMAN, GERMAN_TIME, "Sam", 30, "de")).toBe("Nimm 30 weitere Minuten in deine Woche auf, um Sam einzuladen.");
    expect(inviteLineSaid(GERMAN, GERMAN_TIME, "Sam", 60, "de")).toBe("Nimm 1 weitere Stunde in deine Woche auf, um Sam einzuladen.");
    // A sentence nobody has translated is said in English, whole.
    expect(GERMAN.sent).toBe(W.sent);
  });

  it("while the line still waits in English, the stretch of time inside it is English too", () => {
    // The words of time are translated already, the line is not: nobody reads a sentence that is half one language and half another.
    expect(inviteLineSaid(W, GERMAN_TIME, "Sam", 30, "de")).toBe("To invite Sam, add 30 more minutes to your week.");
  });

  it("is a listed area of sentences only, and a sentence stands once", () => {
    expect(AREAS.invite).toBe(INVITE_PAGE_WORDS);
    for (const [name, words] of Object.entries(INVITE_PAGE_WORDS)) expect(typeof words, name).toBe("string");
    const others = (Object.keys(AREAS) as Area[]).filter((area) => area !== "invite");
    const elsewhere = new Set(others.flatMap((area) => sentencesOf(AREAS[area]).map((one) => one.english)));
    expect(sentencesOf(INVITE_PAGE_WORDS).map((one) => one.english).filter((english) => elsewhere.has(english))).toEqual([]);
    // The words it shares stand where they were written first.
    expect([AREAS["move-call"].theirsChoose, AREAS["home-calendar"].close, AREAS["propose-form"].unsentStay, AREAS.room.leave]).toEqual(["Choose a time", "Close", "Stay", "Leave"]);
  });

  it("the English forms kept for the check scripts are these sentences, said in English", () => {
    expect([INVITE_WORDS.listTitle, INVITE_WORDS.button, INVITE_WORDS.sent, INVITE_WORDS.homeLine, INVITE_WORDS.homeButton]).toEqual(["Earlier requests", "Invite", "Sent. They were told which times they can choose from.", "Invites you to a call.", "Choose a time"]);
    expect(INVITE_WORDS.hint).toBe(inviteHintSaid(W, PROPOSAL.answerHours, "en"));
    expect(INVITE_WORDS.chooseTitle("Hanna", 30)).toBe("Hanna invites you to a 30-minute call:");
    expect([INVITE_HOURS_WORDS.title("Sam"), INVITE_HOURS_WORDS.send("Sam"), INVITE_HOURS_WORDS.line("Sam", 90)]).toEqual(["Invite Sam", "Save and invite Sam", "To invite Sam, add 1 more hour and 30 minutes to your week."]);
  });
});
