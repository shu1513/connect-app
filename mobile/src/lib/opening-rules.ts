/**
 * What the app shows when it opens, from the server's answer to its first question
 * (plans/45-phone-apps/02-the-frame.md). Plain logic, tested on its own.
 */
import type { AppStart } from "../../../src/lib/app-door/types";
import { UNREACHABLE, type Answer } from "./api-rules";
import { DOOR_WORDS } from "../../../src/lib/app-door/door-words";
import { APP_NAME } from "../../../src/lib/home/app-name";
import { APP_WORDS, type AppWords } from "../../../src/lib/home/app-words";
import { say } from "../../../src/lib/home/say";

export type Opening =
  /** Still asking. */
  | { kind: "asking" }
  /** The server answered; the app carries on with what it said. */
  | { kind: "ready"; start: AppStart }
  /** This copy of the app is too old: a screen that says so, and nothing else. */
  | { kind: "update"; message: string }
  /** The server could not be reached: say so plainly, and offer to try again. */
  | { kind: "unreachable"; message: string };

/** The server's own sentence for a copy that is too old (src/lib/app-door/door-words.ts), in English. */
export const PLEASE_UPDATE = say(DOOR_WORDS.update_needed, { app: APP_NAME }, "en");

/** The two sentences the app itself puts on the opening screen, in the language in effect (plans/171). With none handed over: English. */
export type OpeningWords = { pleaseUpdate: string; unreachable: string };
const ENGLISH_OPENING: OpeningWords = { pleaseUpdate: PLEASE_UPDATE, unreachable: UNREACHABLE };

/**
 * Under "please update", for this kind of phone: the button that opens its store, and, while the app is in no
 * store, one sentence that names the store and says the update is not there yet. Whole sentences for each
 * store, because a store's name cannot be put into a sentence the same way in every language.
 */
export function storeWords(platform: "android" | "ios", words: AppWords = APP_WORDS): { open: string; notYet: string } {
  return platform === "ios" ? { open: words.openAppStore, notYet: words.notInAppStore } : { open: words.openGooglePlay, notYet: words.notInGooglePlay };
}

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);

/**
 * Whether an answer really is the opening answer, with every part the screens read. The type
 * says what the server promises; this is the check that it kept the promise, so that half an
 * answer, or some other site's answer, never opens the app.
 */
export function isStart(data: unknown): data is AppStart {
  if (!isThing(data) || typeof data.updateNeeded !== "boolean" || typeof data.termsVersion !== "string" || typeof data.supportEmail !== "string") return false;
  const switches = data.switches;
  if (!isThing(switches) || typeof switches.tips !== "boolean" || typeof switches.availableNow !== "boolean") return false;
  if (switches.memberships !== "on" && switches.memberships !== "use_only" && switches.memberships !== "off") return false;
  const me = data.me;
  if (me === null) return true;
  if (!isThing(me) || typeof me.id !== "string" || typeof me.name !== "string" || typeof me.email !== "string" || typeof me.paused !== "boolean") return false;
  if (me.timeZone !== null && typeof me.timeZone !== "string") return false;
  if (me.next !== null && me.next !== "welcome") return false;
  return me.host === null || (isThing(me.host) && typeof me.host.status === "string" && typeof me.host.hidden === "boolean");
}

/**
 * What a paused person reads on the home screen (plans/45-phone-apps/09a-what-is-built-put-right.md,
 * decision 3), paragraph by paragraph: that the account is paused, what it can still do, where the
 * reason is, and where to write. Never the reason itself: the server does not send it. It is typed
 * by a person at Connect, and is in the email sent at the pause and on the website.
 */
export function pausedWords(supportEmail: string, words: AppWords = APP_WORDS, language = "en"): string[] {
  return words.paused.map((sentence) => say(sentence, { app: APP_NAME, supportEmail }, language));
}

/**
 * Whether an answer says "this copy is too old", in so many words. This is read before anything
 * else about the answer: a later server may send parts this copy does not know, and an old copy
 * must still understand that it has to be updated.
 */
function saysUpdate(data: unknown): boolean {
  return isThing(data) && data.updateNeeded === true;
}

/**
 * Whether Connect itself answered: a whole opening answer, "please update", or one of its own
 * refusals. Not getting through (no connection, some other site's page, half an answer) is the
 * other case.
 */
export function gotThrough(answer: Answer<AppStart>): boolean {
  return answer.ok ? saysUpdate(answer.data) || isStart(answer.data) : answer.code !== "unreachable";
}

/** Whether an answer of the opening address says, as a whole answer, that somebody is signed in. */
export function someoneSignedIn(answer: Answer<AppStart>): boolean {
  return answer.ok && isStart(answer.data) && answer.data.me !== null;
}

/** Whether an answer of the opening address says, as a whole answer, that nobody is signed in. (Not getting through, a refusal, and "please update" say nothing about it.) */
export function nobodySignedIn(answer: Answer<AppStart>): boolean {
  return answer.ok && isStart(answer.data) && !saysUpdate(answer.data) && answer.data.me === null;
}

/**
 * Where an answer of the opening address leads. An answer that says "update" leads to the update
 * screen even though the address itself answered; a refusal of any other kind is treated as not
 * having reached Connect, since the opening address refuses nobody who comes the app's way; and
 * so is an answer without the parts it must have.
 */
export function openingFrom(answer: Answer<AppStart>, said: OpeningWords = ENGLISH_OPENING): Opening {
  if (answer.ok) {
    if (saysUpdate(answer.data)) return { kind: "update", message: said.pleaseUpdate };
    return isStart(answer.data) ? { kind: "ready", start: answer.data } : { kind: "unreachable", message: said.unreachable };
  }
  if (answer.code === "update_needed") return { kind: "update", message: answer.message };
  return { kind: "unreachable", message: answer.message };
}

/**
 * What the app shows after an answer, given what it shows now. Once the app is open and in use, a
 * question asked quietly (on coming back to the front) that does not get through changes nothing:
 * the person keeps the screen they were on, and whatever they do next says for itself if Connect
 * cannot be reached. Whatever Connect itself answers always counts: a newer answer replaces the
 * old one (someone signed out elsewhere is signed out here), "this copy is too old" closes the
 * app, and a refusal never leaves the old, signed-in screens standing.
 */
/**
 * What the app shows the moment someone signs out, before the server has been asked anything:
 * the same app with nobody signed in. It does not wait for the server, and does not depend on
 * reaching it: a phone handed to the next person shows nothing of the one before.
 */
export function signedOut(now: Opening): Opening {
  return now.kind === "ready" ? { kind: "ready", start: { ...now.start, me: null } } : now;
}

/**
 * What the app shows once the Account screen has read a person's name and time zone from the
 * server (plans/45-phone-apps/18-the-account-page.md): the same opening answer with those two
 * brought in line, so that the rest of the app has the new name without the opening question
 * being asked again. Only for the very person the Account screen read (`id`): if somebody else
 * is signed in by now, or nobody, nothing changes. Gives back the same thing when nothing differs.
 */
export function withDetails(now: Opening, id: string, details: { name: string; timeZone: string | null }): Opening {
  if (now.kind !== "ready" || now.start.me?.id !== id) return now;
  const me = now.start.me;
  if (me.name === details.name && me.timeZone === details.timeZone) return now;
  return { kind: "ready", start: { ...now.start, me: { ...me, name: details.name, timeZone: details.timeZone } } };
}

/**
 * Whether an answer waits while one of a call's own screens is in front (the call, the screen after it, the three
 * choices, a report about the call): plans/184-a-call-is-not-interrupted.md. Two answers take every screen of the
 * app away, "this copy is too old" and "terms to accept", and either can become true in the middle of a call. The
 * person who is signed in and in the app then keeps the screens they have: the server still answers a call's own
 * addresses for them (src/lib/app-door/gate.ts, `safety`), and the question is put when they leave those screens.
 * Every other answer counts at once, as always: signed out elsewhere, or somebody else signed in. That goes for an
 * answer that says both, "too old" and "nobody is signed in": who is signed in comes first.
 */
export function waitsForCall(now: Opening, answer: Answer<AppStart>): boolean {
  if (now.kind !== "ready" || now.start.me === null || now.start.me.next !== null) return false;
  if (!answer.ok) return answer.code === "update_needed";
  // A whole answer names who is signed in. (One that only says "too old" names nobody, and waits.)
  if (isStart(answer.data) && answer.data.me?.id !== now.start.me.id) return false;
  if (saysUpdate(answer.data)) return true;
  return isStart(answer.data) && answer.data.me?.next === "welcome";
}

/**
 * The count that goes with it: how many of a call's own screens are in front (one, or none; for a moment two or
 * none while one takes the other's place), and the answer that waits. Plain bookkeeping, kept here so that it is
 * tested; the app has one of these for as long as it runs (./opening.tsx).
 */
export type CallHold = {
  /** One of a call's own screens came in front. */
  enter: () => void;
  /** It no longer is. True when no such screen is left and an answer waits: the opening question is put again now. */
  leave: () => boolean;
  /**
   * What an answer that just came in counts as. Null: it waits, and changes nothing. Otherwise the answer to go by,
   * which is the one that came in, with one exception: the server could not be reached, an answer waits, and no call
   * screen holds it back any more. Then the one that waited counts, so that it is not lost to a bad connection
   * (only while the same person is still signed in and in the app).
   * `fromCall`: the call's screen itself asked, because the server refused it; that answer never waits, so a screen
   * that cannot go on still leads to the update or the terms.
   */
  settle: (now: Opening, answer: Answer<AppStart>, fromCall: boolean) => Answer<AppStart> | null;
};

export function callHold(): CallHold {
  let screens = 0;
  let waited: Answer<AppStart> | null = null;
  return {
    enter: () => {
      screens++;
    },
    leave: () => {
      screens = Math.max(0, screens - 1);
      return screens === 0 && waited !== null;
    },
    settle: (now, answer, fromCall) => {
      if (!fromCall && screens > 0 && waitsForCall(now, answer)) {
        waited = answer;
        return null;
      }
      // The server answered, and this answer counts: whatever waited is older than it.
      if (gotThrough(answer)) {
        waited = null;
        return answer;
      }
      if (waited === null || screens > 0) return answer;
      const kept = waited;
      waited = null;
      // Only for the very person it waited for, still signed in and in the app. Signed out on this phone meanwhile,
      // or somebody else signed in: what waited was about someone who is no longer here, and is dropped.
      return waitsForCall(now, kept) ? kept : answer;
    },
  };
}

export function openingAfter(now: Opening, answer: Answer<AppStart>, said?: OpeningWords): Opening {
  if (now.kind === "ready" && !gotThrough(answer)) return now;
  const next = openingFrom(answer, said);
  // The same answer as before is the same thing: the question is asked whenever a place comes in front
  // (plans/61-walk-findings.md), and an answer that changes nothing redraws nothing.
  return now.kind === "ready" && next.kind === "ready" && JSON.stringify(now.start) === JSON.stringify(next.start) ? now : next;
}
