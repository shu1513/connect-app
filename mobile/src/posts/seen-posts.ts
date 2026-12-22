import { useFocusEffect } from "expo-router";
import { type ComponentRef, useCallback, useEffect, useRef, useState } from "react";
import { AppState, type View } from "react-native";
import { ask } from "@/lib/api";
import { halfInSight, SEEN } from "@/lib/post-rules";
import { usePageView } from "@/ui/pieces";

type Card = ComponentRef<typeof View>;

/**
 * Tells the server which posts of the home feed were really on the screen (plans/161-post-results.md, R1 and part
 * 4), as the website's feed does: a post counts once it has been at least half in sight for one second, while the
 * app is in front and Home is the screen on top. Each post is told once for as long as this feed stands; pulling
 * the page down starts the feed, and so the telling, afresh.
 *
 * The page says when it has come to rest; each card not yet told is then measured, and one that is half in sight
 * gets its second. It is measured once more when the second is over, because the page does not say when it starts
 * to move. A few posts go in one signal. A signal that did not get through is forgotten: the post is told the next
 * time it comes to rest in sight. Nothing is shown to the person either way.
 *
 * Returns what a card hands its outer box to, by the post's number.
 */
export function useSeenPosts(ids: readonly string[]): (id: string) => (card: Card | null) => void {
  const view = usePageView();
  const cards = useRef(new Map<string, Card>());
  const told = useRef(new Set<string>());
  const waiting = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const due = useRef<string[]>([]);
  const sending = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Home is the screen on top, and the app is in front. */
  const inFront = useRef(false);
  /** Counts up when the screen or the app comes back to the front: the cards are then looked at again. */
  const [back, setBack] = useState(0);

  const stop = useCallback(() => {
    for (const timer of waiting.current.values()) clearTimeout(timer);
    waiting.current.clear();
  }, []);

  const send = useCallback(() => {
    sending.current = null;
    while (due.current.length > 0) {
      const batch = due.current.splice(0, SEEN.atOnce);
      void ask("/api/app/posts/seen", { body: { ids: batch } }).then((answer) => {
        // Not through: these may be told again when they next rest in sight.
        if (!answer.ok) for (const id of batch) told.current.delete(id);
      });
    }
  }, []);


  useFocusEffect(
    useCallback(() => {
      inFront.current = AppState.currentState === "active";
      setBack((count) => count + 1);
      const listener = AppState.addEventListener("change", (state) => {
        inFront.current = state === "active";
        if (inFront.current) setBack((count) => count + 1);
        else stop();
      });
      return () => {
        listener.remove();
        inFront.current = false;
        stop();
      };
    }, [stop]),
  );

  const key = ids.join(",");
  const { settled, top, bottom } = view;
  useEffect(() => {
    // The page moved, grew or came back: whatever second was running starts again from here.
    stop();
    if (!inFront.current) return;
    /** Looks at one card now, and hands on whether at least half of it is in the page's window as it stands. */
    const look = (id: string, then: (inSight: boolean) => void) => {
      const card = cards.current.get(id);
      if (!card) return then(false);
      card.measureInWindow((_x, y, _width, height) => then(halfInSight({ y, height }, { top, bottom })));
    };
    for (const id of key ? key.split(",") : []) {
      if (told.current.has(id)) continue;
      look(id, (inSight) => {
        if (!inSight || waiting.current.has(id) || told.current.has(id)) return;
        waiting.current.set(
          id,
          setTimeout(() => {
            waiting.current.delete(id);
            // Still there after the second, with the app still in front?
            look(id, (still) => {
              if (!still || !inFront.current || told.current.has(id)) return;
              told.current.add(id);
              due.current.push(id);
              sending.current ??= setTimeout(send, SEEN.gatherMs);
            });
          }, SEEN.ms),
        );
      });
    }
  }, [settled, top, bottom, key, back, send, stop]);

  useEffect(
    () => () => {
      stop();
      if (sending.current) clearTimeout(sending.current);
    },
    [stop],
  );

  return useCallback(
    (id: string) => (card: Card | null) => {
      if (card) cards.current.set(id, card);
      else cards.current.delete(id);
    },
    [],
  );
}
