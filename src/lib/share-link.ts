/**
 * "Share my link" on the website: the six services its menu names, what the button and the menu say in the
 * reader's language, the sentence that is copied with her link, and the plain rule behind "More…", with nothing of
 * the browser in it.
 *
 * A press opens Connect's own small menu (plans/87-share-menu.md): "Copy link", "Copy link with a sentence",
 * YouTube, Instagram, TikTok, X, Facebook and Linktree, and on a phone "More…", which hands the link to the phone's
 * own share menu the way the button itself did before (plans/74-share-your-link.md). Where copying is refused, the
 * button writes out what it could not copy, to copy by hand.
 *
 * The sentence and YouTube are there so that her own channel says where she can be booked
 * (plans/165-found-by-google-and-ai.md, rules 20 to 22): a link from her channel, with words beside it, is what a
 * search engine and an AI reader learn most from.
 *
 * The sentences themselves are in src/lib/home/share-link-words.ts (the area "share-link", plans/171, piece 3b),
 * because the phone apps say the button's words too. The one sentence that is copied WITH her link is here, an
 * area of its own ("share", plans/171, part 5, piece 5o): only the website's menu has that line, so the apps do
 * not carry it.
 */
import { say } from "@/lib/home/say";
import { withoutSigns } from "@/lib/home/translated";
import { SHARE_LINK_WORDS } from "@/lib/home/share-link-words";

export { SHARE_LINK_WORDS };

/**
 * The area "share": the sentence that is copied with a host's link. A sentence only.
 *
 * It is not said to her: it is what she posts for other people. It is written in HER language all the same
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, rule 12): she is the one who sends it, under her
 * own video or in her own post, to people who read what she writes.
 */
export const SHARE_WORDS = {
  /** `{link}`: her link, whole, as it is copied. */
  sentence: "Book a one-on-one video call with me: {link}",
} as const;

/**
 * What "Copy link with a sentence" copies (plans/165-found-by-google-and-ai.md, rule 21): her link with the words
 * that say what it is for, to paste under a video or into a post. A bare link tells a reader nothing.
 *
 * `said`: the sentence as the server handed it to the button, in the host's language, with the language it is
 * filled for (`ShareSaid`). The menu shows it under the line exactly as it is copied.
 */
export const shareSentence = (link: string, said: Pick<ShareSaid, "sentence" | "language">) => withoutSigns(say(said.sentence, { link }, said.language));

/** The services that take no link from another website: each has its own sentence about where to paste (`SHARE_LINK_WORDS.pasted`). */
type Pasting = keyof (typeof SHARE_LINK_WORDS)["pasted"];

/**
 * The six services of the menu, in the order shown (plans/87-share-menu.md, choices C and D; the order of the last
 * five is the founder's, decision 5; YouTube stands before them since plans/165, rule 20). `name` is the service's
 * own name, the same in every language.
 *
 * Only X and Facebook take a link from another website: their address opens "write a post" with the link in it
 * (`copies` is null). None of the other four lets a website put a link into a profile. So their lines copy the link
 * and open the service, where the host pastes it herself: `copies` names the sentence that then stands beside the
 * button, and what the press opens, by that service's own name for it.
 */
export const SHARE_PLACES: readonly { key: string; name: string; opens: (link: string) => string; copies: { pasted: Pasting; opened: string } | null }[] = [
  // Studio opens at her own channel.
  { key: "youtube", name: "YouTube", opens: () => "https://studio.youtube.com/", copies: { pasted: "youtube", opened: "YouTube Studio" } },
  { key: "instagram", name: "Instagram", opens: () => "https://www.instagram.com/accounts/edit/", copies: { pasted: "instagram", opened: "Instagram" } },
  { key: "tiktok", name: "TikTok", opens: () => "https://www.tiktok.com/profile", copies: { pasted: "tiktok", opened: "TikTok" } },
  { key: "x", name: "X (Twitter)", opens: (link) => `https://x.com/intent/post?url=${encodeURIComponent(link)}`, copies: null },
  { key: "facebook", name: "Facebook", opens: (link) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`, copies: null },
  { key: "linktree", name: "Linktree", opens: () => "https://linktr.ee/admin", copies: { pasted: "linktree", opened: "Linktree" } },
];

/**
 * Everything the button and its menu say, as the server hands it to the button in the reader's language (the
 * button runs in the browser, which holds no translations). `places`, by a service's key: the small line under its
 * name, and the sentence that stands beside the button after a press, none for a service that takes the link
 * itself.
 */
export type ShareSaid = {
  button: string;
  copy: string;
  copySentence: string;
  copied: string;
  copiedSentence: string;
  notCopied: string;
  more: string;
  moreNote: string;
  places: Readonly<Record<string, { note: string; pasted: string | null }>>;
  /** The sentence that is copied with her link (the area "share"), its blank `{link}` still open: the button knows the link. */
  sentence: string;
  /** The language all of this is said in: what the button fills that sentence for (`shareSentence`). */
  language: string;
};

/**
 * `copyLink`: the menu's first line, "Copy link", which is the sign-in page's word (the area "sign-in").
 * `sentence`: the sentence that is copied with her link, in her language (`SHARE_WORDS.sentence`, the area "share").
 */
export function shareSaid(words: typeof SHARE_LINK_WORDS, copyLink: string, language: string, sentence: string): ShareSaid {
  return {
    button: words.button,
    copy: copyLink,
    copySentence: words.copySentence,
    copied: words.copied,
    copiedSentence: words.copiedSentence,
    notCopied: words.notCopied,
    more: words.more,
    moreNote: words.moreNote,
    places: Object.fromEntries(
      SHARE_PLACES.map((place) => [place.key, place.copies ? { note: say(words.copiesThenOpens, { place: place.copies.opened }, language), pasted: words.pasted[place.copies.pasted] } : { note: words.writePost, pasted: null }]),
    ),
    sentence,
    language,
  };
}

/** For how long "Link copied. Paste it in your bio." stays (choice D). */
export const SHARE_LINK_COPIED_MS = 4000;

/** What a press came to: the share menu took the link, the menu ended without sharing, the link was copied, or it could not be copied. */
export type ShareOutcome = "shared" | "closed" | "copied" | "refused";

/** The two words a share menu can end with that are left alone: see `shareOrCopy`. */
const QUIET = ["AbortError", "InvalidStateError"];

/**
 * One press of "More…" (until plans/87, of the button itself). `share` is the browser's share menu, left out where
 * the browser offers none.
 *
 * A share that ends with "AbortError" is left alone: nothing is copied and nothing is said. Browsers give that one
 * name both when the host closes the menu and when the device has nowhere to share to, and the page cannot tell the
 * two apart (choice C). "InvalidStateError" is left alone too: it is the browser's word for a press while a share
 * menu is already open. Every other failure of sharing leads to copying.
 */
export async function shareOrCopy(link: string, tools: { share?: (link: string) => Promise<unknown>; copy: (link: string) => Promise<unknown> }): Promise<ShareOutcome> {
  if (tools.share) {
    try {
      await tools.share(link);
      return "shared";
    } catch (error) {
      if (QUIET.includes(String((error as { name?: unknown } | null)?.name))) return "closed";
    }
  }
  try {
    await tools.copy(link);
    return "copied";
  } catch {
    return "refused";
  }
}
