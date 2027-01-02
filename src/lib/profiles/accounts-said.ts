/**
 * A person's social media accounts, a host's intro video and the slide of her videos, as a page says them in the
 * reader's language (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3e): the areas these parts read,
 * asked once, and the few sentences that are filled the same way wherever they stand.
 *
 * For the server only: a page, a step of a page, and the phone apps' door (which hands in the asker's language).
 */
import "server-only";
import { APP_NAME } from "@/lib/home/app-name";
import type { Language } from "@/lib/home/languages";
import { say } from "@/lib/home/say";
import { introOutcomeSaid, needsSignInAppSaid, type SaveOutcome } from "@/lib/intro/words";
import { viewerLanguage } from "@/lib/language";
import { slideSaid } from "@/lib/posts/words";
import { words } from "@/words/areas";

export type AccountsSaid = Awaited<ReturnType<typeof accountsSaid>>;

/** `language`: the asker's, from the phone apps' door. A page leaves it out and gets the language of the page being made. */
export async function accountsSaid(language?: Language) {
  const reader = language ?? (await viewerLanguage());
  const accounts = words(reader, "accounts");
  const terms = words(reader, "accounts-terms");
  const intro = words(reader, "intro");
  const videos = words(reader, "videos");
  return {
    language: reader,
    accounts,
    terms,
    intro,
    videos,
    // Three small words that stand in another area already (a sentence stands once): "Unlink" beside a connected
    // calendar and "Save" on the Account page, "Remove" in "My cards".
    unlink: words(reader, "account").calendarUnlink,
    save: words(reader, "account").save,
    remove: words(reader, "cards").remove,
    /** "Connect my Instagram": `network` is the network's own name. */
    connect: (network: string) => say(accounts.connect, { network }, reader),
    /** "Unlink Instagram?", which the phone apps ask before they take an account away. */
    unlinkAsk: (network: string) => say(accounts.unlinkAsk, { network }, reader),
    /** "Unlink Instagram @anna", for a screen reader: `account` is the account as the row beside the word names it. */
    unlinkSays: (account: string) => say(accounts.unlinkSays, { account }, reader),
    /** "Instagram unlinked.", after it. */
    unlinked: (network: string) => say(accounts.unlinked, { network }, reader),
    /** What the website's question says under "Unlink Instagram?": what goes, and a second line only where her photo or her posts go with it. */
    unlinkLines: (network: string, takes: { photo: boolean; posts: boolean }): string[] => [
      say(accounts.unlinkGoes, { network }, reader),
      ...(takes.photo && takes.posts ? [say(accounts.unlinkTakesBoth, { network }, reader)] : takes.photo ? [say(accounts.unlinkTakesPhoto, { network }, reader)] : takes.posts ? [say(accounts.unlinkTakesPosts, { network }, reader)] : []),
    ],
    /** The other answer: the apps' standing "Not now" (the area "app": a sentence stands once). */
    notNow: words(reader, "app").notNow,
    /** The long text under "Connect my YouTube", which names the app. */
    youtubeTerms: say(terms.youtube, { app: APP_NAME }, reader),
    /** The slide "Show my YouTube videos" beside a connected account, and the lines that can stand under it. */
    slide: (network: string) => say(videos.slide, { network }, reader),
    slideOnBooked: (network: string) => say(videos.slideOnBooked, { network }, reader),
    slideOn: (network: string) => say(videos.slideOn, { network, app: APP_NAME }, reader),
    failing: (network: string) => say(videos.failing, { network }, reader),
    /** After the slide was moved: what became of it. */
    slideMoved: (outcome: string, network: string, nameKey: string, canSignIn: boolean) => slideSaid(outcome, network, nameKey, canSignIn, videos, accounts, reader),
    /** After a press on "Save" in "My intro video". */
    introOutcome: (outcome: SaveOutcome, name: string) => introOutcomeSaid(outcome, name, intro, accounts, reader),
    /** The same sentences of the intro video with the app's name in them, for the phone apps. */
    introNeedsSignInApp: needsSignInAppSaid(intro, accounts, reader),
    introConnectFirstApp: say(intro.connectFirstApp, { app: APP_NAME }, reader),
    /** After "Hide" or "Show again" on one of her videos. */
    videoHidden: (hidden: boolean, now: string | null) => say(hidden ? videos.hiddenDone : now === "held" ? videos.heldDone : videos.shownDone, { app: APP_NAME }, reader),
  };
}
