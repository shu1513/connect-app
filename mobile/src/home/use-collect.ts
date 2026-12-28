import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import type { AppEarnings, AppEarningsCollected } from "../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import type { Answer } from "@/lib/api-rules";
import { homeCollectOf, isEarnings, saidAfterPress } from "@/lib/earnings-rules";
import { useWatch } from "@/lib/here";

/**
 * "Collect earnings" on a host's home screen (plans/186-collect-on-home.md): the answer of "My earnings", asked
 * when the home screen comes into view for the signed-in host, again when the app comes back to the front on it,
 * and when she pulls the page down (`read`). It is its own question, as her numbers are: the page does not wait
 * for it.
 *
 * `host` is the signed-in person when she has a host profile, and null for everyone else: nothing is asked then.
 * An answer that did not come leaves no box, and while a newer reading is on its way the buttons cannot be pressed
 * (`off`): an amount from an earlier reading never stands beside a button that works. A
 * refused sign-in clears it (`refused`, `emptied`: as for her numbers). A late answer to an earlier question, or
 * to another account's, is thrown away. Nothing of it is kept on the phone.
 *
 * `collect` is the press after the question: it sends the number that came with the button, and that the press
 * was made on the home screen (the server then answers with what the collection did), reads again, and then says
 * what the server answered (`said`), on the visit the press was made in.
 */
export function useHomeCollect(host: string | null, refused: (answer: Answer<unknown>) => boolean, /** The home page has been emptied: what was read for it goes too. */ emptied: boolean) {
  const [state, setState] = useState<{ who: string; answer: AppEarnings | null } | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  /** How many readings are on their way: while one is, the amounts on the screen may be old, and nothing can be pressed. */
  const [reading, setReading] = useState(0);
  /** Only the newest question counts. */
  const newest = useRef(0);
  /** The newest question that got a whole answer: an older question's refusal counts unless a newer one was let in since. */
  const letIn = useRef(0);
  const busy = useRef(false);
  const watch = useWatch();

  const read = useCallback(async () => {
    const mine = ++newest.current;
    if (!host) return setState(null);
    setReading((count) => count + 1);
    try {
      const answer = await ask<AppEarnings>("/api/app/hosting/earnings");
      if (letIn.current <= mine && refused(answer)) {
        newest.current++;
        return setState(null);
      }
      if (mine !== newest.current) return;
      const data = answer.ok && isEarnings(answer.data) ? answer.data : null;
      if (data) letIn.current = mine;
      setState({ who: host, answer: data });
    } finally {
      setReading((count) => count - 1);
    }
  }, [host, refused]);

  useFocusEffect(
    useCallback(() => {
      // What an earlier visit's press answered belongs to that visit.
      setSaid(null);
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

  const [wasEmptied, setWasEmptied] = useState(emptied);
  if (emptied !== wasEmptied) {
    setWasEmptied(emptied);
    if (emptied) setState(null);
  }
  useEffect(() => {
    if (emptied) newest.current++;
  }, [emptied]);

  const collect = useCallback(
    async (button: { id: string; notKnown: string; seen?: string }) => {
      // Two quick presses are one request. (The same number is one collection in any case.)
      if (busy.current) return;
      busy.current = true;
      const still = watch();
      setSending(true);
      setSaid(null);
      // The server sends the shares before it answers, which can take longer than the app usually waits.
      const answer = await ask<AppEarningsCollected>("/api/app/hosting/earnings/collect", { body: { collectionId: button.id, from: "home", ...(button.seen ? { seen: button.seen } : {}) }, slow: true });
      const words = saidAfterPress(answer, button.notKnown);
      // Whatever came back, or nothing: what the server now says is what the box shows.
      await read();
      if (still()) setSaid(words);
      busy.current = false;
      setSending(false);
    },
    [read, watch],
  );

  // What another person had is never shown.
  const own = state && state.who === host ? state : null;
  return { offer: homeCollectOf(own?.answer ?? null), said, sending, off: reading > 0, collect, read };
}
