/**
 * What "Share my link" says, in the language of the page being made (plans/171-the-app-in-your-language/03-a-hosts-way.md,
 * piece 3b). The button runs in the browser, which holds no translations: the page that draws it asks here and
 * hands the answer on, `<ShareLink address={…} said={await shareLinkSaid()} />`.
 *
 * The sentence that is copied with her link is in her language too (the area "share"; part 5, piece 5o). The
 * button stands only on a host's own pages, so the reader of the page is the host who sends the sentence: her
 * language is the page's.
 *
 * For the server only: it reads the reader's language and the translation files.
 */
import { viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";
import { shareSaid, type ShareSaid } from "./share-link";

export async function shareLinkSaid(): Promise<ShareSaid> {
  const language = await viewerLanguage();
  // The menu's first line, "Copy link", is the sign-in page's word.
  return shareSaid(words(language, "share-link"), words(language, "sign-in").copyLink, language, words(language, "share").sentence);
}
