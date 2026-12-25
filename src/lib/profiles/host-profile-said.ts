/**
 * What "My host profile", the cancelling rule and "Who can ask me for a call" say, in a reader's language
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3d): the two areas, and their filled sentences
 * (./host-profile-lines.ts).
 *
 * For the server only: it reads the translation files, and for a page the reader's language.
 */
import type { Language } from "@/lib/home/languages";
import { viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";
import { hostProfileLines, type HostProfileSaid } from "./host-profile-lines";

/** For the door of the phone apps, which knows the asker's language, and for a step that already asked for the reader's. */
export function hostProfileSaidIn(language: Language): HostProfileSaid & { smallSave: string } {
  // The small "Save" under "Who can ask me for a call" is the Following page's word: a sentence stands once.
  return { ...hostProfileLines(words(language, "host-profile"), words(language, "host-profile-terms"), language), smallSave: words(language, "following").save };
}

/** For a page or a form's step of the website: in the language of whoever reads it. */
export async function hostProfileSaid(): Promise<HostProfileSaid & { smallSave: string }> {
  return hostProfileSaidIn(await viewerLanguage());
}
