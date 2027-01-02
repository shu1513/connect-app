/**
 * A customer's newest videos, shown to the host he books (plans/166-a-customers-videos-for-his-host.md): the words
 * and the shape of the row, in the folder the phone apps read too, so the website and the apps can never say it
 * differently. Nothing here decides who is shown the row: that is asked on the server every time.
 *
 * Its sentence is said in the reader's language (plans/171, part 3, piece 3t): they are in the area "people"
 * (./people-words.ts). The object below is its English, for the check scripts. (The person's own slide is
 * "Show my YouTube videos" since plans/205-one-videos-slide.md: the area "videos", src/lib/posts/video-words.ts.)
 */
import { ENGLISH } from "./languages";
import { PEOPLE_WORDS, videosTitleSaid } from "./people-words";

/** One video of the row: its number at the network, its title, and when it was published. Nothing else is handed out. */
export type RowVideo = { key: string; title: string; at: string };

export const CUSTOMER_VIDEOS_WORDS = {
  /** The row's title for the host: "Sam's newest videos". */
  title: (name: string): string => videosTitleSaid(PEOPLE_WORDS, name, ENGLISH),
} as const;

/** A video's own page at YouTube, built from its number and from nothing else. Null for anything that is not such a number. */
export function videoAddress(key: string): string | null {
  return /^[A-Za-z0-9_-]{11}$/.test(key) ? `https://www.youtube.com/watch?v=${key}` : null;
}
