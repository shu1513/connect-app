import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import type { AppInsights } from "../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import type { Answer } from "@/lib/api-rules";
import { isInsights } from "@/lib/insights-rules";

/**
 * A host's numbers for her home screen (plans/161-post-results.md, part 5, point 4): the answer of "Insights",
 * asked once when the home screen comes into view for the signed-in host, again when the app comes back to the
 * front on it, and when she pulls the page down (`read`). It is its own question: not tied to the home page's
 * answer, the calendar's day, the minute or the feed, so nothing is asked again while she writes a post.
 *
 * `host` is the signed-in person when she has a host profile, and null for everyone else: nothing is asked then.
 * When a reading fails, the last answer of the same person stays, with no notice (`stale`: her graph stays, her
 * posts are not shown from it); with none, `failed` says so.
 * A refused sign-in clears it, whichever request met it (`refused` is the home page's own, which empties the
 * page; `emptied` says when another request of the page was refused). A late answer to an
 * earlier question, or to another account's, is thrown away. Nothing of it is kept on the phone.
 */
export function useHomeNumbers(host: string | null, refused: (answer: Answer<unknown>) => boolean, /** The home page has been emptied (a refused sign-in on any of its own requests, or a reading with nothing to show): her numbers go with it. */ emptied: boolean): { answer: AppInsights | null; failed: boolean; stale: boolean; read: () => Promise<void> } {
  const [state, setState] = useState<{ who: string; answer: AppInsights | null; stale: boolean } | null>(null);
  /** Only the newest question counts. */
  const newest = useRef(0);
  /** The newest question that got a whole answer: an older question's refusal counts unless a newer one was let in since (as on the home page). */
  const letIn = useRef(0);

  const read = useCallback(async () => {
    const mine = ++newest.current;
    if (!host) return setState(null);
    const answer = await ask<AppInsights>("/api/app/hosting/insights");
    if (letIn.current <= mine && refused(answer)) {
      // An answer still on its way no longer counts either.
      newest.current++;
      return setState(null);
    }
    if (mine !== newest.current) return;
    const data = answer.ok && isInsights(answer.data) ? answer.data : null;
    if (data) letIn.current = mine;
    // An answer that did not come, or cannot be read: what the same person had stays, marked as an earlier one.
    setState((was) => (data ? { who: host, answer: data, stale: false } : was?.who === host && was.answer ? { ...was, stale: true } : { who: host, answer: null, stale: false }));
  }, [host, refused]);

  useFocusEffect(
    useCallback(() => {
      void read();
      const listener = AppState.addEventListener("change", (now) => {
        if (now === "active") void read();
      });
      return () => {
        listener.remove();
        // An answer still on its way when the screen is left no longer counts.
        newest.current++;
      };
    }, [read]),
  );

  // When the home page is emptied, what was read for it goes too, and an answer still on its way no longer counts.
  // ("Try again" and a pull down ask anew.)
  const [wasEmptied, setWasEmptied] = useState(emptied);
  if (emptied !== wasEmptied) {
    setWasEmptied(emptied);
    if (emptied) setState(null);
  }
  useEffect(() => {
    if (emptied) newest.current++;
  }, [emptied]);

  // What another person had is never shown.
  const own = state && state.who === host ? state : null;
  return { answer: own?.answer ?? null, failed: own !== null && own.answer === null, stale: own?.stale ?? false, read };
}
