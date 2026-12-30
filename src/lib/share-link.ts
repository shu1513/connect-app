/**
 * "Share my link" on the website: the six services its menu names, what the button and the menu say in the
 * reader's language, and the plain rule behind "More…", with nothing of the browser in it.
 *
 * A press opens Connect's own small menu (plans/87-share-menu.md): "Copy link", then "Share on Instagram", TikTok,
 * X, Linktree, YouTube and Facebook, and on a phone "More…", which hands the link to the phone's own share menu the
 * way the button itself did before (plans/74-share-your-link.md). Where copying is refused, the button writes out
 * her link, to copy by hand.
 *
 * YouTube is there so that her own channel says where she can be booked (plans/165-found-by-google-and-ai.md, rule
 * 20). The menu had a line "Copy link with a sentence" from the same plan until 29 December 2026: the founder found
 * it confusing and had it taken out.
 *
 * The sentences themselves are in src/lib/home/share-link-words.ts (the area "share-link", plans/171, piece 3b),
 * because the phone apps say the button's words too.
 */
import { say } from "@/lib/home/say";
import { SHARE_LINK_WORDS } from "@/lib/home/share-link-words";

export { SHARE_LINK_WORDS };

/** The services that take no link from another website: each has its own sentence about where to paste (`SHARE_LINK_WORDS.pasted`). */
type Pasting = keyof (typeof SHARE_LINK_WORDS)["pasted"];

/**
 * The six services of the menu, in the order shown: the founder's (29 December 2026: "instagram should come first
 * then tiktok then x then linktree then youtube then facebook"). `name` is the service's own name, the same in
 * every language; the menu's line reads "Share on {name}" (`SHARE_LINK_WORDS.shareOn`).
 *
 * Only X and Facebook take a link from another website: their address opens "write a post" with the link in it
 * (`copies` is null). None of the other four lets a website put a link into a profile. So their lines copy the link
 * and open the service, where the host pastes it herself: `copies` names the sentence that then stands beside the
 * button, and what the press opens, by that service's own name for it.
 */
export const SHARE_PLACES: readonly { key: string; name: string; opens: (link: string) => string; copies: { pasted: Pasting; opened: string } | null }[] = [
  { key: "instagram", name: "Instagram", opens: () => "https://www.instagram.com/accounts/edit/", copies: { pasted: "instagram", opened: "Instagram" } },
  { key: "tiktok", name: "TikTok", opens: () => "https://www.tiktok.com/profile", copies: { pasted: "tiktok", opened: "TikTok" } },
  { key: "x", name: "X", opens: (link) => `https://x.com/intent/post?url=${encodeURIComponent(link)}`, copies: null },
  { key: "linktree", name: "Linktree", opens: () => "https://linktr.ee/admin", copies: { pasted: "linktree", opened: "Linktree" } },
  // Studio opens at her own channel.
  { key: "youtube", name: "YouTube", opens: () => "https://studio.youtube.com/", copies: { pasted: "youtube", opened: "YouTube Studio" } },
  { key: "facebook", name: "Facebook", opens: (link) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`, copies: null },
];

/**
 * Everything the button and its menu say, as the server hands it to the button in the reader's language (the
 * button runs in the browser, which holds no translations). `places`, by a service's key: its line ("Share on
 * Instagram"), the small line under it, and the sentence that stands beside the button after a press, none for a
 * service that takes the link itself.
 */
export type ShareSaid = {
  button: string;
  copy: string;
  copied: string;
  notCopied: string;
  more: string;
  moreNote: string;
  places: Readonly<Record<string, { name: string; note: string; pasted: string | null }>>;
};

/**
 * `copyLink`: the menu's first line, "Copy link", which is the sign-in page's word (the area "sign-in").
 * `language`: the reader's, for the blanks of "Share on {place}" and "Copies my link, then opens {place}".
 */
export function shareSaid(words: typeof SHARE_LINK_WORDS, copyLink: string, language: string): ShareSaid {
  return {
    button: words.button,
    copy: copyLink,
    copied: words.copied,
    notCopied: words.notCopied,
    more: words.more,
    moreNote: words.moreNote,
    places: Object.fromEntries(
      SHARE_PLACES.map((place) => {
        const name = say(words.shareOn, { place: place.name }, language);
        return [place.key, place.copies ? { name, note: say(words.copiesThenOpens, { place: place.copies.opened }, language), pasted: words.pasted[place.copies.pasted] } : { name, note: words.writePost, pasted: null }];
      }),
    ),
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
