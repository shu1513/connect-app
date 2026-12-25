import type { Language } from "@/lib/home/languages";
import { viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";

/**
 * A picture of a diary. It is fetched from its own address (/pictures/<id>), which decides afresh
 * each time who may see it, and it is the plain file: nothing in between makes or keeps another copy.
 *
 * What it says to someone who cannot see it is said in the reader's language (plans/171, part 4, piece 4k; the
 * area "diary-news", which only the website reads). It asks for the language itself, so that no page that shows
 * a picture has to hand it one: it is drawn on the server only.
 *
 * `language`: for a page that is said in one language whoever reads it. The founder's pages are English for good,
 * so they hand in English, and the picture says English there too.
 */
export async function DiaryPicture({ id, width, height, small = false, language }: { id: string; width: number; height: number; small?: boolean; language?: Language }) {
  const alt = words(language ?? (await viewerLanguage()), "diary-news").picture;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- the framework's picture component would make and keep copies of its own
    <img src={`/pictures/${id}`} width={width} height={height} alt={alt} loading="lazy" className={small ? "h-auto max-h-40 w-auto max-w-40 rounded" : "h-auto max-w-full rounded"} />
  );
}
