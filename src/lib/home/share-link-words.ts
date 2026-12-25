/**
 * What "Share my link" says to the host who presses it (plans/74-share-your-link.md, plans/87-share-menu.md,
 * plans/165-found-by-google-and-ai.md; the area "share-link", plans/171-the-app-in-your-language/03-a-hosts-way.md,
 * piece 3b): the button, the lines of the website's small menu, and what stands beside the button after a press.
 * The phone apps say the button's own words and hand her link to the phone's share sheet; the menu is the
 * website's.
 *
 * Not here: the menu's first line, "Copy link" (the sign-in page's word, ./sign-in-words.ts, `copyLink`); the names
 * of the six services, which no language changes; and the sentence that is copied WITH her link, which she posts
 * for her followers: it is an area of its own, "share" (`SHARE_WORDS`, src/lib/share-link.ts), which only the
 * website reads.
 *
 * Sentences only. The steps name other companies' own menus ("Edit profile", "Links", "Customization"): a
 * translation uses the word that company's own app shows in that language.
 *
 * In this folder, importing nothing, because the phone app reads it too.
 */
export const SHARE_LINK_WORDS = {
  button: "Share my link",
  copied: "Link copied. Paste it in your bio.",
  /** Her link, or the sentence with it, follows: written out to copy by hand. */
  notCopied: "Could not copy. Your link:",
  /** The menu's second line (plans/165, rule 21): it copies her link with the sentence, and that sentence stands under it as the line's small text. */
  copySentence: "Copy link with a sentence",
  copiedSentence: "Copied. Paste it under a video or in a post.",
  /** On a phone or tablet: the phone's own share menu. */
  more: "More…",
  moreNote: "Messages and other apps",
  /** The small line under a service that takes no link from another website. `{place}`: that service's own name for what the press opens ("YouTube Studio", "Instagram"). */
  copiesThenOpens: "Copies my link, then opens {place}",
  /** The small line under X and under Facebook, which open their own "write a post" with her link in it. */
  writePost: "Write a post with my link",
  /** What stands beside the button after a press on such a service, and stays: where to paste the link there. */
  pasted: {
    // YouTube's own steps (its help page "Manage your YouTube channel's profile", read 22 December 2026): in YouTube
    // Studio, Customization, Profile, under Links "Add link", then Publish.
    youtube: "Link copied. In YouTube Studio, open Customization, then Profile, add a link, paste it and press Publish.",
    // Instagram's website shows the links of a bio but changes them only in its phone app.
    instagram: "Link copied. In the Instagram app, open Edit profile, then Links, and paste it.",
    // TikTok gives the "Website" line only to some accounts; everybody can paste into the bio's text.
    tiktok: "Link copied. In TikTok, open Edit profile and paste it under Website, or in your bio.",
    linktree: "Link copied. In Linktree, press Add and paste it.",
  },
} as const;
