import { describe, expect, it, vi } from "vitest";

// Only the plain reading of what was sent is tried here: nothing reads a database.
vi.mock("server-only", () => ({}));
vi.mock("@/db", () => ({ db: {}, schema: {} }));

vi.mock("@/lib/follows/follows", () => ({ followedHosts: vi.fn() }));
vi.mock("@/lib/safety/may-act", () => ({ mayActWith: vi.fn() }));
// "Waiting for a time" (plans/149, part 3): nobody waits in these tests.
vi.mock("@/lib/waits/waits", () => ({ waitsOf: vi.fn(async () => []) }));
// The photos and account names on a person's box are read from the database: not part of what is tried here.
vi.mock("@/lib/profiles/photo", () => ({ accountsForHost: vi.fn(), openPhotosOf: vi.fn(), photosForHost: vi.fn() }));

import { followedHosts, type FollowedHost } from "@/lib/follows/follows";
import { mayActWith } from "@/lib/safety/may-act";
import { markFor } from "./mark";
import { END_WORDS } from "@/lib/call-page/end-words";
import { limitWords, refusalWords } from "@/lib/conversations/words";
import { followingFor, inSentences, named, readChoices } from "./people";

describe("a name with an email address in it is never sent to the app", () => {
  it("a person who saved their address as their name is called by what they are to the reader", () => {
    expect(named("cory@example.test", "customer")).toEqual({ name: "A customer", inWords: "this customer", nameless: true });
    expect(named("Write me: hana@example.test", "host")).toEqual({ name: "A host", inWords: "this host", nameless: true });
    expect(named("  ", "customer").nameless).toBe(true);
    expect(named("Cory Customer", "customer")).toEqual({ name: "Cory Customer", inWords: "Cory Customer", nameless: false });
    // Handed the asker's language, the stand-ins are that language's (plans/171, part 3, piece 3a): nothing of them is
    // translated yet, so German still reads the English; and a real name is the name in every language.
    expect(named("cory@example.test", "customer", "de")).toEqual(named("cory@example.test", "customer"));
    expect(named("hana@example.test", "host", "de")).toEqual(named("hana@example.test", "host", "en"));
    expect(named("Cory Customer", "customer", "ja")).toEqual({ name: "Cory Customer", inWords: "Cory Customer", nameless: false });
  });

  it("the sentences of a conversation made with it read as sentences, and hold no address", () => {
    const cory = named("cory@example.test", "customer");
    const said = [
      inSentences(refusalWords("not_taking", cory.inWords), cory),
      inSentences(refusalWords("page_not_public", cory.inWords), cory),
      inSentences(limitWords("in_a_row", cory.inWords), cory),
      inSentences(END_WORDS.blockWhat(cory.inWords, { memberships: true }), cory),
    ];
    expect(said[0]).toBe("This customer is not taking messages right now.");
    expect(said[1]).toBe("Your page is not public right now, so you can write to this customer only around a call.");
    expect(said[2]).toBe("You have sent 5 messages in a row. You can write again when this customer has answered.");
    expect(said[3]).toBe("This customer can no longer ask you for calls or write to you. Your other calls with this customer that are still to come are cancelled at no charge, and any membership between you ends. This customer is told that those have ended, never that you blocked them.");
    expect(said.join(" ")).not.toContain("@");
  });

  it("a sentence made with a real name is left exactly as it is, also a name written small", () => {
    const ben = named("ben", "customer");
    expect(inSentences(refusalWords("not_taking", ben.inWords), ben)).toBe("ben is not taking messages right now.");
  });
});

describe("what the app may send as a choice of emails about a host", () => {
  it("the tick, the hours, or both: only what was sent is handed on", () => {
    expect(readChoices({ tellOnline: true })).toEqual({ given: { tellOnline: true } });
    expect(readChoices({ tellOnline: false, hours: { from: 540, to: 1020 } })).toEqual({ given: { tellOnline: false, hours: { from: 540, to: 1020 } } });
    // "Any time" clears the hours. Hours may run past midnight.
    expect(readChoices({ hours: null })).toEqual({ given: { hours: null } });
    expect(readChoices({ hours: { from: 1320, to: 120 } })).toEqual({ given: { hours: { from: 1320, to: 120 } } });
  });

  it("the choice about diary posts is never read: alone it leaves nothing to save, beside a real choice it is left out", () => {
    expect(readChoices({ tellPosts: false })).toEqual({ problem: null });
    expect(readChoices({ tellPosts: true, posts: "on" })).toEqual({ problem: null });
    expect(readChoices({ tellOnline: true, tellPosts: false })).toEqual({ given: { tellOnline: true } });
    expect(readChoices({ hours: null, tellPosts: true })).toEqual({ given: { hours: null } });
  });

  it("what cannot be used is refused: nothing, a tick that is not yes or no, hours that are not two different whole hours", () => {
    for (const nothing of [null, undefined, "x", 3, [], {}]) expect(readChoices(nothing)).toEqual({ problem: null });
    expect(readChoices({ tellOnline: "yes" })).toEqual({ problem: null });
    const hoursWrong = { problem: 'Choose both hours, and two different ones, or leave both on "any time". Nothing was changed.' };
    for (const hours of [{ from: 540, to: 540 }, { from: 545, to: 600 }, { from: 0, to: 1440 }, { from: -60, to: 60 }, { from: 540 }, { from: "540", to: 600 }, "9 to 5", 9]) expect(readChoices({ tellOnline: true, hours }), JSON.stringify(hours)).toEqual(hoursWrong);
  });
});

describe("a mark for a person", () => {
  it("is made of what it is for and of the people, and differs when any of them does", () => {
    const before = process.env.BETTER_AUTH_SECRET;
    process.env.BETTER_AUTH_SECRET = "a secret for this test only";
    try {
      const mark = markFor("contact", "maya", "ben");
      expect(mark).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(markFor("contact", "maya", "ben")).toBe(mark);
      for (const other of [markFor("followed", "maya", "ben"), markFor("contact", "ben", "maya"), markFor("contact", "olga", "ben"), markFor("invitation", "maya", "ben", "membership-1", "invite-1")]) expect(other).not.toBe(mark);
      // A later invitation to the same person has another mark than the earlier one.
      expect(markFor("invitation", "maya", "ben", "membership-1", "invite-2")).not.toBe(markFor("invitation", "maya", "ben", "membership-1", "invite-1"));
      // Without the server's secret no mark is made at all.
      delete process.env.BETTER_AUTH_SECRET;
      expect(() => markFor("contact", "maya", "ben")).toThrow("BETTER_AUTH_SECRET is not set");
    } finally {
      if (before === undefined) delete process.env.BETTER_AUTH_SECRET;
      else process.env.BETTER_AUTH_SECRET = before;
    }
  });
});

describe("the order of the hosts a person follows, in the app", () => {
  it("a call that is withheld cannot be told from where a host stands among others shown alike", async () => {
    const before = { secret: process.env.BETTER_AUTH_SECRET, address: process.env.FOLLOW_EMAILS_ADDRESS };
    process.env.BETTER_AUTH_SECRET = "a secret for this test only";
    delete process.env.FOLLOW_EMAILS_ADDRESS;
    try {
      // Ben follows Maya and Olga, who are both shown as "Alex". One of them has blocked him while their coming call
      // still exists: the website's reading still puts her first, because of that call.
      const host = (hostId: string, call: boolean): FollowedHost => ({ hostId, name: "Alex", handle: hostId, available: false, nextCall: call ? { id: `call-with-${hostId}`, startsAt: new Date("2026-12-02T18:00:00Z") } : null, tellOnline: false, tellPosts: true, hoursFrom: null, hoursTo: null });
      const ben = { id: "ben", timeZone: null, paused: false };
      const orderWhen = async (blocker: "maya" | "olga") => {
        const other = blocker === "maya" ? "olga" : "maya";
        vi.mocked(followedHosts).mockResolvedValue([host(blocker, true), host(other, false)]);
        vi.mocked(mayActWith).mockResolvedValue(new Set([other]));
        const page = await followingFor(ben, { memberships: "on", tips: true, availableNow: true, messages: true, accountDeletion: false }, new Date("2026-11-30T12:00:00Z"));
        // The call is not sent, and nothing of it is anywhere in the answer.
        expect(page.hosts.every((one) => one.nextCall === null)).toBe(true);
        expect(JSON.stringify(page)).not.toContain("call-with-");
        return page.hosts.map((one) => one.handle);
      };
      const byMark = ["maya", "olga"].sort((a, b) => (markFor("followed", "ben", a) < markFor("followed", "ben", b) ? -1 : 1));
      // Whichever of the two it is, the two stand in the same order: that of their marks, not the order they came in.
      expect(await orderWhen("maya")).toEqual(byMark);
      expect(await orderWhen("olga")).toEqual(byMark);
    } finally {
      for (const [name, value] of [["BETTER_AUTH_SECRET", before.secret], ["FOLLOW_EMAILS_ADDRESS", before.address]] as const) {
        if (value === undefined) delete process.env[name];
        else process.env[name] = value;
      }
    }
  });
});
