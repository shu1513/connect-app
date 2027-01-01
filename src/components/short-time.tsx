"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useDateLocale } from "@/components/page-language";

const subscribe = () => () => {};

/**
 * A short time for a line of the Messages list (plans/202, rule B2), in the reader's own time zone: "1:30 AM" for
 * today, "Dec 30" for a day of the last months, "Dec 30, 2025" for one longer ago. The server cannot know the reader's zone, so
 * the short version appears once the page runs in the browser (as `LocalTime` does it).
 */
export function ShortTime({ iso }: { iso: string }) {
  const inBrowser = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const locale = useDateLocale();
  let said = iso.slice(0, 10);
  if (inBrowser) {
    const at = new Date(iso);
    const now = new Date();
    if (at.toDateString() === now.toDateString()) said = at.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });
    // The year only for what is long ago: a line of last week says "Dec 27" in January too.
    else said = at.toLocaleDateString(locale, now.getTime() - at.getTime() < 300 * 86_400_000 ? { month: "short", day: "numeric" } : { year: "numeric", month: "short", day: "numeric" });
  }
  return <time dateTime={iso}>{said}</time>;
}

/**
 * Keeps the newest message of an open conversation in view (plans/202, rule C3): when the conversation opens, when
 * the reader has just sent something, and when something arrives while they are at the end already. Someone who
 * has scrolled up to read is left where they are. `atEnd` false: the page of earlier messages, which opens at its
 * beginning. Draws nothing.
 *
 * Whether the reader is at the end is noted each time they scroll, so before a new message takes its room: a long
 * one must not count as "they had scrolled away".
 */
export function KeepAtEnd({ last, mine, atEnd }: { last: number; mine: boolean; atEnd: boolean }) {
  const before = useRef<number | null>(null);
  const wasAtEnd = useRef(true);
  useEffect(() => {
    const box = document.querySelector("[data-thread-scroll]");
    if (!box) return;
    const note = () => {
      wasAtEnd.current = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
    };
    box.addEventListener("scroll", note, { passive: true });
    return () => box.removeEventListener("scroll", note);
  }, []);
  useEffect(() => {
    const box = document.querySelector("[data-thread-scroll]");
    const opened = before.current === null;
    const changed = before.current !== last;
    before.current = last;
    if (!box || !changed) return;
    if (opened ? atEnd : mine || wasAtEnd.current) {
      box.scrollTop = box.scrollHeight;
      wasAtEnd.current = true;
    } else if (opened) wasAtEnd.current = false;
  }, [last, mine, atEnd]);
  return null;
}

/** Brings the chosen line of the list into view when the page opens: someone with many conversations sees which one is open. Draws nothing. */
export function ShowChosenLine() {
  useEffect(() => {
    document.querySelector('[data-inbox-list] [aria-current="page"]')?.scrollIntoView({ block: "nearest" });
  }, []);
  return null;
}
