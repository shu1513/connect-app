import { describe, expect, it } from "vitest";
import { Refusal, isRefusal } from "@/lib/home/refusal";
import { say } from "@/lib/home/say";
import { translated } from "@/lib/home/translated";
import { WAIT_REFUSALS } from "@/lib/waits/refusal-words";
import { AREAS } from "@/words/areas";
import { refusalAreas, refusalSaid } from "@/words/said";
import { FOLLOW_REFUSALS } from "./refusal-words";
import { FOLLOW } from "./rules";

// A made-up translation, only to show that a refusal's number goes where another language puts it. No translation file is read.
const GERMAN = translated(FOLLOW_REFUSALS, { tooMany: [FOLLOW_REFUSALS.tooMany, "Entfolge erst jemandem: mehr als {limit, plural, one {# Host} other {# Hosts}} geht nicht."] });

describe("what the server refuses with when someone follows a host or asks to be notified (plans/171, piece 2f)", () => {
  it("following: each sentence reads in English as it was thrown before", () => {
    expect(FOLLOW_REFUSALS).toMatchObject({
      pageNotNow: "That page cannot be followed at the moment.",
      yourself: "You cannot follow yourself.",
      accountNotNow: "Your account cannot follow anyone at the moment.",
      youBlocked: "You have blocked this person. To follow them, unblock them on your account page first.",
      refused: "You cannot follow this host.",
      emailsNotNow: "These emails are not available at the moment. Nothing was changed.",
      notFollowing: "You do not follow this host. Nothing was changed.",
      pausedOn: "Your account is paused, so emails can be switched off but not on. Nothing was changed.",
      hoursWrong: 'Choose both hours, and two different ones, or leave both on "any time". Nothing was changed.',
    });
    expect(say(FOLLOW_REFUSALS.tooMany, { limit: FOLLOW.limit }, "en")).toBe("You can follow up to 200 hosts. Unfollow one first.");
    expect(say(FOLLOW_REFUSALS.tooMany, { limit: 1 }, "en")).toBe("You can follow up to 1 host. Unfollow one first.");
  });

  it("a refusal knows its sentence and its number, and its message is the English one", () => {
    const refusal = new Refusal(FOLLOW_REFUSALS.tooMany, { limit: FOLLOW.limit });
    expect(refusal.message).toBe("You can follow up to 200 hosts. Unfollow one first.");
    expect(isRefusal(refusal, FOLLOW_REFUSALS.tooMany)).toBe(true);
    expect(isRefusal(refusal, FOLLOW_REFUSALS.refused)).toBe(false);
    expect(refusalSaid(refusal, "en")).toBe(refusal.message);
    // In another language the number stands where that language puts it.
    expect(say(GERMAN.tooMany as string, refusal.values, "de")).toBe("Entfolge erst jemandem: mehr als 200 Hosts geht nicht.");
    const waiting = new Refusal(WAIT_REFUSALS.tooMany, { limit: 20 });
    expect(waiting.message).toBe("You are waiting for 20 hosts already. Stop one first.");
    expect(refusalSaid(waiting, "en")).toBe(waiting.message);
  });

  it("both are areas made for refusals, so a page and the apps' door find their sentences", () => {
    expect(refusalAreas()).toEqual(expect.arrayContaining(["following-refusals", "notify-refusals"]));
    expect(AREAS["following-refusals"]).toBe(FOLLOW_REFUSALS);
    expect(AREAS["notify-refusals"]).toBe(WAIT_REFUSALS);
    // Until a round of translating, a reader of another language is shown the English sentence, whole.
    expect(refusalSaid(new Refusal(FOLLOW_REFUSALS.refused), "de")).toBe("You cannot follow this host.");
  });

  it("every entry is a sentence", () => {
    for (const [name, words] of [...Object.entries(FOLLOW_REFUSALS), ...Object.entries(WAIT_REFUSALS)]) expect(typeof words, name).toBe("string");
  });
});
