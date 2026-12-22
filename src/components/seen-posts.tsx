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
 * A post that was told successfully is not told again. If the telling fails, the post may be told again the next
 * time it comes into view; nothing is retried by itself. A page that is not in front (another tab) counts nothing.
 */
export function SeenPosts({ ids }: { ids: string[] }) {
  // The posts being told right now, or told already.
  const told = useRef(new Set<string>());
  const key = ids.join(",");
  useEffect(() => {
    if (key === "" || typeof IntersectionObserver === "undefined") return;
    const shown = new Set(key.split(","));
    const cards = [...document.querySelectorAll<HTMLElement>("[data-feed-post]")].filter((card) => shown.has(card.dataset.feedPost ?? "") && !told.current.has(card.dataset.feedPost ?? ""));
    if (cards.length === 0) return;
    // The second each post in view is being held for, and the posts that have counted and wait to be sent.
    const held = new Map<Element, ReturnType<typeof setTimeout>>();
    const waiting: string[] = [];
    let gather: ReturnType<typeof setTimeout> | undefined;
    const send = () => {
      gather = undefined;
      while (waiting.length > 0) {
        const batch = waiting.splice(0, COUNTING.perSignal);
        postsSeenAction(batch).catch(() => batch.forEach((id) => told.current.delete(id)));
      }
    };
    const watcher = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const card = entry.target as HTMLElement;
          const id = card.dataset.feedPost ?? "";
          // The browser also calls this when a card only touches the screen's edge: half of it must be there.
          if (!entry.isIntersecting || entry.intersectionRatio < COUNTING.viewPart) {
            clearTimeout(held.get(card));
            held.delete(card);
            continue;
          }
          if (told.current.has(id) || held.has(card)) continue;
          held.set(
            card,
            setTimeout(() => {
              held.delete(card);
              if (document.visibilityState !== "visible" || told.current.has(id)) return;
              told.current.add(id);
              watcher.unobserve(card);
              waiting.push(id);
              gather ??= setTimeout(send, GATHER_MS);
            }, COUNTING.viewMs),
          );
        }
      },
      { threshold: COUNTING.viewPart },
    );
    for (const card of cards) watcher.observe(card);
    return () => {
      watcher.disconnect();
      held.forEach((timer) => clearTimeout(timer));
      clearTimeout(gather);
      // What has counted already is still told.
      send();
    };
  }, [key]);
  return null;
}
