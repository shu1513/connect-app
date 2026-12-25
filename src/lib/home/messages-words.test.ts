import { describe, expect, it } from "vitest";
import { APP_NAME } from "./app-name";
import { composerSaid, fromAppSaid, latestSaid, MESSAGE_REMOVED, MESSAGES_WORDS, namedSaid, newOnesSaid, rowSaid, storedSaid, type MessagesWords } from "./messages-words";
import { say } from "./say";
import { translated } from "./translated";

/**
 * Messages between two people in the reader's language (plans/171, part 4, piece 4e): the area's English is what
 * the pages, the door and the apps said before, to the letter, and a translation may put its blanks in another order.
 */
describe('the area "messages"', () => {
  it("English is what the Messages page and the app's list said before, to the letter", () => {
    expect([MESSAGES_WORDS.conversationsTitle, MESSAGES_WORDS.isNew, MESSAGES_WORDS.tab, MESSAGES_WORDS.allMessages]).toEqual(["Conversations", "New", "Conversation", "All messages"]);
    expect(fromAppSaid(MESSAGES_WORDS, "en")).toBe(`From ${APP_NAME}`);
    expect(MESSAGES_WORDS.noMessages).toBe("You have no messages.");
    expect(latestSaid(MESSAGES_WORDS, 50, "en")).toBe("These are your latest 50 messages.");
    expect([newOnesSaid(MESSAGES_WORDS, 1, "en"), newOnesSaid(MESSAGES_WORDS, 3, "en")]).toEqual(["1 new", "3 new"]);
    expect(MESSAGES_WORDS.nobody).toBe("this person");
  });

  it("what the app says by itself, to the letter: what it glued from pieces before is one sentence now", () => {
    const app = MESSAGES_WORDS.app;
    const all = MESSAGES_WORDS;
    expect(app.notYours).toBe("There is no conversation here, or it is not yours.");
    // Before: `${page.report} this message`, with the server's "Report".
    expect(app.reportThis).toBe(`${"Report"} this message`);
    // Before: `${one.name}${one.new ? `, ${one.new}` : ""}. Open this conversation.`
    expect(rowSaid(all, { name: "Hana Host" }, null, "en")).toBe("Hana Host. Open this conversation.");
    expect(rowSaid(all, { name: "Hana Host" }, "New", "en")).toBe("Hana Host, New. Open this conversation.");
    // Before: `${connect.label}${connect.new ? `, ${connect.new}` : ""}. Open these messages.`
    expect(rowSaid(all, { label: `From ${APP_NAME}` }, null, "en")).toBe(`From ${APP_NAME}. Open these messages.`);
    expect(rowSaid(all, { label: `From ${APP_NAME}` }, "3 new", "en")).toBe(`From ${APP_NAME}, 3 new. Open these messages.`);
    // With the number the server now sends beside "3 new", and without it (a server from before): the same.
    expect(rowSaid(all, { label: `From ${APP_NAME}`, count: 3 }, "3 new", "en")).toBe(`From ${APP_NAME}, 3 new. Open these messages.`);
  });

  it("the box for writing is handed its sentences whole: its own two, and three that stand in other areas", () => {
    expect(composerSaid(MESSAGES_WORDS, { label: "Message Hana", send: "Send", sending: "Sending…" })).toEqual({
      label: "Message Hana",
      kept: "What you wrote was not sent. You can still copy it.",
      send: "Send",
      sending: "Sending…",
      notConfirmed: "We could not confirm that this was sent. Press Send again: it will not be sent twice.",
    });
  });

  it("a translation may put the name, the mark and the number elsewhere", () => {
    // A made-up German: the mark before the name, the app's name first, the number last.
    const german = {
      ...MESSAGES_WORDS,
      fromApp: "{app} schreibt",
      latest: "Deine neuesten Nachrichten: {n, plural, one {# Nachricht} other {# Nachrichten}}.",
      newOnes: "{count, plural, one {# neue} other {# neue}}",
      mute: "Zwischen Anrufen keine Nachrichten von {name}",
      app: { ...MESSAGES_WORDS.app, rowNew: "{new}: {name}. Diese Unterhaltung öffnen.", fromRowNew: "{new} in „{label}“. Diese Nachrichten öffnen.", reach: "Schreib an {address}, um {app} zu erreichen." },
    } as unknown as MessagesWords;
    expect(fromAppSaid(german, "de")).toBe(`${APP_NAME} schreibt`);
    expect(latestSaid(german, 50, "de")).toBe("Deine neuesten Nachrichten: 50 Nachrichten.");
    expect(newOnesSaid(german, 1, "de")).toBe("1 neue");
    expect(say(german.mute, { name: "Hana" }, "de")).toBe("Zwischen Anrufen keine Nachrichten von Hana");
    expect(rowSaid(german, { name: "Hana" }, "Neu", "de")).toBe("Neu: Hana. Diese Unterhaltung öffnen.");
    expect(rowSaid(german, { label: "Creator Blvd schreibt", count: 3 }, "3 neue", "de")).toBe("3 neue in „Creator Blvd schreibt“. Diese Nachrichten öffnen.");
    expect(say(german.app.reach, { app: APP_NAME, address: "help@connect.example" }, "de")).toBe(`Schreib an help@connect.example, um ${APP_NAME} zu erreichen.`);
    // Not translated yet: English, whole.
    expect(rowSaid(german, { name: "Hana" }, null, "de")).toBe("Hana. Open this conversation.");
  });

  it("what stands inside a sentence that still waits is English too: the mark, the entry's name, the number, a stand-in", () => {
    // A made-up German in which the small things are translated and the sentences around them are not.
    const german = translated(MESSAGES_WORDS, {
      isNew: [MESSAGES_WORDS.isNew, "Neu"],
      fromApp: [MESSAGES_WORDS.fromApp, "{app} schreibt"],
      newOnes: [MESSAGES_WORDS.newOnes, "{count, plural, one {# neue} other {# neue}}"],
      nobody: [MESSAGES_WORDS.nobody, "diese Person"],
    });
    // The server sent the mark, the entry's name and "3 neue" in German, as the screen shows them. A screen reader
    // hears each sentence whole in English.
    expect(rowSaid(german, { name: "Hana" }, "Neu", "de")).toBe("Hana, New. Open this conversation.");
    expect(rowSaid(german, { label: `${APP_NAME} schreibt` }, null, "de")).toBe(`From ${APP_NAME}. Open these messages.`);
    expect(rowSaid(german, { label: `${APP_NAME} schreibt`, count: 3 }, "3 neue", "de")).toBe(`From ${APP_NAME}, 3 new. Open these messages.`);
    expect(rowSaid(german, { label: `${APP_NAME} schreibt`, count: 1 }, "1 neue", "de")).toBe(`From ${APP_NAME}, 1 new. Open these messages.`);
    // The same with every sentence marked as waiting, as a test server shows it.
    const marked = translated(MESSAGES_WORDS, { isNew: [MESSAGES_WORDS.isNew, "Neu"] }, true);
    expect(rowSaid(marked, { name: "Hana" }, "Neu", "de")).toBe("‹Hana, New. Open this conversation.›");
    // Someone whose name cannot be read, inside the page's sentences: "this person", never "diese Person".
    const nobody = (inside: string) => (inside === "de" ? "diese Person" : "this person");
    expect(namedSaid(german, "mute", nobody, "de")).toBe("Stop messages from this person between calls");
    expect(namedSaid(german, "unmute", nobody, "de")).toBe("Allow messages from this person again");
    expect(namedSaid(german, "bookATime", nobody, "de")).toBe("Book a time with this person");
    expect(namedSaid(german, "bookToWrite", nobody, "de")).toBe("Book a call to write to this person again");
    // Once the sentence is translated, the stand-in is the reader's; a name is the name in every language.
    const whole = translated(MESSAGES_WORDS, { mute: [MESSAGES_WORDS.mute, "Zwischen Anrufen keine Nachrichten von {name}"], nobody: [MESSAGES_WORDS.nobody, "diese Person"] });
    expect(namedSaid(whole, "mute", nobody, "de")).toBe("Zwischen Anrufen keine Nachrichten von diese Person");
    expect(namedSaid(german, "mute", "Hana", "de")).toBe("Stop messages from Hana between calls");
    expect(namedSaid(MESSAGES_WORDS, "bookATime", nobody, "en")).toBe("Book a time with this person");
  });

  it("what the app put in place of a removed message is looked up; every other text is shown as it is stored", () => {
    // The saved text and the area's English sentence are the same words.
    expect(MESSAGE_REMOVED).toBe("This message was removed.");
    expect(MESSAGES_WORDS.removed).toBe(MESSAGE_REMOVED);
    expect(storedSaid(MESSAGES_WORDS, MESSAGE_REMOVED)).toBe("This message was removed.");
    const german = translated(MESSAGES_WORDS, { removed: [MESSAGES_WORDS.removed, "Diese Nachricht wurde entfernt."] });
    expect(storedSaid(german, MESSAGE_REMOVED)).toBe("Diese Nachricht wurde entfernt.");
    // Only that sentence to the letter: anything a person or the app wrote besides is untouched.
    for (const text of ["", "This message was removed", "This message was removed. ", "this message was removed.", "Hana said: This message was removed.", "Your call with Hana was moved."]) expect(storedSaid(german, text)).toBe(text);
  });
});
