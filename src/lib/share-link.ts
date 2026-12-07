/**
 * "Share your link" on the website: the words of the button and of its menu, the five services the menu names, and
 * the plain rule behind "More…", with nothing of the browser in it.
 *
 * A press opens Connect's own small menu (plans/87-share-menu.md): "Copy link", Instagram, TikTok, X, Facebook and
 * Linktree, and on a phone "More…", which hands the link to the phone's own share menu the way the button itself
 * did before (plans/74-share-your-link.md). Where copying is refused, the button writes the link out to copy by hand.
 */

export const SHARE_LINK_WORDS = {
  button: "Share your link",
  copied: "Link copied. Paste it in your bio.",
  notCopied: "Could not copy. Your link:",
  /** Always under the button (plans/74, choice F; kept by plans/87, choice F). */
  tip: "For your Instagram, TikTok or Linktree bio, copy your link and paste it there.",
  /** The menu's lines that are not a service (plans/87-share-menu.md). */
  copy: "Copy link",
  more: "More…",
  moreNote: "Messages and other apps",
} as const;

/**
 * The five services of the menu, in the order shown (plans/87-share-menu.md, choices C and D; the order is the
 * founder's, decision 5).
 *
 * Only X and Facebook take a link from another website: their address opens "write a post" with the link in it.
 * None of the other three lets a website put a link into a bio. So their lines copy the link (`said` is the
 * sentence that then stands beside the button) and open the service, where the host pastes it herself.
 */
export const SHARE_PLACES: readonly { key: string; name: string; note: string; opens: (link: string) => string; said: string | null }[] = [
  // Instagram's website shows the links of a bio but changes them only in its phone app.
  { key: "instagram", name: "Instagram", note: "Copies your link, then opens Instagram", opens: () => "https://www.instagram.com/accounts/edit/", said: "Link copied. In the Instagram app, open Edit profile, then Links, and paste it." },
  // TikTok gives the "Website" line only to some accounts; everybody can paste into the bio's text.
  { key: "tiktok", name: "TikTok", note: "Copies your link, then opens TikTok", opens: () => "https://www.tiktok.com/profile", said: "Link copied. In TikTok, open Edit profile and paste it under Website, or in your bio." },
  { key: "x", name: "X (Twitter)", note: "Write a post with your link", opens: (link) => `https://x.com/intent/post?url=${encodeURIComponent(link)}`, said: null },
  { key: "facebook", name: "Facebook", note: "Write a post with your link", opens: (link) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`, said: null },
  { key: "linktree", name: "Linktree", note: "Copies your link, then opens Linktree", opens: () => "https://linktr.ee/admin", said: "Link copied. In Linktree, press Add and paste it." },
];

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
