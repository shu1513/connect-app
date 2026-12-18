"use client";

import { useSyncExternalStore } from "react";
import { friendlyTime } from "@/lib/posts/words";

// The time now, for words like "5 minutes ago". The browser's clock is looked at when a post is first drawn and
// again every minute, so a page left open does not go on saying "Just now".
let now = 0;
const subscribe = (changed: () => void) => {
  now = Date.now();
  const timer = setInterval(() => {
    now = Date.now();
    changed();
  }, 60_000);
  return () => clearInterval(timer);
};
const read = () => (now ||= Date.now());

/**
 * When a text post was written, in friendly words under her name (plans/144-text-posts-by-hosts.md, "The friendlier
 * look"): "Just now", "5 minutes ago", "2 hours ago", "Yesterday", then the day as the site writes days. The full
 * date and time is the hover title. The server cannot know the reader's clock or zone: before the page's script
 * runs, and without script, the day stands there the way every time on the website does then.
 */
export function PostTime({ iso }: { iso: string }) {
  const at = useSyncExternalStore(subscribe, read, () => 0);
  if (!at) return <time dateTime={iso}>{iso.slice(0, 10)}</time>;
  const then = new Date(iso);
  return (
    <time dateTime={iso} title={then.toLocaleString(undefined, { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" })}>
      {friendlyTime(then, new Date(at)) ?? then.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}
    </time>
  );
}
