"use client";

import { useEffect, useRef } from "react";
import { postsSeenAction } from "@/app/posts/actions";
import { COUNTING } from "@/lib/posts/result-rules";

/** After the first post has counted, the signal waits this long for the posts beside it, so they go in one call. */
const GATHER_MS = 500;

/**
 * Tells the server which posts of the home feed were really on the screen (plans/161-post-results.md, R1): a post
 * counts when at least half of it was there for one second, once per post and page load. `ids` are the posts the
 * feed shows; they are found by their `data-feed-post`. Several posts go in one call, ten at most.
 *
 * One watcher for as long as the feed is on the page: when more posts are loaded they are added to it, and a post
 * that is being looked at keeps the time it has. While the page is not in front (another tab) no second runs: a
 * second that had begun is dropped, and when the page comes back every post on the screen starts a new one.
 *
 * A post that was told successfully is not told again. If the telling fails, the post is told again the next time
 * it comes onto the screen; nothing is retried by itself.
 */
export function SeenPosts({ ids }: { ids: string[] }) {
  const key = ids.join(",");
  // Set while the watcher lives: takes the posts the feed shows now and watches the ones it does not watch yet.
  const watch = useRef<((shown: string) => void) | null>(null);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    // The posts told already (or being told), the cards watched, the second each card on the screen is being
    // held for, and the posts that have counted and wait to be sent.
    const told = new Set<string>();
    const watched = new Set<HTMLElement>();
    const held = new Map<HTMLElement, ReturnType<typeof setTimeout>>();
    const waiting: string[] = [];
    let gather: ReturnType<typeof setTimeout> | undefined;
    const inFront = () => document.visibilityState === "visible";
    const send = () => {
      gather = undefined;
      while (waiting.length > 0) {
        const batch = waiting.splice(0, COUNTING.perSignal);
        postsSeenAction(batch).catch(() => batch.forEach((id) => told.delete(id)));
      }
    };
    const drop = (card: HTMLElement) => {
      clearTimeout(held.get(card));
      held.delete(card);
    };
    const watcher = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const card = entry.target as HTMLElement;
          const id = card.dataset.feedPost ?? "";
          // The browser also calls this when a card only touches the screen's edge: half of it must be there.
          if (!entry.isIntersecting || entry.intersectionRatio < COUNTING.viewPart) {
            drop(card);
            continue;
          }
          if (!inFront() || told.has(id) || held.has(card)) continue;
          held.set(
            card,
            setTimeout(() => {
              held.delete(card);
              if (!inFront() || told.has(id)) return;
              told.add(id);
              waiting.push(id);
              gather ??= setTimeout(send, GATHER_MS);
            }, COUNTING.viewMs),
          );
        }
      },
      { threshold: COUNTING.viewPart },
    );
    const turned = () => {
      if (!inFront()) {
        // Behind another tab: no second runs on.
        [...held.keys()].forEach(drop);
        return;
      }
      // In front again: the browser is asked anew which cards are on the screen (a card watched anew is reported at once).
      for (const card of watched) {
        watcher.unobserve(card);
        watcher.observe(card);
      }
    };
    document.addEventListener("visibilitychange", turned);
    watch.current = (shown) => {
      const now = new Set(shown.split(","));
      for (const card of document.querySelectorAll<HTMLElement>("[data-feed-post]")) {
        if (watched.has(card) || !now.has(card.dataset.feedPost ?? "")) continue;
        watched.add(card);
        watcher.observe(card);
      }
    };
    return () => {
      watch.current = null;
      document.removeEventListener("visibilitychange", turned);
      watcher.disconnect();
      held.forEach((timer) => clearTimeout(timer));
      clearTimeout(gather);
      // What has counted already is still told.
      send();
    };
  }, []);

  // After the watcher's own effect (effects run in the order they are written), and again whenever more posts are shown.
  useEffect(() => {
    if (key !== "") watch.current?.(key);
  }, [key]);
  return null;
}
