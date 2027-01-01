import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MESSAGE_REFUSALS, type MessageRefusals } from "./refusal-words";
import type { Refusal } from "./rules";
import { MESSAGES_TERMS, type MessagesTerms } from "./terms-words";
import { appRefusalWords, limitWords, notAllowedWords, refusalWords, tooLongWords } from "./words";
import { APP_NAME } from "@/lib/home/app-name";
import { HOME_HOST_WORDS, messageToSaid } from "@/lib/home/home-host-words";
import { MESSAGES_WORDS } from "@/lib/home/messages-words";
import { say } from "@/lib/home/say";
import { sentencesOf, translated } from "@/lib/home/translated";
import { AREAS } from "@/words/areas";

const source = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

// The sentences stand in the areas "messages", "messages-refusals" and "messages-terms" since plans/171, part 4,
// piece 4e. English is what the website and the app said before, to the letter.
describe("the sentences of a conversation, as the website and the app both say them", () => {
  it("the sentences that moved out of the website's pages, to the letter", () => {
    // The conversation's page.
    expect(MESSAGES_WORDS.showEarlier).toBe("Show earlier messages");
    expect(MESSAGES_WORDS.backToLatest).toBe("These are older messages. Back to the latest");
    expect(MESSAGES_WORDS.noMessagesYet).toBe("No messages yet.");
    expect(MESSAGES_WORDS.noneRemain).toBe("No messages remain. Messages are deleted 12 months after they were sent.");
    expect(AREAS.room.chatYou).toBe("Me");
    // The box.
    expect([AREAS.room.chatSend, AREAS["sign-in"].sending]).toEqual(["Send", "Sending…"]);
    expect(MESSAGES_WORDS.notConfirmed).toBe("We could not confirm that this was sent. Press Send again: it will not be sent twice.");
    expect(MESSAGES_WORDS.notSentCopy).toBe("What you wrote was not sent. You can still copy it.");
    // A word the filter refuses (plan 60).
    expect(notAllowedWords(MESSAGES_TERMS, "en")).toBe(`Your message was not sent. It has words that ${APP_NAME} does not allow. Please take them out and send it again.`);
    expect(messageToSaid(HOME_HOST_WORDS, "Hana", "en")).toBe("Message Hana");
    // The actions.
    expect(MESSAGES_WORDS.muted).toBe("Done. They can write to you only around a call you booked with them.");
    expect(MESSAGES_WORDS.unmuted).toBe("Done. They can write to you again.");
    expect(MESSAGE_REFUSALS.cannotWrite).toBe("You cannot write to this person right now.");
    expect(MESSAGE_REFUSALS.signedOut).toBe("You are not signed in any more. Copy what you typed, sign in again, and then send it.");
    // The Messages page.
    expect([AREAS.frame.messages, MESSAGES_WORDS.conversationsTitle, MESSAGES_WORDS.isNew]).toEqual(["Messages", "Conversations", "New"]);
  });

  it("the sentences that were here before are as they were", () => {
    // (The line beside the box, "Calls and payments for them stay on …", was taken away: the founder, 21 December 2026.)
    expect("staysOnConnect" in MESSAGES_WORDS).toBe(false);
    expect(say(MESSAGES_WORDS.bookATime, { name: "Hana" }, "en")).toBe("Book a time with Hana");
    expect(say(MESSAGES_WORDS.bookToWrite, { name: "Hana" }, "en")).toBe("Book a call to write to Hana again");
    expect(say(MESSAGES_WORDS.mute, { name: "Hana" }, "en")).toBe("Stop messages from Hana between calls");
    expect(say(MESSAGES_WORDS.unmute, { name: "Hana" }, "en")).toBe("Allow messages from Hana again");
    expect(refusalWords(MESSAGE_REFUSALS, "book_again", "Hana", "en")).toBe("Book a call to write to Hana again.");
    expect(refusalWords(MESSAGE_REFUSALS, "closed", "Hana", "en")).toBe("This conversation is closed.");
    expect(refusalWords(MESSAGE_REFUSALS, "paused", "Hana", "en")).toBe("Your account is paused, so you cannot write. You can still read this conversation.");
  });

  it("every reason a person cannot write, every limit, and what a message that was not sent is answered with, to the letter", () => {
    expect(refusalWords(MESSAGE_REFUSALS, "switched_off", "Hana", "en")).toBe("Messages are switched off for the moment. You can still read this conversation.");
    expect(refusalWords(MESSAGE_REFUSALS, "you_blocked", "Hana", "en")).toBe("You blocked this person.");
    expect(refusalWords(MESSAGE_REFUSALS, "not_taking", "Hana", "en")).toBe("Hana is not taking messages right now.");
    expect(refusalWords(MESSAGE_REFUSALS, "page_not_public", "Cory", "en")).toBe("Your page is not public right now, so you can write to Cory only around a call.");
    expect(refusalWords(MESSAGE_REFUSALS, "you_muted", "Hana", "en")).toBe("You stopped messages from Hana between calls.");
    expect(limitWords(MESSAGE_REFUSALS, "in_a_row", "Hana", "en")).toBe("You have sent 5 messages in a row. You can write again when Hana has answered.");
    expect(limitWords(MESSAGE_REFUSALS, "wakes", "Hana", "en")).toBe("You have written to a lot of people today. Please try again tomorrow.");
    expect(limitWords(MESSAGE_REFUSALS, "minute", "Hana", "en")).toBe("That was a lot of messages in a short time. Please wait a minute.");
    expect(limitWords(MESSAGE_REFUSALS, "day", "Hana", "en")).toBe("You have sent a lot of messages today. Please try again tomorrow.");
    // The number stands as it always did: "2000", with no comma.
    expect(tooLongWords(MESSAGE_REFUSALS, "en")).toBe("Please keep a message under 2000 characters.");
    expect(MESSAGE_REFUSALS.notFound).toBe("This conversation is not there.");
    expect(MESSAGE_REFUSALS.wrong).toBe("Something went wrong. Your message was not sent. Please try again.");
    // A message with nothing in it is refused with the sentence of an empty post: it stands once, in that area.
    expect(AREAS["posts-refusals"].nothing).toBe("Write something first.");
    expect(sentencesOf(MESSAGE_REFUSALS).map((one) => one.english)).not.toContain("Write something first.");
  });

  it("someone whose name may not be shown is named at the start of the one sentence that begins with the name, in the form for that place", () => {
    expect(refusalWords(MESSAGE_REFUSALS, "not_taking", "this customer", "en", "This customer")).toBe("This customer is not taking messages right now.");
    expect(refusalWords(MESSAGE_REFUSALS, "page_not_public", "this customer", "en", "This customer")).toBe("Your page is not public right now, so you can write to this customer only around a call.");
    expect(appRefusalWords(MESSAGE_REFUSALS, "not_taking", "this host", false, false, "en", "This host")).toBe("This host is not taking messages right now.");
    expect(appRefusalWords(MESSAGE_REFUSALS, "book_again", "this host", true, false, "en", "This host")).toBe("You can write to this host again around your next call.");
  });

  it("a translation may put the name and the number elsewhere, and a sentence that still waits is said in English", () => {
    // A made-up German: the name last, where English begins with it; the number after the name.
    const german = {
      ...MESSAGE_REFUSALS,
      why: { ...MESSAGE_REFUSALS.why, not_taking: "Im Moment nimmt keine Nachrichten an: {name}", page_not_public: "An {name} kannst du nur rund um einen Anruf schreiben." },
      limit: { ...MESSAGE_REFUSALS.limit, in_a_row: "{name} hat noch nicht geantwortet: {n, plural, one {# Nachricht} other {# Nachrichten}} in Folge." },
      tooLong: "Höchstens {max, plural, one {{max} Zeichen} other {{max} Zeichen}} bitte.",
      writeAgain: "Rund um deinen nächsten Anruf kannst du {name} wieder schreiben.",
    } as unknown as MessageRefusals;
    expect(refusalWords(german, "not_taking", "dieser Kunde", "de", "Dieser Kunde")).toBe("Im Moment nimmt keine Nachrichten an: Dieser Kunde");
    expect(refusalWords(german, "page_not_public", "Cory", "de")).toBe("An Cory kannst du nur rund um einen Anruf schreiben.");
    expect(limitWords(german, "in_a_row", "Hana", "de")).toBe("Hana hat noch nicht geantwortet: 5 Nachrichten in Folge.");
    expect(tooLongWords(german, "de")).toBe("Höchstens 2000 Zeichen bitte.");
    expect(appRefusalWords(german, "book_again", "Hana", true, false, "de")).toBe("Rund um deinen nächsten Anruf kannst du Hana wieder schreiben.");
    // Not translated yet: English, whole.
    expect(refusalWords(german, "closed", "Hana", "de")).toBe("This conversation is closed.");
    const terms = { notAllowed: "{app} erlaubt Wörter nicht, die in deiner Nachricht stehen." } as unknown as MessagesTerms;
    expect(notAllowedWords(terms, "de")).toBe(`${APP_NAME} erlaubt Wörter nicht, die in deiner Nachricht stehen.`);
  });

  it("a stand-in for someone without a name follows the sentence it goes into: English while that sentence still waits", () => {
    // A made-up German in which the stand-ins are translated and only one of the sentences is.
    const inWords = (inside: string) => (inside === "de" ? "diesen Kunden" : "this customer");
    const first = (inside: string) => (inside === "de" ? "Dieser Kunde" : "This customer");
    const german = translated(MESSAGE_REFUSALS, { "why.you_muted": [MESSAGE_REFUSALS.why.you_muted, "Zwischen Anrufen hast du Nachrichten von {name} abgestellt."] });
    // Every sentence that waits comes out wholly English, the one at whose start the name stands too.
    expect(refusalWords(german, "not_taking", inWords, "de", first)).toBe("This customer is not taking messages right now.");
    expect(refusalWords(german, "page_not_public", inWords, "de", first)).toBe("Your page is not public right now, so you can write to this customer only around a call.");
    expect(refusalWords(german, "book_again", inWords, "de", first)).toBe("Book a call to write to this customer again.");
    expect(limitWords(german, "in_a_row", inWords, "de")).toBe("You have sent 5 messages in a row. You can write again when this customer has answered.");
    expect(appRefusalWords(german, "book_again", inWords, true, false, "de", first)).toBe("You can write to this customer again around your next call.");
    expect(appRefusalWords(german, "not_taking", inWords, false, false, "de", first)).toBe("This customer is not taking messages right now.");
    expect(messageToSaid(translated(HOME_HOST_WORDS, {}), inWords, "de")).toBe("Message this customer");
    // The sentence that is translated takes the reader's stand-in.
    expect(refusalWords(german, "you_muted", inWords, "de", first)).toBe("Zwischen Anrufen hast du Nachrichten von diesen Kunden abgestellt.");
    expect(messageToSaid(translated(HOME_HOST_WORDS, { messageTo: [HOME_HOST_WORDS.messageTo, "Nachricht an {name}"] }), inWords, "de")).toBe("Nachricht an diesen Kunden");
    // English is English, and a name is the name whatever waits.
    expect(refusalWords(MESSAGE_REFUSALS, "not_taking", inWords, "en", first)).toBe("This customer is not taking messages right now.");
    expect(limitWords(german, "in_a_row", "Hana", "de")).toBe("You have sent 5 messages in a row. You can write again when Hana has answered.");
    expect(messageToSaid(translated(HOME_HOST_WORDS, {}), "Hana", "de")).toBe("Message Hana");
  });

  it("the website's pages read the moved sentences from their areas, and no longer hold them themselves", () => {
    const page = source("../../app/conversations/[id]/page.tsx");
    const box = source("../../app/conversations/composer.tsx");
    const actions = source("../../app/conversations/actions.ts");
    const list = source("../../app/messages/page.tsx");
    for (const name of ["showEarlier", "backToLatest", "noMessagesYet", "noneRemain"]) expect(page).toContain(`said.${name}`);
    expect(page).toContain('words(language, "room").chatYou');
    // The box runs in the browser: the page hands it its sentences, whole.
    expect(page).toContain("said={composerSaid(said, {");
    for (const name of ["send", "sending", "notConfirmed", "kept", "label"]) expect(box).toContain(`said.${name}`);
    expect(box).not.toContain("@/words/areas");
    for (const name of ["muted", "unmuted"]) expect(actions).toContain(`said.${name}`);
    expect(actions).toContain('words(await viewerLanguage(), "messages-refusals").cannotWrite');
    // (The heading "Conversations" left the page with plans/202: the conversations and the app's own line are one list.)
    for (const name of ["isNew", "noMessages"]) expect(list).toContain(`said.${name}`);
    expect(list).toContain('words(language, "frame").messages');
    for (const sentence of [MESSAGES_WORDS.showEarlier, MESSAGES_WORDS.backToLatest, MESSAGES_WORDS.noMessagesYet, MESSAGES_WORDS.noneRemain, MESSAGES_WORDS.allMessages]) expect(page).not.toContain(sentence);
    for (const sentence of [MESSAGES_WORDS.notConfirmed, MESSAGES_WORDS.notSentCopy, "Sending…"]) expect(box).not.toContain(sentence);
    for (const sentence of [MESSAGES_WORDS.muted, MESSAGES_WORDS.unmuted, MESSAGE_REFUSALS.cannotWrite, MESSAGE_REFUSALS.signedOut]) expect(actions).not.toContain(sentence);
    for (const sentence of [MESSAGES_WORDS.noMessages, "These are your latest", ">New<", "From ${APP_NAME}"]) expect(list).not.toContain(sentence);
  });

  it("what the app alone says", () => {
    expect(MESSAGES_WORDS.app.noConversations).toBe("You have no conversations yet. You can write to someone from a call you have with them.");
    expect(say(MESSAGE_REFUSALS.writeAgain, { name: "Hana" }, "en")).toBe("You can write to Hana again around your next call.");
    expect(say(MESSAGES_WORDS.app.mayBeOld, { app: APP_NAME }, "en")).toBe(`This may be out of date. ${APP_NAME} cannot be reached right now.`);
    expect(MESSAGES_WORDS.app.alerts).toBe("Tell me about new messages on my phone");
    expect(say(MESSAGES_WORDS.app.reach, { app: APP_NAME, address: "help@connect.example" }, "en")).toBe(`To reach ${APP_NAME}, write to help@connect.example.`);
  });

  it("holds nothing about what the apps do not have: the whole of each file is looked through", () => {
    for (const path of ["./words.ts", "./refusal-words.ts", "./terms-words.ts", "../home/messages-words.ts"]) {
      const file = source(path).toLowerCase();
      for (const word of ["project", "contribut", "diary", "tip"]) expect(file, path).not.toContain(word);
    }
  });

  it("the three areas are in the list, the two the server alone says under names that say so, and no sentence stands in two of them", () => {
    expect(AREAS.messages).toBe(MESSAGES_WORDS);
    expect(AREAS["messages-refusals"]).toBe(MESSAGE_REFUSALS);
    expect(AREAS["messages-terms"]).toBe(MESSAGES_TERMS);
    // What a person is told about their own words being held back is the one sentence of its own area.
    expect(sentencesOf(MESSAGES_TERMS).map((one) => one.name)).toEqual(["notAllowed"]);
    const all = [...sentencesOf(MESSAGES_WORDS), ...sentencesOf(MESSAGE_REFUSALS), ...sentencesOf(MESSAGES_TERMS)].map((one) => one.english);
    expect(new Set(all).size).toBe(all.length);
  });
});

describe("why someone cannot write, in the app's words", () => {
  it("a customer whose 7 days are over, with a way to book in the app, reads the app's own sentence, never the website's", () => {
    expect(appRefusalWords(MESSAGE_REFUSALS, "book_again", "Hana", true, false, "en")).toBe("You can write to Hana again around your next call.");
  });

  it("the same customer with no way to book in the app, or after an old \"End call and report\", reads that the conversation is closed", () => {
    expect(appRefusalWords(MESSAGE_REFUSALS, "book_again", "Hana", false, false, "en")).toBe("This conversation is closed.");
    expect(appRefusalWords(MESSAGE_REFUSALS, "book_again", "Hana", true, true, "en")).toBe("This conversation is closed.");
  });

  it("no other refusal is changed by a missing way to book: each reads as on the website", () => {
    const others: Refusal[] = ["switched_off", "you_blocked", "not_taking", "closed", "paused", "page_not_public", "you_muted"];
    for (const why of others) {
      expect(appRefusalWords(MESSAGE_REFUSALS, why, "Hana", false, false, "en")).toBe(refusalWords(MESSAGE_REFUSALS, why, "Hana", "en"));
      expect(appRefusalWords(MESSAGE_REFUSALS, why, "Hana", true, false, "en")).toBe(refusalWords(MESSAGE_REFUSALS, why, "Hana", "en"));
    }
  });
});
