/**
 * The feed the phone keeps from last time (plans/119-kept-feed-on-the-phone.md). When the app is opened, the
 * person sees the feed they saw last, at once, while the app asks the server for the new one. Until the new one
 * is in, the kept one is only looked at: it takes no touch.
 *
 * It is the one thing of a person's pages that is written to the phone's storage. It is one small file in the
 * app's own folder for things that may be thrown away (the phone does not put that folder into its backups). It
 * holds the first cards of the feed: the hosts' names, their pages, their prices, the titles of their videos. No
 * photo and no video is in it; those are asked for afresh.
 *
 * It belongs to one person. It is deleted when they sign out, when the server says someone else (or nobody) is
 * signed in, when the server refuses them the home page, and whenever they block someone. It is shown for
 * `KEPT_DAYS` days at most, and in one run of the app only until the first new answer is in.
 *
 * Nothing here may stop the app: if the phone cannot read or write the file, the app opens as it did before.
 */
import { File, Paths } from "expo-file-system";
import { useSyncExternalStore } from "react";
import type { AppHome } from "../../../src/lib/app-door/types";
import { KEEP_AGAIN_MS, keptFrom, toKeep, type KeptFeed } from "./kept-feed-rules";

const NAME = "kept-feed.json";

/** What may be shown now. `undefined`: the file has not been looked at yet in this run of the app. */
let shown: KeptFeed | null | undefined;
/** Whose feed is in the file (null: there is no file). Known once the file has been looked at. */
let owner: string | null = null;
/** The feed part of what was last written, and when: the same feed is not written again every minute. */
let written: { feed: string; at: number } | null = null;
/** Counts up each time the kept feed is forgotten. A home answer that was asked for before that is not kept. */
let forgotten = 0;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Takes the kept feed off the screen, wherever it is shown. */
function hide(): void {
  if (!shown) return;
  shown = null;
  for (const listener of listeners) listener();
}

function remove(): void {
  written = null;
  owner = null;
  try {
    const file = new File(Paths.cache, NAME);
    if (!file.exists) return;
    try {
      file.delete();
    } catch {
      // Not deleted: emptied instead. An empty file is nobody's feed, and is deleted the next time it is looked at.
      file.writeSync("");
    }
  } catch {
    // Neither worked. The copy is then taken away at the next opening, when the server has said who is signed in.
  }
}

/** What was kept, read once in a run of the app, the first time a screen asks. A file that may not be shown (too old, not whole) is deleted then. */
function look(): KeptFeed | null {
  if (shown !== undefined) return shown;
  shown = null;
  try {
    const file = new File(Paths.cache, NAME);
    if (file.exists) {
      shown = keptFrom(file.textSync(), new Date());
      if (shown) owner = shown.personId;
      else file.delete();
    }
  } catch {
    // Not readable: nothing is shown, and the app waits for the server as before.
  }
  return shown;
}

/**
 * The kept feed, while it may be shown. Without a person: whatever is kept (the app's first screen, before the
 * server has said who is signed in). With a person: only their own.
 */
export function useKeptFeed(personId?: string | null): KeptFeed | null {
  const kept = useSyncExternalStore(subscribe, look, look);
  return kept && (personId === undefined || kept.personId === personId) ? kept : null;
}

/**
 * The number to hand to `keepFeed` with a home answer: read when the answer is asked for.
 */
export const keptFeedRound = (): number => forgotten;

/**
 * A new home answer is in for this person. What it holds of the feed is kept for next time, and what was kept
 * before is no longer shown in this run of the app: the new answer is on the screen now.
 *
 * `round`: `keptFeedRound()` as it was when the answer was asked for. If the kept feed was forgotten since (a
 * block, a sign-out), this answer may be from before that and is not kept; the next one is.
 */
export function keepFeed(personId: string, home: Pick<AppHome, "firstName" | "feed">, round: number): void {
  look();
  hide();
  if (round !== forgotten) return;
  const kept = toKeep(personId, home, new Date());
  if (!kept) return remove();
  const feed = JSON.stringify([kept.personId, kept.firstName, kept.feed]);
  if (written && written.feed === feed && Date.now() - written.at < KEEP_AGAIN_MS) return;
  try {
    const file = new File(Paths.cache, NAME);
    if (!file.exists) file.create();
    file.writeSync(JSON.stringify(kept));
    written = { feed, at: Date.now() };
    owner = personId;
  } catch {
    // Not writable: nothing is kept. (What an earlier run kept is taken away, so it cannot grow old unseen.)
    remove();
  }
}

/** Forgets the kept feed: off the screen and off the phone. */
export function forgetKeptFeed(): void {
  forgotten++;
  look();
  hide();
  remove();
}

/**
 * The server has said who is signed in (null: nobody). A feed kept for anyone else is forgotten. The person's
 * own stays.
 */
export function keptFeedIsFor(personId: string | null): void {
  look();
  if (owner !== null && owner !== personId) forgetKeptFeed();
}
