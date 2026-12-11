import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Refusal } from "./rules";
import { APP_CONVERSATION_WORDS, appRefusalWords, CONVERSATION_WORDS, refusalWords } from "./words";
import { APP_NAME } from "@/lib/home/app-name";

const source = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("the sentences of a conversation, as the website and the app both say them", () => {
  it("the sentences that moved out of the website's pages, to the letter", () => {
    // The conversation's page.
    expect(CONVERSATION_WORDS.showEarlier).toBe("Show earlier messages");
    expect(CONVERSATION_WORDS.backToLatest).toBe("These are older messages. Back to the latest");
    expect(CONVERSATION_WORDS.noMessagesYet).toBe("No messages yet.");
    expect(CONVERSATION_WORDS.noneRemain).toBe("No messages remain. Messages are deleted 12 months after they were sent.");
    expect(CONVERSATION_WORDS.you).toBe("You");
    expect(CONVERSATION_WORDS.readTheRules).toBe("Read the rules");
    // The box.
    expect([CONVERSATION_WORDS.send, CONVERSATION_WORDS.sending]).toEqual(["Send", "Sending…"]);
    expect(CONVERSATION_WORDS.notConfirmed).toBe("We could not confirm that this was sent. Press Send again: it will not be sent twice.");
    expect(CONVERSATION_WORDS.notSentCopy).toBe("What you wrote was not sent. You can still copy it.");
    // A word the filter refuses (plan 60).
    expect(CONVERSATION_WORDS.notAllowed).toBe(`Your message was not sent. It has words that ${APP_NAME} does not allow. Please take them out and send it again.`);
    expect(CONVERSATION_WORDS.write("Hana")).toBe("Write to Hana");
    // The actions.
    expect(CONVERSATION_WORDS.muted).toBe("Done. They can write to you only around a call you booked with them.");
    expect(CONVERSATION_WORDS.unmuted).toBe("Done. They can write to you again.");
    expect(CONVERSATION_WORDS.cannotWrite).toBe("You cannot write to this person right now.");
    // The Messages page.
    expect([CONVERSATION_WORDS.messagesTitle, CONVERSATION_WORDS.conversationsTitle, CONVERSATION_WORDS.isNew]).toEqual(["Messages", "Conversations", "New"]);
  });

  it("the sentences that were here before are as they were", () => {
    expect(CONVERSATION_WORDS.staysOnConnect).toBe(`Calls and payments for them stay on ${APP_NAME}.`);
    expect(CONVERSATION_WORDS.bookATime("Hana")).toBe("Book a time with Hana");
    expect(CONVERSATION_WORDS.bookToWrite("Hana")).toBe("Book a call to write to Hana again");
    expect(CONVERSATION_WORDS.mute("Hana")).toBe("Stop messages from Hana between calls");
    expect(CONVERSATION_WORDS.unmute("Hana")).toBe("Allow messages from Hana again");
    expect(refusalWords("book_again", "Hana")).toBe("Book a call to write to Hana again.");
    expect(refusalWords("closed", "Hana")).toBe("This conversation is closed.");
    expect(refusalWords("paused", "Hana")).toBe("Your account is paused, so you cannot write. You can still read this conversation.");
  });

  it("the website's pages read the moved sentences from here, and no longer hold them themselves", () => {
    const page = source("../../app/conversations/[id]/page.tsx");
    const box = source("../../app/conversations/composer.tsx");
    const actions = source("../../app/conversations/actions.ts");
    const list = source("../../app/messages/page.tsx");
    for (const name of ["showEarlier", "backToLatest", "noMessagesYet", "noneRemain", "you", "readTheRules"]) expect(page).toContain(`CONVERSATION_WORDS.${name}`);
    for (const name of ["send", "sending", "notConfirmed", "notSentCopy", "write("]) expect(box).toContain(`CONVERSATION_WORDS.${name}`);
    for (const name of ["muted", "unmuted", "cannotWrite"]) expect(actions).toContain(`CONVERSATION_WORDS.${name}`);
    for (const name of ["messagesTitle", "conversationsTitle", "isNew"]) expect(list).toContain(`CONVERSATION_WORDS.${name}`);
    for (const sentence of [CONVERSATION_WORDS.showEarlier, CONVERSATION_WORDS.backToLatest, CONVERSATION_WORDS.noMessagesYet, CONVERSATION_WORDS.noneRemain, CONVERSATION_WORDS.readTheRules]) expect(page).not.toContain(sentence);
    for (const sentence of [CONVERSATION_WORDS.notConfirmed, CONVERSATION_WORDS.notSentCopy, CONVERSATION_WORDS.sending]) expect(box).not.toContain(sentence);
    for (const sentence of [CONVERSATION_WORDS.muted, CONVERSATION_WORDS.unmuted, CONVERSATION_WORDS.cannotWrite]) expect(actions).not.toContain(sentence);
  });

  it("what the app alone says", () => {
    expect(APP_CONVERSATION_WORDS.noConversations).toBe("You have no conversations yet. You can write to someone from a call you have with them.");
    expect(APP_CONVERSATION_WORDS.writeAgain("Hana")).toBe("You can write to Hana again around your next call.");
    expect(APP_CONVERSATION_WORDS.mayBeOld).toBe(`This may be out of date. ${APP_NAME} cannot be reached right now.`);
    expect(APP_CONVERSATION_WORDS.alerts).toBe("Tell me about new messages on my phone");
    expect(APP_CONVERSATION_WORDS.reach("help@connect.example")).toBe(`To reach ${APP_NAME}, write to help@connect.example.`);
  });

  it("holds nothing about what the apps do not have: the whole file is looked through", () => {
    const file = source("./words.ts").toLowerCase();
    for (const word of ["project", "contribut", "diary", "tip"]) expect(file).not.toContain(word);
  });
});

describe("why someone cannot write, in the app's words", () => {
  it("a customer whose 7 days are over, with a way to book in the app, reads the app's own sentence, never the website's", () => {
    expect(appRefusalWords("book_again", "Hana", true, false)).toBe("You can write to Hana again around your next call.");
  });

  it("the same customer with no way to book in the app, or after an old \"End call and report\", reads that the conversation is closed", () => {
    expect(appRefusalWords("book_again", "Hana", false, false)).toBe("This conversation is closed.");
    expect(appRefusalWords("book_again", "Hana", true, true)).toBe("This conversation is closed.");
  });

  it("no other refusal is changed by a missing way to book: each reads as on the website", () => {
    const others: Refusal[] = ["switched_off", "you_blocked", "not_taking", "closed", "paused", "page_not_public", "you_muted"];
    for (const why of others) {
      expect(appRefusalWords(why, "Hana", false, false)).toBe(refusalWords(why, "Hana"));
      expect(appRefusalWords(why, "Hana", true, false)).toBe(refusalWords(why, "Hana"));
    }
  });
});
