/**
 * The words of a report, a block and the face check in one reader's language, read from the areas
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4g). The pages of the website and the door for
 * the phone apps ask here, once for a request; the functions that pick and fill the sentences
 * (./report-words.ts, ./block-words.ts, ./face-words.ts, ./stand-in-words.ts) are handed what this returns.
 *
 * Only the server reads this file: it reads the list of areas.
 */
import type { Language } from "@/lib/home/languages";
import type { Refusal } from "@/lib/home/refusal";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";
import type { BlockWebSaid } from "./block-web";
import type { BlockSaid } from "./block-words";
import { FACE_CHECK_TERMS } from "./face-sentences";
import type { FaceSaid } from "./face-words";
import type { ReportSaid } from "./report-words";

/** A report's words: the areas "report" and "report-terms", and the four sentences other areas hold. */
export function reportSaidIn(language: Language): ReportSaid {
  return {
    own: words(language, "report"),
    terms: words(language, "report-terms"),
    shared: { report: words(language, "videos").report, reportPage: words(language, "host-page").report, wrong: words(language, "sign-in").wentWrong, other: words(language, "refund").reasonOther },
    language,
  };
}

/** A block's words: the areas "block" and "block-terms", and the four sentences other areas hold. These are the phone apps' words too: nothing in them names a contribution. */
export function blockSaidIn(language: Language): BlockSaid {
  return {
    own: words(language, "block"),
    terms: words(language, "block-terms"),
    shared: { label: words(language, "host-page").block, notNow: words(language, "app").notNow, no: words(language, "ended").no, wrong: words(language, "sign-in").wentWrong },
    language,
  };
}

/** The website's own two questions before a block, which name a monthly contribution. Never asked for by a file of the phone apps' door. */
export function blockWebSaidIn(language: Language): BlockWebSaid {
  return { web: words(language, "block-web-terms"), language };
}

/**
 * What a face check step refused with, for one reader. One refusal is a sentence a host agrees under (the area
 * "face-check-terms": "You do not have to agree. If you do not, you cannot enter this call…"), which the look-up
 * for refusals does not read: it is said from its own area here.
 */
export function faceRefusalSaid(error: Refusal, language: Language): string {
  return error.message === FACE_CHECK_TERMS.noElsewhere ? words(language, "face-check-terms").noElsewhere : refusalSaid(error, language);
}

/** The face check's words: its three areas, and the sentences other areas hold. */
export function faceSaidIn(language: Language): FaceSaid {
  const notice = words(language, "id-check");
  return {
    own: words(language, "face-check"),
    terms: words(language, "face-check-terms"),
    refusals: words(language, "face-check-refusals"),
    shared: { noticeDraft: notice.noticeDraft, noticeOpen: notice.noticeOpen, unreachable: words(language, "app").unreachable, button: words(language, "safety-app").faceCheck, backToHosting: words(language, "host-profile").backToHosting },
    language,
  };
}
