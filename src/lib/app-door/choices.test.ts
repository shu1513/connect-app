import { describe, expect, it } from "vitest";
import { INVITE_WORDS } from "@/lib/booking/proposal-words";
import type { WaitingChoice } from "@/lib/booking/waiting-choices";
import { HOME_WORDS } from "@/lib/home/home-words";
import { translated } from "@/lib/home/translated";
import { appChoices } from "./choices";

const proposal: WaitingChoice = { id: "p1", kind: "proposal", name: "Hanna", startsAt: null, href: "/proposals/p1", handle: null, callId: null, askedAt: "2026-12-22T17:00:00.000Z" };

describe("what waits for a person's choice, as the phone apps get it", () => {
  it("times a host proposed in place of a request name the time she cannot do", () => {
    expect(appChoices(HOME_WORDS, [proposal])).toEqual([{ id: "p1", kind: "proposal", name: "Hanna", before: "Cannot do ", at: proposal.askedAt, after: ".", button: "Proposed other times", handle: null, photoId: null }]);
  });

  it("an invitation names no time: it stands in place of none (plans/155)", () => {
    const [row] = appChoices(HOME_WORDS, [{ ...proposal, askedAt: null, invited: true }]);
    expect(row).toEqual({ id: "p1", kind: "proposal", name: "Hanna", before: "Invites you to a call.", at: null, after: "", button: "Choose a time", handle: null, photoId: null });
    expect(row.before).toBe(INVITE_WORDS.homeLine);
    // Said to the asker in their language (plans/171, part 3, piece 3o): a made-up translation, only to show where it goes.
    expect(appChoices(HOME_WORDS, [{ ...proposal, askedAt: null, invited: true }], undefined, { homeLine: "Lädt dich zu einem Gespräch ein.", chooseTime: "Zeit wählen" })[0]).toMatchObject({ before: "Lädt dich zu einem Gespräch ein.", at: null, after: "", button: "Zeit wählen" });
  });

  // (Since 24 December 2026 an app draws a kept time from `setAside`, near the top; this row is for an app built before.)
  it("a kept time keeps its own row", () => {
    const [row] = appChoices(HOME_WORDS, [{ id: "k1", kind: "kept", name: "Hanna", startsAt: "2026-12-22T17:00:00.000Z", href: "/h/hanna/kept/k1", handle: "hanna", callId: null, askedAt: null }]);
    expect(row).toMatchObject({ kind: "kept", before: "Keeping ", at: "2026-12-22T17:00:00.000Z", after: " for you", button: "Book it", handle: "hanna" });
  });

  it("a row carries the host's photo when the home page found one for it, and null otherwise", () => {
    expect(appChoices(HOME_WORDS, [proposal], new Map([["p1", "photo-1"]]))[0].photoId).toBe("photo-1");
    expect(appChoices(HOME_WORDS, [proposal], new Map([["other", "photo-2"]]))[0].photoId).toBeNull();
  });

  it("in a language that puts the moment first, nothing stands before it (plans/171, piece 2c)", () => {
    // A made-up translation: the words are in another order than the English ones.
    const other = translated(HOME_WORDS, { keeping: [HOME_WORDS.keeping, "<when></when> wird für dich freigehalten"], cannotDo: [HOME_WORDS.cannotDo, "<when></when> geht nicht."] });
    expect(appChoices(other, [proposal])[0]).toMatchObject({ before: "", at: proposal.askedAt, after: " geht nicht." });
    expect(appChoices(other, [{ id: "k1", kind: "kept", name: "Hanna", startsAt: "2026-12-22T17:00:00.000Z", href: "/h/hanna/kept/k1", handle: "hanna", callId: null, askedAt: null }])[0]).toMatchObject({ before: "", after: " wird für dich freigehalten" });
  });

  it("a proposal with no request behind it names no time", () => {
    expect(appChoices(HOME_WORDS, [{ ...proposal, askedAt: null }])[0]).toMatchObject({ before: "Proposed another time", at: null, after: "" });
  });
});
