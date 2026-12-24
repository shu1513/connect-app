import type { AppStart } from "../../../src/lib/app-door/types";
import { UNREACHABLE } from "./api-rules";
import { gotThrough, isStart, openingAfter, openingFrom, pausedWords, PLEASE_UPDATE, nobodySignedIn, signedOut, someoneSignedIn, storeWords, withDetails, type Opening } from "./opening-rules";
import { APP_NAME } from "../../../src/lib/home/app-name";

const start: AppStart = { updateNeeded: false, switches: { memberships: "on", tips: false, availableNow: true, messages: true, accountDeletion: false }, deleteAccountLabel: null, me: null, termsVersion: "2026-11-rules", supportEmail: "support@connect.example" };

describe("what the app shows when it opens", () => {
  it("carries on with the server's answer", () => {
    expect(openingFrom({ ok: true, data: start })).toEqual({ kind: "ready", start });
  });

  it("shows the update screen when the server says this copy is too old", () => {
    expect(openingFrom({ ok: true, data: { ...start, updateNeeded: true } })).toEqual({ kind: "update", message: PLEASE_UPDATE });
    expect(openingFrom({ ok: false, code: "update_needed", message: "Please update." })).toEqual({ kind: "update", message: "Please update." });
  });

  it("says Connect cannot be reached for anything else, and never guesses", () => {
    expect(openingFrom({ ok: false, code: "unreachable", message: UNREACHABLE })).toEqual({ kind: "unreachable", message: UNREACHABLE });
    expect(openingFrom({ ok: false, code: "not_the_app", message: `This address is for the ${APP_NAME} app.` }).kind).toBe("unreachable");
  });

  it("does not open on an answer that lacks what the screens read", () => {
    const me = { id: "u1", name: "Ada", email: "ada@example.com", timeZone: null, paused: false, next: null, host: null };
    expect(isStart(start)).toBe(true);
    expect(isStart({ ...start, me })).toBe(true);
    expect(isStart({ ...start, me: { ...me, timeZone: "Europe/London", next: "welcome", host: { status: "approved", hidden: false } } })).toBe(true);
    for (const bad of [
      {},
      [],
      null,
      "start",
      { ...start, updateNeeded: undefined },
      { ...start, switches: undefined },
      { ...start, switches: { ...start.switches, memberships: "maybe" } },
      { ...start, switches: { ...start.switches, tips: "off" } },
      { ...start, me: undefined },
      { ...start, me: { ...me, id: 7 } },
      { ...start, me: { ...me, next: "somewhere" } },
      { ...start, me: { ...me, host: { status: "approved" } } },
      { ...start, termsVersion: 3 },
      { ...start, supportEmail: undefined },
      { ...start, me: { ...me, paused: "yes" } },
    ]) {
      expect(isStart(bad)).toBe(false);
      expect(openingFrom({ ok: true, data: bad as never })).toEqual({ kind: "unreachable", message: UNREACHABLE });
    }
  });

  it("the switches the server sends are still read, each of them", () => {
    // The app needs them (a thing that is off is not shown). Nothing prints them on a screen any more.
    expect(isStart({ ...start, switches: { memberships: "use_only", tips: true, availableNow: false } })).toBe(true);
    // An answer of a server that says nothing about messages or about deleting an account yet is still whole: the
    // app opens, and shows no Messages and no "Delete my account".
    expect(isStart({ ...start, switches: { memberships: "on", tips: false, availableNow: true } })).toBe(true);
    expect(isStart({ ...start, switches: { memberships: "on", tips: false, availableNow: true, messages: true } })).toBe(true);
    expect(isStart({ ...start, switches: { memberships: "on", tips: false, availableNow: true, accountDeletion: true } })).toBe(true);
    expect(isStart({ ...start, switches: { memberships: "on", availableNow: true } })).toBe(false);
    expect(isStart({ ...start, switches: { memberships: "on", tips: false } })).toBe(false);
  });

  it("tells a paused person where the reason is and where to write, and never a reason itself", () => {
    const words = pausedWords("support@connect.example");
    expect(words[0]).toContain("Your account is paused.");
    expect(words[0]).toContain("cancel a request or a call, and report or block someone");
    expect(words.join(" ")).toContain(`in the email we sent you when your account was paused, and on the ${APP_NAME} website`);
    expect(words.join(" ")).toContain("write to support@connect.example");
    expect(words.join(" ")).not.toMatch(/Reason:/);
  });

  it("tells a whole answer from half of one, for the screens that wait on it", () => {
    const me = { id: "u1", name: "Ada", email: "ada@example.com", timeZone: null, paused: false, next: null, host: null };
    expect(gotThrough({ ok: true, data: start })).toBe(true);
    expect(gotThrough({ ok: true, data: {} as never })).toBe(false);
    expect(gotThrough({ ok: false, code: "unreachable", message: UNREACHABLE })).toBe(false);
    expect(gotThrough({ ok: false, code: "not_signed_in", message: "Please sign in." })).toBe(true);
    expect(someoneSignedIn({ ok: true, data: { ...start, me } })).toBe(true);
    expect(someoneSignedIn({ ok: true, data: start })).toBe(false);
    expect(someoneSignedIn({ ok: true, data: { me } as never })).toBe(false);
    expect(someoneSignedIn({ ok: false, code: "unreachable", message: UNREACHABLE })).toBe(false);
    // "Nobody is signed in" is only what a whole answer says in so many words: not a refusal, not half an answer,
    // not "please update", and not an answer that could not be had. (A kept sign-in is only forgotten on this.)
    expect(nobodySignedIn({ ok: true, data: start })).toBe(true);
    expect(nobodySignedIn({ ok: true, data: { ...start, me } })).toBe(false);
    expect(nobodySignedIn({ ok: true, data: { ...start, updateNeeded: true } })).toBe(false);
    expect(nobodySignedIn({ ok: true, data: { me: null } as never })).toBe(false);
    expect(nobodySignedIn({ ok: false, code: "unreachable", message: UNREACHABLE })).toBe(false);
    expect(nobodySignedIn({ ok: false, code: "not_signed_in", message: "Please sign in." })).toBe(false);
  });

  it("shows nobody signed in the moment someone signs out, and keeps it so when Connect cannot be reached", () => {
    const signedInAs = { kind: "ready", start: { ...start, me: { id: "u1", name: "Ada", email: "ada@example.com", timeZone: null, paused: false, next: null, host: null } } } as const;
    const out = signedOut(signedInAs);
    expect(out).toEqual({ kind: "ready", start });
    expect(openingAfter(out, { ok: false, code: "unreachable", message: UNREACHABLE })).toBe(out);
    expect(signedOut({ kind: "asking" })).toEqual({ kind: "asking" });
  });

  it("keeps the screen the person was on when a quiet question does not get through", () => {
    const ready = { kind: "ready", start } as const;
    const lost = { ok: false, code: "unreachable", message: UNREACHABLE } as const;
    expect(openingAfter(ready, lost)).toBe(ready);
    // Before the app is open, and after "Try again", not getting through is said plainly.
    expect(openingAfter({ kind: "asking" }, lost)).toEqual({ kind: "unreachable", message: UNREACHABLE });
    expect(openingAfter({ kind: "unreachable", message: UNREACHABLE }, lost).kind).toBe("unreachable");
    // A real answer always counts: a newer one replaces the old, and "too old" closes the app.
    const signedOutLater = { ...start, termsVersion: "newer" };
    expect(openingAfter(ready, { ok: true, data: signedOutLater })).toEqual({ kind: "ready", start: signedOutLater });
    expect(openingAfter(ready, { ok: false, code: "update_needed", message: "Please update." }).kind).toBe("update");
    expect(openingAfter(ready, { ok: true, data: { ...start, updateNeeded: true } }).kind).toBe("update");
    // "Too old" is understood even when the rest of the answer is from a later server this copy cannot read.
    const later = { updateNeeded: true, switches: { memberships: "a_later_kind" }, somethingNew: 1 } as never;
    expect(openingFrom({ ok: true, data: later })).toEqual({ kind: "update", message: PLEASE_UPDATE });
    expect(openingAfter(ready, { ok: true, data: later }).kind).toBe("update");
    // Half an answer counts as not getting through.
    expect(openingAfter(ready, { ok: true, data: {} as never })).toBe(ready);
    // A refusal is Connect's own word: the old, signed-in screens do not stay.
    expect(openingAfter(ready, { ok: false, code: "not_signed_in", message: "Please sign in." })).toEqual({ kind: "unreachable", message: "Please sign in." });
  });

  it("the same answer again is the same thing, so asking whenever a place comes in front redraws nothing (plans/61)", () => {
    const ready = { kind: "ready", start } as const;
    expect(openingAfter(ready, { ok: true, data: JSON.parse(JSON.stringify(start)) })).toBe(ready);
    // A switch that was turned, or a pause, is a different answer.
    const turned = { ...start, switches: { ...start.switches, availableNow: !start.switches.availableNow } };
    expect(openingAfter(ready, { ok: true, data: turned })).toEqual({ kind: "ready", start: turned });
  });

  it("under \"please update\", while the app is in no store: one sentence that names the store and says the update is not there yet (plans/61)", () => {
    expect(storeWords("android")).toEqual({ open: "Open Google Play", notYet: "The new version is not in Google Play yet." });
    expect(storeWords("ios")).toEqual({ open: "Open the App Store", notYet: "The new version is not in the App Store yet." });
  });
});

describe("a name or time zone the Account screen has just read from the server", () => {
  const hana = { id: "hana", name: "Hana", email: "hana@example.test", timeZone: "America/New_York", paused: false, next: null, host: null };
  const open: Opening = { kind: "ready", start: { ...start, me: hana } };

  it("is shown by the rest of the app from then on, and nothing else of the opening answer changes", () => {
    const after = withDetails(open, "hana", { name: "Hana Sato", timeZone: "Europe/Berlin" });
    expect(after).toEqual({ kind: "ready", start: { ...start, me: { ...hana, name: "Hana Sato", timeZone: "Europe/Berlin" } } });
  });

  it("changes nothing when nothing differs, when somebody else is signed in by now, when nobody is, or when the app is not open", () => {
    expect(withDetails(open, "hana", { name: "Hana", timeZone: "America/New_York" })).toBe(open);
    expect(withDetails(open, "ben", { name: "Ben", timeZone: "UTC" })).toBe(open);
    const nobody: Opening = { kind: "ready", start };
    expect(withDetails(nobody, "hana", { name: "Hana Sato", timeZone: null })).toBe(nobody);
    const asking: Opening = { kind: "asking" };
    expect(withDetails(asking, "hana", { name: "Hana Sato", timeZone: null })).toBe(asking);
  });
});
