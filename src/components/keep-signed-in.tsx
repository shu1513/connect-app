"use client";

import { useEffect } from "react";

/** Asked again no sooner than this. A login is extended at most once a day (src/lib/auth.ts, `updateAge`), so a few times a day is plenty. */
const EVERY_MS = 6 * 3_600_000;
const KEY = "connect:sign-in-renewed";
/** For a browser that keeps nothing for a tab: the same rule, for as long as this page stays open. */
let askedAt = 0;

function lastAsked(): number {
  try {
    return Math.max(askedAt, Number(window.sessionStorage.getItem(KEY)) || 0);
  } catch {
    return askedAt;
  }
}

function noteAsked(at: number) {
  askedAt = at;
  try {
    window.sessionStorage.setItem(KEY, String(at));
  } catch {
    // Nothing can be kept for this tab: `askedAt` alone holds it.
  }
}

/**
 * Keeps "logged in for 30 days from last use" true in a browser (plans/03-accounts.md, "Sessions").
 *
 * The pages read the login on the server, and the server cannot hand a renewed cookie to the browser
 * from there (src/lib/session.ts reads without extending for that reason). So the browser asks the login
 * tool itself, as the phone apps do (mobile/src/lib/auth.ts, `renewSignIn`): the login tool extends a
 * login that is more than a day old and answers with the renewed cookie, which the browser keeps.
 *
 * Asked when a tab opens and when it comes back into view, at most every few hours for one tab. With
 * nobody logged in the login tool answers "nobody" at once and changes nothing.
 */
export function KeepSignedIn() {
  useEffect(() => {
    let asking = false;
    const renew = async () => {
      if (asking || document.visibilityState !== "visible" || Date.now() - lastAsked() < EVERY_MS) return;
      asking = true;
      try {
        const answer = await fetch("/api/auth/get-session", { cache: "no-store" });
        if (answer.ok) noteAsked(Date.now());
      } catch {
        // Not reached: asked again when the tab is next opened or looked at.
      } finally {
        asking = false;
      }
    };
    void renew();
    window.addEventListener("focus", renew);
    document.addEventListener("visibilitychange", renew);
    return () => {
      window.removeEventListener("focus", renew);
      document.removeEventListener("visibilitychange", renew);
    };
  }, []);
  return null;
}
