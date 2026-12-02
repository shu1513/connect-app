/**
 * "Share your link" on the website (plans/74-share-your-link.md): the plain rule behind the button, with nothing of
 * the browser in it, and the button's words.
 *
 * Where the browser offers a share menu, the host's link goes to it. Where it offers none, or sharing fails, the
 * link is copied. Where copying is refused too, the button writes the link out to copy by hand.
 */

export const SHARE_LINK_WORDS = {
  button: "Share your link",
  copied: "Link copied. Paste it in your bio.",
  notCopied: "Could not copy. Your link:",
  /** Always under the button: the share menu shows Instagram's icon, which sends the link as a message (choice F). */
  tip: "For your Instagram, TikTok or Linktree bio, copy your link and paste it there.",
} as const;

/** For how long "Link copied. Paste it in your bio." stays (choice D). */
export const SHARE_LINK_COPIED_MS = 4000;

/** What a press came to: the share menu took the link, the menu ended without sharing, the link was copied, or it could not be copied. */
export type ShareOutcome = "shared" | "closed" | "copied" | "refused";

/** The two words a share menu can end with that are left alone: see `shareOrCopy`. */
const QUIET = ["AbortError", "InvalidStateError"];

/**
 * One press of the button. `share` is the browser's share menu, left out where the browser offers none.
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
