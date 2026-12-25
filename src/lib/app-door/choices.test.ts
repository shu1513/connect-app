import { describe, expect, it } from "vitest";
import { INVITE_WORDS } from "@/lib/booking/proposal-words";
import type { WaitingChoice } from "@/lib/booking/waiting-choices";
import { HOME_LIST_WORDS } from "@/lib/home/words";
import { appChoices } from "./choices";

const proposal: WaitingChoice = { id: "p1", kind: "proposal", name: "Hanna", startsAt: null, href: "/proposals/p1", handle: null, callId: null, askedAt: "2026-12-22T17:00:00.000Z" };

describe("what waits for a person's choice, as the phone apps get it", () => {
  it("times a host proposed in place of a request name the time she cannot do", () => {
    expect(appChoices([proposal])).toEqual([{ id: "p1", kind: "proposal", name: "Hanna", before: HOME_LIST_WORDS.cannotDo, at: proposal.askedAt, after: HOME_LIST_WORDS.cannotDoEnd, button: HOME_LIST_WORDS.proposedOther, handle: null, photoId: null }]);
  });

  it("an invitation names no time: it stands in place of none (plans/155)", () => {
    const [row] = appChoices([{ ...proposal, askedAt: null, invited: true }]);
    expect(row).toEqual({ id: "p1", kind: "proposal", name: "Hanna", before: "Invites you to a call.", at: null, after: "", button: "Choose a time", handle: null, photoId: null });
    expect(row.before).toBe(INVITE_WORDS.homeLine);
  });

  // (Since 24 December 2026 an app draws a kept time from `setAside`, near the top; this row is for an app built before.)
  it("a kept time keeps its own row", () => {
    const [row] = appChoices([{ id: "k1", kind: "kept", name: "Hanna", startsAt: "2026-12-22T17:00:00.000Z", href: "/h/hanna/kept/k1", handle: "hanna", callId: null, askedAt: null }]);
    expect(row).toMatchObject({ kind: "kept", before: HOME_LIST_WORDS.keeping, button: HOME_LIST_WORDS.bookIt, handle: "hanna" });
  });

  it("a row carries the host's photo when the home page found one for it, and null otherwise", () => {
    expect(appChoices([proposal], new Map([["p1", "photo-1"]]))[0].photoId).toBe("photo-1");
    expect(appChoices([proposal], new Map([["other", "photo-2"]]))[0].photoId).toBeNull();
  });
});
