/**
 * A person's photo part as a page says it in the reader's language
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3f): the areas the part reads, asked once, and the
 * few sentences that are filled the same way wherever they stand.
 *
 * For the server only: the photo part of the website's two pages, the steps of a page, and the phone apps' door
 * (which hands in the asker's language).
 */
import "server-only";
import { APP_NAME } from "@/lib/home/app-name";
import type { Language } from "@/lib/home/languages";
import { say } from "@/lib/home/say";
import { viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";

export type PhotoPartSaid = Awaited<ReturnType<typeof photoPartSaid>>;

/** `language`: the asker's, from the phone apps' door. A page leaves it out and gets the language of the page being made. */
export async function photoPartSaid(language?: Language) {
  const reader = language ?? (await viewerLanguage());
  const photo = words(reader, "photo");
  return {
    language: reader,
    photo,
    /** What a person agrees to before their first photo is checked: an area of its own (plans/171, part 3, rule 3). */
    terms: words(reader, "photo-terms"),
    // Two small words that stand in another area already (a sentence stands once): "Remove" in "My cards", and the
    // phone apps' own "Not now".
    remove: words(reader, "cards").remove,
    notNow: words(reader, "app").notNow,
    /** In place of the part, for someone whose photo was removed and reported. */
    locked: say(photo.locked, { app: APP_NAME }, reader),
    /** "From Instagram @anna.": `network` is the network's own name. */
    from: (network: string, name: string) => say(photo.from, { network, name }, reader),
    /** "Use my Instagram photo". */
    use: (network: string) => say(photo.use, { network }, reader),
    /** What only the phone apps say where a picture cannot be taken in the app. */
    tiktokOnWebsite: say(photo.tiktokOnWebsite, { app: APP_NAME }, reader),
    tiktokOnWebsiteAccount: say(photo.tiktokOnWebsiteAccount, { app: APP_NAME }, reader),
    connectOnWebsite: say(photo.connectOnWebsite, { app: APP_NAME }, reader),
  };
}
