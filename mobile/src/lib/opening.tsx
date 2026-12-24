/**
 * The app's first question to the server, asked when it opens and whenever it comes back to the
 * front, and its answer for every screen to read (plans/45-phone-apps/02-the-frame.md).
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AppState } from "react-native";
import type { AppStart } from "../../../src/lib/app-door/types";
import { ask, unreachable } from "./api";
import type { Answer } from "./api-rules";
import { RENEW_LOOK_MS, renewSignIn, signOut, startLeaving } from "./auth";
import { forFront, keepForFront } from "./delete-rules";
import { forgetKeptFeed, keptFeedIsFor } from "./kept-feed";
import { languageIs, languageNow, wordsNow } from "./language";
import { languageNamed } from "./language-rules";
import { isStart, openingAfter, signedOut, withDetails, type Opening } from "./opening-rules";
import { syncPhone } from "./phone-notices";
import { forgetPhotos } from "./photos";
import { whereFor } from "./where-rules";
import { APP_NAME } from "../../../src/lib/home/app-name";
import { say } from "../../../src/lib/home/say";

type Value = {
  opening: Opening;
  /** "Try again", pressed by the person. */
  askAgain: () => void;
  /** Asks again quietly, after something changed who is signed in or what stands in the way. Gives back the server's answer. */
  refresh: () => Promise<Answer<AppStart>>;
  /** Called when someone starts to sign in: an answer still on its way, asked for whoever was there before, no longer counts. */
  forgetQuestions: () => void;
  /** Signs out. The app shows nobody signed in at once, whether or not the server can be reached. False, and nothing changed, in the rare case that this phone could not do its own part. */
  leave: () => Promise<boolean>;
  /** Who the server last said is signed in on this phone (null: nobody, or not known yet). For an answer that comes back late: it is only acted on for the person who asked. */
  signedInNow: () => string | null;
  /** The Account screen has read this person's name and time zone from the server: the rest of the app shows them from now on. The opening question is not asked again for it. */
  nowCalled: (id: string, details: { name: string; timeZone: string | null }) => void;
};
const OpeningContext = createContext<Value>({ opening: { kind: "asking" }, askAgain: () => {}, refresh: async () => ({ ok: false, code: "unreachable", message: "" }), forgetQuestions: () => {}, leave: async () => false, signedInNow: () => null, nowCalled: () => {} });

export function OpeningProvider({ children }: { children: ReactNode }) {
  const [opening, setOpening] = useState<Opening>({ kind: "asking" });
  /** Only the newest question counts: a slow answer to an older one must not overwrite a newer answer. */
  const newest = useRef(0);
  /** Who the server last said is signed in (null: nobody; undefined: not known yet). */
  const who = useRef<string | null | undefined>(undefined);

  /** Puts the question, quietly: what is on the screen stays until the answer is in. */
  const put = useCallback(async (renewNow = false) => {
    const mine = ++newest.current;
    // First the phone's own request that keeps the sign-in alive (part 01, decision 2), then the question.
    await renewSignIn(renewNow);
    const answer = await ask<AppStart>("/api/app/start");
    if (mine === newest.current) {
      // A whole answer says who is signed in. When that is someone else than before, what the app kept for the
      // person before (photos) is dropped here, before any screen for the new person is drawn.
      if (answer.ok && isStart(answer.data)) {
        const now = answer.data.me?.id ?? null;
        if (who.current !== undefined && who.current !== now) forgetPhotos();
        // The feed kept on the phone from last time stays only for the person the server names.
        keptFeedIsFor(now);
        // The language the server answers in is the one the app's own screens are said in (plans/171). When it is
        // another one than before, the feed kept from last time goes: its sentences are in the old language.
        const language = languageNamed(answer.data);
        if (language && languageIs(language)) forgetKeptFeed();
        // Somebody was signed in here, and the server now says nobody is, without "Sign out" having been pressed on this
        // phone (pressing it clears `who` first): the first screen says so, unless it already has a sentence to say
        // (plans/61-walk-findings.md).
        if (who.current && now === null && forFront() === null) keepForFront(wordsNow("app").signedOutHere);
        who.current = now;
        // This phone's registration for notifications follows who is signed in and at home in the app: registered
        // for them, ended for whoever was there before (plans/45-phone-apps/12-notifications.md, decision 8).
        void syncPhone(whereFor(answer.data) === "home" ? now : null);
      }
      // The two sentences the app itself puts on the opening screen, in the language in effect.
      const said = { pleaseUpdate: say(wordsNow("door").update_needed, { app: APP_NAME }, languageNow()), unreachable: unreachable() };
      setOpening((now) => openingAfter(now, answer, said));
    }
    return answer;
  }, []);

  useEffect(() => {
    // On opening, the app already shows "asking".
    void put(true);
    // Coming back to the front: ask again.
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") void put();
    });
    // While the app stays open and in front: keep the sign-in alive. Not while it is out of sight: a renewal is a
    // sign of life on the server, and an app left in a pocket must not count as "opened" (plans/155, rule 1).
    const timer = setInterval(() => {
      if (AppState.currentState === "active") void renewSignIn();
    }, RENEW_LOOK_MS);
    return () => {
      listener.remove();
      clearInterval(timer);
    };
  }, [put]);

  /** "Try again", pressed by the person: say that the app is asking, then ask. */
  const askAgain = useCallback(() => {
    setOpening({ kind: "asking" });
    void put();
  }, [put]);

  const refresh = useCallback(() => put(), [put]);
  const forgetQuestions = useCallback(() => {
    newest.current++;
  }, []);

  const leave = useCallback(async () => {
    // An answer still on its way was asked as the person who is leaving: it no longer counts.
    newest.current++;
    // From here on the app asks as nobody, and the phone remembers that a sign-out is under way: first, before the screen changes.
    // The feed kept on the phone goes first of all, so that it is gone whatever becomes of the sign-out (plans/119).
    forgetKeptFeed();
    const begun = await startLeaving();
    if (!begun) return false;
    forgetPhotos();
    who.current = null;
    // Notifications for the person who is leaving stop: the server is told, now or (if it cannot be reached) the
    // next time it can. Telling it needs no sign-in, so it does not wait for the sign-out and is not undone by it.
    void syncPhone(null);
    setOpening(signedOut);
    // "finished": the phone could not note the sign-out, so all of it was done before the screen changed.
    if (begun === "noted") await signOut();
    await put();
    return true;
  }, [put]);

  const signedInNow = useCallback(() => who.current ?? null, []);

  const nowCalled = useCallback((id: string, details: { name: string; timeZone: string | null }) => {
    setOpening((now) => withDetails(now, id, details));
  }, []);

  return <OpeningContext.Provider value={{ opening, askAgain, refresh, forgetQuestions, leave, signedInNow, nowCalled }}>{children}</OpeningContext.Provider>;
}

export function useOpening(): Value {
  return useContext(OpeningContext);
}

/** What the server said when the app opened. Only for screens shown once the app is ready. */
export function useStart(): AppStart | null {
  const { opening } = useOpening();
  return opening.kind === "ready" ? opening.start : null;
}
