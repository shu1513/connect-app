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
 * gets its second. While a finger moves the page, or it glides on, no second runs: every one stops the moment the
 * page begins to move. When the page only grew (the next cards arrived under the ones in sight), a second that is
 * running goes on for a card that is still in sight. A card is measured once more when its second is over.
 *
 * A few posts go in one signal. A signal is sent once: when no answer comes, nobody knows whether it was counted,
 * and a post is rather counted once too few than twice. Nothing is shown to the person either way.
 *
 * Returns what a card hands its outer box to, by the post's number.
 */
export function useSeenPosts(ids: readonly string[]): (id: string) => (card: Card | null) => void {
  const { settled, top, bottom, moving } = usePageView();
  const cards = useRef(new Map<string, Card>());
  const told = useRef(new Set<string>());
  const waiting = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const due = useRef<string[]>([]);
  const sending = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Home is the screen on top, and the app is in front. */
  const inFront = useRef(false);
  /** Whether the page is being moved, and where its own window is, as they stand now: read when a second is over. */
  const page = useRef({ moving, top, bottom });
  /** Counts up when the screen or the app comes back to the front: the cards are then looked at again. */
  const [back, setBack] = useState(0);

  const stop = useCallback(() => {
    for (const timer of waiting.current.values()) clearTimeout(timer);
    waiting.current.clear();
  }, []);

  const send = useCallback(() => {
    sending.current = null;
    while (due.current.length > 0) void ask("/api/app/posts/seen", { body: { ids: due.current.splice(0, SEEN.atOnce) } });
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
  useEffect(() => {
    page.current = { moving, top, bottom };
    // Not in front, or the page is on the move: no second runs.
    if (!inFront.current || moving) return stop();
    const now = key ? key.split(",") : [];
    // A card that is no longer in the list has no second any more.
    for (const [id, timer] of waiting.current) {
      if (now.includes(id)) continue;
      clearTimeout(timer);
      waiting.current.delete(id);
    }
    /** Looks at one card now, and hands on whether at least half of it is in the page's window as it stands. */
    const look = (id: string, then: (inSight: boolean) => void) => {
      const card = cards.current.get(id);
      if (!card) return then(false);
      card.measureInWindow((_x, y, _width, height) => then(halfInSight({ y, height }, page.current)));
    };
    for (const id of now) {
      if (told.current.has(id)) continue;
      look(id, (inSight) => {
        const running = waiting.current.get(id);
        if (!inSight) {
          // Out of sight where the page came to rest: its second, if one ran, is over without a view.
          if (running) clearTimeout(running);
          waiting.current.delete(id);
          return;
        }
        // Still in sight with its second running (the page only grew, or came to rest twice): the second goes on.
        if (running || told.current.has(id) || !inFront.current || page.current.moving) return;
        waiting.current.set(
          id,
          setTimeout(() => {
            waiting.current.delete(id);
            // Still there after the second, with the app still in front and the page at rest?
            look(id, (still) => {
              if (!still || !inFront.current || page.current.moving || told.current.has(id)) return;
              told.current.add(id);
              due.current.push(id);
              sending.current ??= setTimeout(send, SEEN.gatherMs);
            });
          }, SEEN.ms),
        );
      });
    }
  }, [settled, top, bottom, moving, key, back, send, stop]);

  useEffect(
    () => () => {
      stop();
      // The feed goes away while a few posts wait to be told together: they are told now, as on the website.
      if (sending.current) {
        clearTimeout(sending.current);
        send();
      }
    },
    [stop, send],
  );

  return useCallback(
    (id: string) => (card: Card | null) => {
      if (card) cards.current.set(id, card);
      else cards.current.delete(id);
    },
    [],
  );
}
