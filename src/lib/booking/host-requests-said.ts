/**
 * Everything "Requests for calls" and an invitation say, in one reader's language
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3o): the areas of this piece, and the words that
 * stand in another area because they were written there first.
 *
 * A page asks with the language of the person looking (`viewerLanguage`), a door address with `asked.language`.
 * The functions that pick and fill a sentence take what this hands out (src/lib/home/host-requests-words.ts,
 * src/lib/home/invite-words.ts, ./host-request-terms.ts).
 *
 * The apps' door reads this too, so nothing here comes from an area the apps must never be sent (the statement's
 * "← Hosting" is read by the website's page itself).
 *
 * For the server only: it reads the translation files.
 */
import type { HostRequestsWords } from "@/lib/home/host-requests-words";
import type { InviteWords } from "@/lib/home/invite-words";
import type { Language } from "@/lib/home/languages";
import { words } from "@/words/areas";
import type { HostRequestTerms } from "./host-request-terms";

export type HostRequestsSaid = {
  language: Language;
  /** The list itself, what she reads about the person, her own words with an answer (the area "host-requests"). */
  own: HostRequestsWords;
  /** The question before she accepts (the area "host-request-terms"). */
  terms: HostRequestTerms;
  /** "Earlier requests" and the invitation (the area "invite"). */
  invite: InviteWords;
  // Each of these from the area that first wrote it.
  accept: string;
  decline: string;
  cancel: string;
  notNow: string;
  /** "Propose another time". */
  propose: string;
  /** "Choose a time". */
  chooseTime: string;
  save: string;
  saved: string;
  close: string;
  /** "30 minutes", alone. */
  minutes: string;
  /** A step that failed for a reason nobody can name, with nothing changed. */
  wentWrong: string;
  /** The same in fewer words, before another sentence that says what became of what she typed. */
  wentWrongShort: string;
};

export function hostRequestsSaid(language: Language): HostRequestsSaid {
  const moreTime = words(language, "more-time");
  const notify = words(language, "notify");
  const move = words(language, "move-call");
  return {
    language,
    own: words(language, "host-requests"),
    terms: words(language, "host-request-terms"),
    invite: words(language, "invite"),
    accept: moreTime.accept,
    decline: moreTime.decline,
    cancel: notify.cancel,
    notNow: words(language, "app").notNow,
    propose: move.button,
    chooseTime: move.theirsChoose,
    save: words(language, "account").save,
    saved: notify.nowSaved,
    close: words(language, "home-calendar").close,
    minutes: words(language, "home").minutes,
    wentWrong: words(language, "request-refusals").wentWrong,
    wentWrongShort: words(language, "sign-in").wentWrong,
  };
}
