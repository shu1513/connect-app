/**
 * The few fixed numbers of the face check before a call (plans/62-stand-in-hosts.md, part 4), and the functions
 * that pick and fill its sentences. No database, nothing of the server: the website's pages, the phone app's
 * answer and the check script read the same ones. The support address, which only the server knows, is handed in
 * where a sentence names it.
 *
 * The sentences a host reads are written in three words objects (plans/171-the-app-in-your-language/04-everything-else.md,
 * piece 4g): `FACE_CHECK_WORDS`, `FACE_CHECK_TERMS` and `FACE_CHECK_REFUSALS` (./face-sentences.ts; the areas
 * "face-check", "face-check-terms" and "face-check-refusals"). A function here is handed them in the reader's
 * language (`FaceSaid`; `faceSaidIn` in ./said.ts reads them for a language). `FACE_WORDS` is English in the form
 * the code had before: for logs, the check script, and the emails to staff, which are written here and stay
 * English for good. The one email to the HOST is written in her language (`faceHostEmail`, below; the area
 * "safety-email-terms", ./email-words.ts; plans/171, part 5, piece 5j).
 */

import { APP_NAME } from "@/lib/home/app-name";
import { APP_WORDS } from "@/lib/home/app-words";
import { ID_CHECK_WORDS } from "@/lib/home/id-check-words";
import { HOST_PROFILE_WORDS } from "@/lib/home/host-profile-words";
import { SAFETY_APP_WORDS } from "@/lib/home/safety-app-words";
import { say } from "@/lib/home/say";
import { ENGLISH_SAFETY_EMAIL, type SafetyEmailWords } from "./email-words";
import { FACE_CHECK_REFUSALS, FACE_CHECK_TERMS, FACE_CHECK_WORDS, type FaceCheckRefusals, type FaceCheckTerms, type FaceCheckWords } from "./face-sentences";

/** How many times a host may fail for one call before she cannot enter it (decision 31: "a few"; 3 is the builder's). */
export const FACE_TRIES = 3;

/**
 * Where a host who does not agree to the face check may still enter, with a person on staff comparing by eye
 * instead: the EU and the United Kingdom, as the founder decided on 30 November 2026. The 27 member states and
 * "GB", and nothing else. (Whether Iceland, Liechtenstein, Norway or Switzerland should be added is asked of the lawyer.)
 */
export const BY_EYE_COUNTRIES: readonly string[] = ["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "GB"];

/** Whether a host based in this country may say no to the face check and still enter. */
export const mayDeclineFaceCheck = (country: string): boolean => BY_EYE_COUNTRIES.includes(country);

/** The address of the website's page for one call's face check. The phone app opens exactly this page. */
export const faceCheckPage = (callId: string): string => `/face-check?call=${callId}`;

/**
 * The address of the page for the check a host on hold starts from her own pages (plans/179, part 3): the same
 * page with no call. The phone apps open exactly this page too.
 */
export const HOLD_CHECK_PAGE = "/face-check";

/** In the place of a call's id, for the check that belongs to no call: the one that lifts a hold. */
export const NO_CALL = "";

/** The name of the notice a host agrees to: a legal document's own name, English for good. */
export const FACE_NOTICE_NAME = "Face Check Notice";

/**
 * The words these functions say, in one reader's language: the areas "face-check", "face-check-terms" and
 * "face-check-refusals", and the sentences other areas hold already ("{notice} (draft, not in force yet)" and
 * "open it on its own page", the area "id-check"; "Cannot reach {app}. …", the area "app"; "Do the face check",
 * the area "safety-app").
 */
export type FaceSaid = { own: FaceCheckWords; terms: FaceCheckTerms; refusals: FaceCheckRefusals; shared: { noticeDraft: string; noticeOpen: string; unreachable: string; button: string; /** "Back to Hosting", the area "host-profile": under the check a host on hold starts from her own pages. */ backToHosting: string }; language: string };

/** The same in English. */
export const ENGLISH_FACE: FaceSaid = {
  own: FACE_CHECK_WORDS,
  terms: FACE_CHECK_TERMS,
  refusals: FACE_CHECK_REFUSALS,
  shared: { noticeDraft: ID_CHECK_WORDS.noticeDraft, noticeOpen: ID_CHECK_WORDS.noticeOpen, unreachable: APP_WORDS.unreachable, button: SAFETY_APP_WORDS.faceCheck, backToHosting: HOST_PROFILE_WORDS.backToHosting },
  language: "en",
};

/** After the last try, at the door and on the check's page. */
export function faceNoTriesSaid(said: FaceSaid, supportEmail: string): string {
  return say(said.refusals.noTries, { tries: FACE_TRIES, supportEmail }, said.language);
}

/** Beside the button: "2 of 3 tries left for this call". */
export function faceTriesSaid(said: FaceSaid, left: number): string {
  return say(said.own.tries, { left, tries: FACE_TRIES }, said.language);
}

/**
 * What the page shows beside the button when it opens: the count only once a try is used (the founder, 25 December
 * 2026: not "3 of 3 tries left" the first time), and nothing before.
 */
export function faceTriesShown(said: FaceSaid, left: number): string | null {
  return left < FACE_TRIES ? faceTriesSaid(said, left) : null;
}

/** A check that did not pass, with the tries that are left. */
export function faceFailedSaid(said: FaceSaid, left: number): string {
  return say(said.refusals.failed, { left }, said.language);
}

/** Over the notice: its own name, and while it is a draft, that it is one. */
export function faceNoticeTitleSaid(said: FaceSaid, draft: boolean): string {
  return draft ? say(said.shared.noticeDraft, { notice: FACE_NOTICE_NAME }, said.language) : FACE_NOTICE_NAME;
}

/** The box a host ticks, with the app's name. */
export function faceAgreeSaid(said: FaceSaid): string {
  return say(said.terms.agree, { app: APP_NAME }, said.language);
}

/** Under "Done" on the check's page: for someone who came from the phone app. */
export function faceDoneFromAppSaid(said: FaceSaid): string {
  return say(said.own.doneFromApp, { app: APP_NAME }, said.language);
}

/**
 * The one email to a host when a report "Someone else took my call" about her opens (decision 33), in HER
 * language: `said` is the area "safety-email-terms" with the frame and the sentence about a mistake, as she reads them
 * (`safetyEmailSaid`, ./email-said.ts). She is not told who reported, or about which call.
 */
export function faceHostEmail(said: SafetyEmailWords, input: { name: string; appUrl: string; supportEmail: string; /** Stripe has no picture of her face any more: the ID check again, in the place of the face check. */ newId?: boolean }): { subject: string; text: string } {
  const { terms, frame, language } = said;
  return {
    subject: terms.faceSubject,
    text: [
      frame.hi(input.name),
      "",
      say(terms.faceReported, { app: APP_NAME }, language),
      "",
      ...(input.newId ? [say(terms.faceNewId, { url: `${input.appUrl}/identity` }, language)] : [terms.faceCheck, "", say(terms.faceNotice, { url: `${input.appUrl}/face-check-notice` }, language)]),
      "",
      say(said.mistake as string, { supportEmail: input.supportEmail }, language),
    ].join("\n"),
  };
}

/**
 * The one email to a host who is put on hold (plans/179, part 3, decision 16), in HER language. In general words:
 * never who reported, never how many.
 */
export function holdHostEmail(said: SafetyEmailWords, input: { name: string; appUrl: string; supportEmail: string }): { subject: string; text: string } {
  const { terms, frame, language } = said;
  return {
    subject: terms.holdSubject,
    text: [
      frame.hi(input.name),
      "",
      say(terms.holdReported, { app: APP_NAME }, language),
      "",
      terms.holdWhat,
      "",
      say(terms.holdCheck, { url: `${input.appUrl}${HOLD_CHECK_PAGE}` }, language),
      "",
      say(said.mistake as string, { supportEmail: input.supportEmail }, language),
    ].join("\n"),
  };
}

/** Beside the button of the check from her own pages, once a try is used: "2 of 3 tries left today". */
export function holdTriesShown(said: FaceSaid, left: number): string | null {
  return left < FACE_TRIES ? say(said.own.holdTries, { left, tries: FACE_TRIES }, said.language) : null;
}

/**
 * Written on the booking of a call that Connect cancelled because its host did not pass the face check before it
 * (face-check.ts, `cancelIfNotStarted`). Shown to nobody; the helper that counts missed calls reads it.
 */
export const KEPT_OUT_BY_FACE_CHECK = "the host did not pass the face check";

/**
 * In English, in the form the code had before plans/171, piece 4g: a text, or a function that fills one. For
 * logs, the check script and staff's emails; a screen reads the areas in its reader's language (`faceSaidIn`).
 * Never listed as an area: it holds functions.
 */
export const FACE_WORDS = {
  title: FACE_CHECK_WORDS.title,
  /** At the door of a call, on the website and in the phone app: no entry until the check is done. */
  needed: FACE_CHECK_REFUSALS.needed,
  /** The link on the website's call screen, and the button in the app. */
  button: SAFETY_APP_WORDS.faceCheck,
  /** After the last try, at the door and on the check's page. */
  noTries: (supportEmail: string) => faceNoTriesSaid(ENGLISH_FACE, supportEmail),

  /** The check's page. */
  why: FACE_CHECK_TERMS.why,
  notNeeded: FACE_CHECK_REFUSALS.notNeeded,
  notOpenYet: FACE_CHECK_REFUSALS.notOpenYet,
  done: FACE_CHECK_REFUSALS.done,
  doneFromApp: faceDoneFromAppSaid(ENGLISH_FACE),
  backToCall: FACE_CHECK_WORDS.backToCall,
  noticeTitle: (draft: boolean) => faceNoticeTitleSaid(ENGLISH_FACE, draft),
  noticeOpen: ID_CHECK_WORDS.noticeOpen,
  /** The unticked box (decision 34). Without the tick no check is made. */
  agree: faceAgreeSaid(ENGLISH_FACE),
  agreeNeeded: FACE_CHECK_REFUSALS.agreeNeeded,
  start: FACE_CHECK_WORDS.start,
  tries: (left: number) => faceTriesSaid(ENGLISH_FACE, left),
  /** How to say no, under the box. */
  noElsewhere: FACE_CHECK_TERMS.noElsewhere,
  noByEye: FACE_CHECK_TERMS.noByEye,
  enterWithout: FACE_CHECK_TERMS.enterWithout,
  /** The answers of a check. */
  failed: (left: number) => faceFailedSaid(ENGLISH_FACE, left),
  notFinished: FACE_CHECK_REFUSALS.notFinished,
  couldNot: FACE_CHECK_REFUSALS.couldNot,
  /** The check is switched on and not set up: trying again does not help, so that is not what she is told. */
  notSetUp: (supportEmail: string) => say(FACE_CHECK_REFUSALS.notSetUp, { supportEmail }, "en"),
  notReached: say(APP_WORDS.unreachable, { app: APP_NAME }, "en"),
  cameraProblem: FACE_CHECK_WORDS.cameraProblem,

  /** The one email to a host when such a report opens, in English (`faceHostEmail` writes it for her). */
  hostSubject: ENGLISH_SAFETY_EMAIL.terms.faceSubject,
  hostText: (name: string, appUrl: string, supportEmail: string) => faceHostEmail(ENGLISH_SAFETY_EMAIL, { name, appUrl, supportEmail }).text,

  /** She must do the ID check again first; and while staff compare her new ID by eye. */
  newIdNeeded: FACE_CHECK_REFUSALS.newIdNeeded,
  byEyeWaits: (supportEmail: string) => say(FACE_CHECK_REFUSALS.byEyeWaits, { supportEmail }, "en"),
  newIdButton: FACE_CHECK_WORDS.newIdButton,
  /** Stripe will not hand out the picture of her face (or Amazon cannot read it): no check can be made, and she stays out until staff have looked. */
  noIdPicture: (supportEmail: string) => say(FACE_CHECK_REFUSALS.noIdPicture, { supportEmail }, "en"),

  /** A host on hold (plans/179, part 3): her box, her email, and the page of the check she starts herself. */
  holdNotice: FACE_CHECK_WORDS.holdNotice,
  whyHold: FACE_CHECK_TERMS.whyHold,
  holdDone: FACE_CHECK_REFUSALS.holdDone,
  holdNotNeeded: FACE_CHECK_REFUSALS.holdNotNeeded,
  holdNoTries: (supportEmail: string) => say(FACE_CHECK_REFUSALS.holdNoTries, { tries: FACE_TRIES, supportEmail }, "en"),
  holdSaidNo: (supportEmail: string) => say(FACE_CHECK_REFUSALS.holdSaidNo, { supportEmail }, "en"),
  holdNewIdNeeded: FACE_CHECK_REFUSALS.holdNewIdNeeded,
  holdSubject: ENGLISH_SAFETY_EMAIL.terms.holdSubject,
  holdText: (name: string, appUrl: string, supportEmail: string) => holdHostEmail(ENGLISH_SAFETY_EMAIL, { name, appUrl, supportEmail }).text,
  /** Staff's email when a host is put on hold: nothing to decide. English for good. */
  holdStaffSubject: (hostName: string) => `A host is on hold: ${hostName}`,
  holdStaffText: (host: { name: string; email: string }, link: string) =>
    `The app has put ${host.name} (${host.email}) on hold by itself: two different customers reported that someone else took their paid call with this host. Nobody can book the host, send a request or become a member until the host passes a face check. No call and no membership was cancelled, and no money moved.\n\nThere is nothing to decide. The hold lifts by itself when the host passes a face check. The reports:\n${link}`,
  /** Staff's emails about the check that lifts a hold: once a day for each host and kind. */
  holdCheckStaffSubject: (kind: Exclude<StaffNote, "failed">, hostName: string) => (kind === "declined" ? `Please compare by eye: ${hostName}` : `Face check cannot be made: ${hostName}`),
  holdCheckStaffText: (kind: Exclude<StaffNote, "failed">, hostName: string, references: string, link: string) => `${HOLD_STAFF_SAYS[kind](hostName)}\n\nThe open report about this host (${references}):\n${link}`,

  /** Staff's emails: one to each admin, once for each call and kind. English for good: only staff read them. */
  staffSubject: (kind: StaffNote, hostName: string) => (kind === "failed" ? `Face check not passed: ${hostName}` : kind === "declined" ? `Please compare by eye: ${hostName}` : `Face check cannot be made: ${hostName}`),
  staffText: (kind: StaffNote, hostName: string, callStart: string, references: string, link: string) => `${STAFF_SAYS[kind](hostName, callStart)}\n\nThe open report about this host (${references}):\n${link}`,
} as const;

/** What staff are emailed about: three fails; a host who may say no did; the check is switched on but not set up; Stripe has no usable ID picture. */
export type StaffNote = "failed" | "declined" | "not_set_up" | "no_id_picture";

/** The same for the check a host on hold starts from her own pages: it belongs to no call. */
const HOLD_STAFF_SAYS: Record<Exclude<StaffNote, "failed">, (hostName: string) => string> = {
  declined: (host) =>
    `${host} is on hold and did not agree to the face check by machine; the host is based in the EU or the UK, where a host may say no. Please compare by eye: the host's ID picture at Stripe, the customers' pictures, and the host's public videos. Then press "I compared: it is her" on a report: that lifts the hold.`,
  not_set_up: (host) =>
    `${host} is on hold and wanted to do the face check that lifts it, but the face check is switched on and not set up (an Amazon setting or the restricted Stripe key is missing). Nobody can book the host until it is set up, or the face check is switched off on the Settings page.`,
  no_id_picture: (host) =>
    `${host} is on hold and could not do the face check that lifts it: the picture from the host's identity check could not be fetched from Stripe or could not be read. Nobody can book the host until that works again, or the face check is switched off on the Settings page.`,
};

const STAFF_SAYS: Record<StaffNote, (hostName: string, callStart: string) => string> = {
  failed: (host, start) =>
    `${host} did not pass the face check ${FACE_TRIES} times before the call of ${start}. The host cannot enter that call, and its customer is not charged: if the call had not started yet, it was cancelled at no charge and the customer was told. Nothing was paused: poor light can cause a wrong result.`,
  declined: (host, start) =>
    `${host} entered the call of ${start} without a face check by machine: the host did not agree to it, and is based in the EU or the UK, where a host may say no. Please compare by eye: the host's ID picture at Stripe, the customer's picture, and the host's public videos.`,
  not_set_up: (host, start) =>
    `${host} was asked for a face check before the call of ${start}, but the face check is switched on and not set up (an Amazon setting or the restricted Stripe key is missing). The host cannot enter until it is set up, the report is closed, or the face check is switched off on the reports page.`,
  no_id_picture: (host, start) =>
    `${host} could not do the face check before the call of ${start}: the picture from the host's identity check could not be fetched from Stripe or could not be read (the Stripe key may not reach it, or Amazon cannot read the picture). The host cannot enter calls until that works again, the report is closed, or the face check is switched off on the reports page.`,
};
