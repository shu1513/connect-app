import { describe, expect, it, vi } from "vitest";

// Only the plain building of the answer is tried here. Nothing reads a database: the one question this answer asks
// one (how the host offers calls) is answered "as a private person", and what a member can book is handed in below.
vi.mock("server-only", () => ({}));
vi.mock("@/db", async () => ({ db: { select: () => ({ from: () => ({ where: async () => [{ sellerKind: "private" }] }) }) }, schema: await import("@/db/schema") }));
const gathered = vi.hoisted(() => ({ page: { kind: "gone" } as unknown }));
vi.mock("@/lib/membership/member-page", async (importOriginal) => ({ ...(await importOriginal<object>()), gatherMemberBook: vi.fn(async () => gathered.page) }));
// A made-up partial German, beside what German really has (a length of time): "your host", the summary's title, its
// first point and the line with the host's own time have their German; every other sentence still waits.
vi.mock("@/words/areas", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/words/areas")>();
  const { translated } = await import("@/lib/home/translated");
  const made: Record<string, Record<string, string>> = {
    membership: { yourHost: "deine Gastgeberin" },
    booking: { hostTime: "{when} für {host}" },
    "member-book": { title: "Anruf buchen: {host}" },
    "member-book-terms": { bookedAtOnce: "<b>Der Anruf ist sofort gebucht.</b> Zusagen muss {host} nicht." },
  };
  const words = (language: string, area: string) => {
    const english = (real.AREAS as Record<string, Record<string, unknown>>)[area];
    if (language !== "de" || !made[area]) return real.words(language as never, area as never);
    return translated(english, Object.fromEntries(Object.entries(made[area]).map(([name, theirs]) => [name, [english[name] as string, theirs] as const])));
  };
  return { ...real, words };
});

import { memberBookFor } from "./membership";
import type { AppMemberBook, AppPart } from "./types";

const plain = (parts: AppPart[]) => parts.map((part) => (typeof part === "string" ? part : "bold" in part ? `*${part.bold}*` : "<when>")).join("");
const startsAt = new Date("2026-12-30T18:00:00.000Z");
const now = new Date("2026-12-29T18:00:00.000Z");
const asked = { start: startsAt.toISOString(), length: "30" };
const view = { month: { id: "a-month", status: "active", totalCents: 6000, pricePer15Cents: 750 }, offer: { timeZone: "America/New_York", freeCancelMinutes: 60 }, monthEndsAt: new Date("2026-12-31T10:00:00.000Z"), freeCents: 6000 };
const ok = { kind: "ok", view, membersOnly: false, cents: 1500, hostToo: false, cancelPassed: true };
/** The answer for a host whose name cannot be shown (she saved an email address as her name), and for Maya. */
const answer = (page: unknown, language: "en" | "de", displayName = "maya@example.test"): Promise<AppMemberBook> => {
  gathered.page = page;
  return memberBookFor({ id: "a-member" }, { userId: "a-host", handle: "maya", displayName }, asked, true, now, language);
};

describe("a member's booking for the phone app, for a German reader with only some sentences translated", () => {
  it("a time that is too close: one English sentence, with an English length and an English \"your host\"", async () => {
    const soon = { kind: "too_soon", noticeMinutes: 30 };
    expect(await answer(soon, "de")).toMatchObject({ kind: "gone", title: "This time starts too soon. your host takes requests until 30 minutes before a time. Please choose a later one." });
    expect(await answer(soon, "de", "Maya")).toMatchObject({ title: "This time starts too soon. Maya takes requests until 30 minutes before a time. Please choose a later one." });
    // An English reader gets the very same.
    expect(await answer(soon, "en")).toEqual(await answer(soon, "de"));
  });

  it("the identity check first: both sentences still wait, and name her in English", async () => {
    const first = await answer({ kind: "confirm_id" }, "de");
    expect(first).toEqual(await answer({ kind: "confirm_id" }, "en"));
    expect(first.kind === "confirm_id" && [first.words, first.small].every((words) => words.includes("your host") || words.includes("Your host"))).toBe(true);
    expect(JSON.stringify(first)).not.toContain("Gastgeberin");
  });

  it("the identity check first: the box an app since plans/200 draws, with her rule and no button to start while something is to be read", async () => {
    const first = await answer({ kind: "confirm_id", stand: "see" }, "en");
    expect(first.kind === "confirm_id" && first.id).toEqual({
      stand: "see",
      rule: "Your host only takes calls from people who have confirmed their ID.",
      what: "To confirm who you are and that you are 18 or older, follow <stripe>Stripe</stripe>'s identity confirmation steps.",
      button: "Verify who I am",
      agree: null,
      verifying: "Stripe is verifying…",
      how: "This may take 1 to 2 minutes.",
      long: "This is taking longer than usual. You can come back later.",
    });
    const named = await answer({ kind: "confirm_id", stand: "checking" }, "en", "Maya");
    expect(named.kind === "confirm_id" && [named.id?.stand, named.id?.rule]).toEqual(["checking", "Maya only takes calls from people who have confirmed their ID."]);
  });

  it("\"Your identity is confirmed.\" comes with the summary only where she asks for a confirmed ID", async () => {
    expect(await answer(ok, "en")).toMatchObject({ kind: "ok", confirmed: null });
    expect(await answer({ ...ok, view: { ...view, offer: { ...view.offer, verifiedOnly: true } } }, "en")).toMatchObject({ kind: "ok", confirmed: "Your identity is confirmed." });
  });

  it("the summary: \"your host\" is said in the language of each sentence it stands in", async () => {
    const summary = await answer(ok, "de");
    if (summary.kind !== "ok") throw new Error("no summary");
    // Alone, as the screen's heading: the reader's at once.
    expect(summary.heading?.main).toBe("deine Gastgeberin");
    // In the sentences that have their German.
    expect(summary.title).toBe("Anruf buchen: deine Gastgeberin");
    expect(summary.hostTime).toMatch(/ für deine Gastgeberin$/);
    expect(plain(summary.points[0])).toBe("*Der Anruf ist sofort gebucht.* Zusagen muss deine Gastgeberin nicht.");
    // In the ones that still wait: English, whole.
    expect(plain(summary.points[1])).toBe("After the call, your membership time is used for the time your host was in the call during the booked time, never more than these 30 minutes. *That includes time they spend waiting if you are late or do not join.* If they are late, leave early or do not show up, that time comes back to you.");
    expect(plain(summary.points[3])).toBe("This call starts sooner than your host's time for free cancelling. Cancelling it uses all the time you booked.");
    expect(summary.seller).toMatch(/^your host says these calls are offered as a private person, not as a business\. Consumer law about buying from a business may then not apply between you and your host; /);
    // A host with a name to show is named by it everywhere.
    const named = await answer(ok, "de", "Maya");
    expect(named.kind === "ok" && [named.heading?.main, named.title, plain(named.points[0]), plain(named.points[3])]).toEqual(["Maya", "Anruf buchen: Maya", "*Der Anruf ist sofort gebucht.* Zusagen muss Maya nicht.", "This call starts sooner than Maya's time for free cancelling. Cancelling it uses all the time you booked."]);
    // In English every sentence says "your host", as it did.
    const english = await answer(ok, "en");
    expect(english.kind === "ok" && [english.heading?.main, english.title, english.hostTime.startsWith("For your host: "), plain(english.points[0])]).toEqual(["your host", "Book a call with your host", true, "*The call is booked at once.* your host does not need to accept it."]);
  });
});
