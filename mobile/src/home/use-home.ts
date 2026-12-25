import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import type { AppHome } from "../../../src/lib/app-door/types";
import { ask, unreachable } from "@/lib/api";
import type { Answer } from "@/lib/api-rules";
import { isHome } from "@/lib/home-rules";
import { forgetKeptFeed, keepFeed, keptFeedRound } from "@/lib/kept-feed";
import { useOpening } from "@/lib/opening";
import { blocksSent } from "@/lib/requests-fresh";

/** The door's refusals that mean "this person may not see this": no sign-in, an address not confirmed, "18 and terms" to do, a copy too old, not the app. */
const SHUT_OUT: readonly string[] = ["not_signed_in", "confirm_email", "welcome_needed", "update_needed", "not_the_app"];

/**
 * The home page's data, and when it is asked for again
 * (plans/45-phone-apps/04-the-home-page.md, decisions 1, 2 and 5): when the page opens, when the
 * day in view changes, when the page is pulled down, when the app comes back to the front, and
 * every minute while the page is in front.
 *
 * When a newer answer does not come because Connect cannot be reached, what is on the screen
 * stays, with a line saying so. When the server refuses (the sign-in ran out, "18 and terms" is
 * to do again, this copy is too old), everything is taken off the screen at once: it was shown to
 * someone the server no longer takes for that person. The opening question then says where they
 * belong.
 *
 * Reading the home page never makes suggestions. When the answer says today's have not been made,
 * the app asks for that in a step of its own, and then reads again.
 */
export function useHome(day: string | null) {
  const { refresh: askOpening, signedInNow } = useOpening();
  const [home, setHome] = useState<AppHome | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [pulling, setPulling] = useState(false);
  /** The newest question, while it is under way (its number); null when it has been answered. */
  const [asking, setAsking] = useState<number | null>(null);
  /** The newest question that got a whole answer: an older question's refusal counts unless a newer one was let in since. */
  const letIn = useRef(0);
  /** Only the newest question counts. */
  const newest = useRef(0);
  /** How many blocks had been sent when this page was last emptied or first shown (see lib/requests-fresh.ts). */
  const blocksSeen = useRef(blocksSent());

  /**
   * What a refusal does, whichever request of the page met it (reading the page, a step of the
   * suggestions): the page is emptied at once, any answer still on its way no longer counts, and
   * the opening question is asked. True when the answer was a refusal.
   */
  const refused = useCallback(
    (answer: Answer<unknown>): boolean => {
      // Only the refusals that say "this person may not be here": a step that merely failed (a host could not be
      // hidden, say) is that step's own to tell, beside what was pressed.
      if (answer.ok || !SHUT_OUT.includes(answer.code)) return false;
      newest.current++;
      setHome(null);
      // The feed kept on the phone goes too: it was kept for someone the server no longer takes for that person.
      forgetKeptFeed();
      setProblem(answer.message);
      void askOpening();
      return true;
    },
    [askOpening],
  );

  const load = useCallback(async () => {
    const mine = ++newest.current;
    // Who asks. The feed of an answer is kept on the phone for next time only for the person who asked for it.
    // An answer asked for before a block or a sign-out is not kept (it may still hold what was just forgotten).
    const who = signedInNow();
    const round = keptFeedRound();
    const keep = (data: AppHome) => {
      if (who && who === signedInNow()) keepFeed(who, data, round);
    };
    const read = () => ask<AppHome>(`/api/app/home${day ? `?day=${day}` : ""}`);
    setAsking(mine);
    try {
      let answer = await read();
      // A refusal counts even from a question that a newer one has overtaken, unless a newer one was let in since:
      // the server has said this person may not be here, whatever became of the newer question.
      if (letIn.current <= mine && refused(answer)) return;
      if (mine !== newest.current) return;
      if (!(answer.ok && isHome(answer.data))) {
        setProblem(answer.ok ? unreachable() : answer.message);
        return;
      }
      letIn.current = mine;
      setHome(answer.data);
      keep(answer.data);
      setProblem(null);
      // Today's suggestions have not been made: asked for in a step of its own, then read again. (Once made, the
      // server says so from then on, so this happens once a day; if the step fails it is tried again with the next reading.)
      const suggested = answer.data.suggested;
      if (!suggested || suggested.made) return;
      const made = await ask("/api/app/suggestions/make", { body: {} });
      if (letIn.current <= mine && refused(made)) return;
      if (mine !== newest.current || !made.ok) return;
      answer = await read();
      if (letIn.current <= mine && refused(answer)) return;
      if (mine !== newest.current) return;
      if (answer.ok && isHome(answer.data)) {
        setHome(answer.data);
        keep(answer.data);
      }
    } finally {
      setAsking((now) => (now === mine ? null : now));
    }
  }, [day, refused, signedInNow]);

  // While the page is in front: now, on coming back to the app, and every so often.
  const every = home?.refreshSeconds ?? 60;
  useFocusEffect(
    useCallback(() => {
      // Someone was blocked elsewhere in the app since this page was read (plans/143-home-rows-say-what-they-are.md):
      // what it held, that person's request with their details, is not shown again, not while the fresh reading is on
      // its way and not if that reading fails. The page then waits as it does when it has nothing yet.
      if (blocksSent() !== blocksSeen.current) {
        blocksSeen.current = blocksSent();
        newest.current++;
        setHome(null);
        setProblem(null);
      }
      void load();
      const listener = AppState.addEventListener("change", (state) => {
        if (state === "active") void load();
      });
      const timer = setInterval(() => {
        if (AppState.currentState === "active") void load();
      }, Math.max(every, 15) * 1000);
      return () => {
        listener.remove();
        clearInterval(timer);
      };
    }, [load, every]),
  );

  // A new question is under way whenever the day changes; an older answer for another day no longer counts.
  useEffect(() => () => void newest.current++, [day]);

  const pull = useCallback(async () => {
    setPulling(true);
    await load();
    setPulling(false);
  }, [load]);

  return { home, problem, pulling, pull, reload: load, asking: asking !== null, refused };
}
