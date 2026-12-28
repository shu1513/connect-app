import type { AppStart } from "../../../src/lib/app-door/types";
import { UNREACHABLE } from "./api-rules";
import { callHold, gotThrough, isStart, openingAfter, openingFrom, pausedWords, PLEASE_UPDATE, nobodySignedIn, signedOut, someoneSignedIn, storeWords, waitsForCall, withDetails, type Opening } from "./opening-rules";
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

  describe("while one of a call's own screens is in front (plans/184)", () => {
    const ada = { id: "u1", name: "Ada", email: "ada@example.com", timeZone: null, paused: false, next: null, host: null } as const;
    const inApp = { kind: "ready", start: { ...start, me: ada } } as const;
    const owesTerms = { ok: true, data: { ...start, termsVersion: "newer", me: { ...ada, next: "welcome" } } } as const;
    const tooOld = { ok: true, data: { ...start, updateNeeded: true, me: ada } } as const;
    const refusedTooOld = { ok: false, code: "update_needed", message: "Please update." } as const;

    /** A hold with one of a call's screens in front. */
    const inCall = () => {
      const hold = callHold();
      hold.enter();
      return hold;
    };
    /** Whether an answer that comes in now waits, and changes nothing. */
    const waits = (hold: ReturnType<typeof callHold>, now: Opening, answer: Parameters<typeof waitsForCall>[1], fromCall = false) => hold.settle(now, answer, fromCall) === null;
    const lost = { ok: false, code: "unreachable", message: UNREACHABLE } as const;

    it("terms to accept wait: the call's screens stay, and nothing about the app changes", () => {
      expect(waitsForCall(inApp, owesTerms)).toBe(true);
      expect(waits(inCall(), inApp, owesTerms)).toBe(true);
    });

    it("\"this copy is too old\" waits too, however the server says it", () => {
      expect(waits(inCall(), inApp, tooOld)).toBe(true);
      expect(waits(inCall(), inApp, refusedTooOld)).toBe(true);
      // Also from a later server whose answer this copy cannot read otherwise.
      expect(waits(inCall(), inApp, { ok: true, data: { updateNeeded: true, somethingNew: 1 } as never })).toBe(true);
    });

    it("on any other screen both come at once, as before", () => {
      const nowhere = callHold();
      for (const answer of [owesTerms, tooOld, refusedTooOld]) expect(nowhere.settle(inApp, answer, false)).toBe(answer);
      expect(openingAfter(inApp, owesTerms)).toEqual({ kind: "ready", start: owesTerms.data });
      expect(openingAfter(inApp, tooOld).kind).toBe("update");
      expect(openingAfter(inApp, refusedTooOld).kind).toBe("update");
      // And nothing waited, so leaving a screen later asks nothing.
      nowhere.enter();
      expect(nowhere.leave()).toBe(false);
    });

    it("what the call's screen asks itself never waits: a screen the server refused leads to the terms or the update", () => {
      const hold = inCall();
      expect(hold.settle(inApp, owesTerms, true)).toBe(owesTerms);
      expect(hold.settle(inApp, tooOld, true)).toBe(tooOld);
      expect(hold.leave()).toBe(false);
    });

    it("everything else counts at once in a call too: signed out elsewhere, somebody else, a refusal, a pause", () => {
      const hold = inCall();
      const someoneElse = { ok: true, data: { ...start, me: { ...ada, id: "u2", next: "welcome" } } } as const;
      const paused = { ok: true, data: { ...start, me: { ...ada, paused: true } } } as const;
      for (const answer of [{ ok: true, data: start }, someoneElse, paused, { ok: false, code: "not_signed_in", message: "Please sign in." }] as const) {
        expect(waitsForCall(inApp, answer)).toBe(false);
        expect(hold.settle(inApp, answer, false)).toBe(answer);
      }
      expect(openingAfter(inApp, { ok: true, data: start })).toEqual({ kind: "ready", start });
      expect(openingAfter(inApp, someoneElse)).toEqual({ kind: "ready", start: someoneElse.data });
      expect(hold.leave()).toBe(false);
    });

    it("who is signed in comes before \"this copy is too old\": one answer that says both does not wait", () => {
      const hold = inCall();
      const tooOldAndSignedOut = { ok: true, data: { ...start, updateNeeded: true } } as const;
      const tooOldAndSomeoneElse = { ok: true, data: { ...start, updateNeeded: true, me: { ...ada, id: "u2" } } } as const;
      for (const answer of [tooOldAndSignedOut, tooOldAndSomeoneElse]) {
        expect(waitsForCall(inApp, answer)).toBe(false);
        expect(hold.settle(inApp, answer, false)).toBe(answer);
      }
      expect(hold.leave()).toBe(false);
    });

    it("only for someone who is signed in and in the app: nobody else has a call's screen to keep", () => {
      for (const now of [{ kind: "asking" }, { kind: "ready", start }, { kind: "ready", start: owesTerms.data }, { kind: "update", message: "Please update." }, { kind: "unreachable", message: UNREACHABLE }] as Opening[]) {
        expect(waitsForCall(now, owesTerms)).toBe(false);
        expect(waitsForCall(now, tooOld)).toBe(false);
        expect(waits(inCall(), now, tooOld)).toBe(false);
      }
    });

    it("an answer that did not get through is not one that waits", () => {
      expect(waitsForCall(inApp, lost)).toBe(false);
      expect(waitsForCall(inApp, { ok: true, data: {} as never })).toBe(false);
      expect(inCall().settle(inApp, lost, false)).toBe(lost);
      expect(openingAfter(inApp, lost)).toBe(inApp);
    });

    it("the question that waited is put again when the last of the call's screens is left, and its answer counts", () => {
      const hold = inCall();
      expect(waits(hold, inApp, owesTerms)).toBe(true);
      expect(hold.leave()).toBe(true);
      expect(hold.settle(inApp, owesTerms, false)).toBe(owesTerms);
      // Asked and answered: the next screen left asks nothing more.
      hold.enter();
      expect(hold.leave()).toBe(false);
    });

    it("the server cannot be reached when the call's screens are left: the answer that waited counts, and is not lost", () => {
      for (const held of [owesTerms, tooOld, refusedTooOld]) {
        const hold = inCall();
        expect(waits(hold, inApp, held)).toBe(true);
        // Still in the call, a look that does not get through changes nothing, and what waits goes on waiting.
        expect(hold.settle(inApp, lost, false)).toBe(lost);
        expect(hold.leave()).toBe(true);
        expect(hold.settle(inApp, lost, false)).toBe(held);
        expect(openingAfter(inApp, held)).not.toBe(inApp);
        // Counted once: a later look that does not get through is only that.
        expect(hold.settle(inApp, lost, false)).toBe(lost);
        hold.enter();
        expect(hold.leave()).toBe(false);
      }
    });

    it("what waited is dropped when the person it waited for is no longer the one here", () => {
      const someoneElse = { kind: "ready", start: { ...start, me: { ...ada, id: "u2" } } } as const;
      // Signed out on this phone after the call, or somebody else signed in, and then no connection.
      for (const now of [signedOut(inApp), someoneElse, { kind: "asking" }] as Opening[]) {
        // (An answer that names a person. A bare "this copy is too old" names nobody: see below.)
        for (const held of [owesTerms, tooOld]) {
          const hold = inCall();
          expect(waits(hold, inApp, held)).toBe(true);
          expect(hold.leave()).toBe(true);
          expect(hold.settle(now, lost, false)).toBe(lost);
          // And it is gone for good.
          expect(hold.settle(inApp, lost, false)).toBe(lost);
        }
      }
      // "This copy is too old", said without a person, is about the copy: it counts for whoever is in the app then,
      // and shows nothing of anybody. Not for a phone where nobody is signed in: that one hears it when it next asks.
      const bare = inCall();
      expect(waits(bare, inApp, refusedTooOld)).toBe(true);
      expect(bare.leave()).toBe(true);
      expect(bare.settle(someoneElse, lost, false)).toBe(refusedTooOld);
      expect(openingAfter(someoneElse, refusedTooOld)).toEqual({ kind: "update", message: "Please update." });
      const nobody = inCall();
      expect(waits(nobody, inApp, refusedTooOld)).toBe(true);
      expect(nobody.leave()).toBe(true);
      expect(nobody.settle(signedOut(inApp), lost, false)).toBe(lost);
    });

    it("a newer answer of the server's takes the place of the one that waited", () => {
      const hold = inCall();
      expect(waits(hold, inApp, tooOld)).toBe(true);
      // The requirement was taken back while the call ran: the app goes on as it is, and nothing is owed.
      const fine = { ok: true, data: { ...start, me: ada } } as const;
      expect(hold.settle(inApp, fine, false)).toBe(fine);
      expect(hold.leave()).toBe(false);
      expect(hold.settle(inApp, lost, false)).toBe(lost);
    });

    it("from the call to the screen after it, the hold goes on, whichever of the two the phone says first", () => {
      // The new screen is in front before the old one has gone: never without a screen, so nothing is asked between.
      const overlap = inCall();
      expect(waits(overlap, inApp, tooOld)).toBe(true);
      overlap.enter();
      expect(overlap.leave()).toBe(false);
      expect(waits(overlap, inApp, tooOld)).toBe(true);
      expect(overlap.leave()).toBe(true);
      // The old one goes first: the question is put between the two, and its answer waits again for the new screen.
      const gap = inCall();
      expect(waits(gap, inApp, owesTerms)).toBe(true);
      expect(gap.leave()).toBe(true);
      gap.enter();
      expect(waits(gap, inApp, owesTerms)).toBe(true);
      // So does "could not reach the server" in that moment: the one that waited stays for later.
      expect(gap.settle(inApp, lost, false)).toBe(lost);
      expect(gap.leave()).toBe(true);
      // A screen that says twice that it is gone does not count below none.
      expect(gap.leave()).toBe(true);
      expect(gap.settle(inApp, lost, false)).toBe(owesTerms);
      expect(gap.leave()).toBe(false);
    });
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
