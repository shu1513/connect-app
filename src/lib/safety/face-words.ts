/**
 * The sentences and the few fixed numbers of the face check before a call (plans/62-stand-in-hosts.md,
 * part 4). No database, nothing of the server: the website's pages, the phone app's answer and
 * the check script read the same ones. The browser reads this file too (the call's screen), so the
 * support address, which only the server knows, is handed in where a sentence names it.
 */

/** How many times a host may fail for one call before she cannot enter it (decision 31: "a few"; 3 is the builder's). */
import { APP_NAME } from "@/lib/home/app-name";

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

export const FACE_WORDS = {
  title: "Face check",
  /** At the door of a call, on the website and in the phone app: no entry until the check is done. */
  needed: "Before you enter this call, please do a quick face check. A customer told us that someone else took one of your calls, and we ask this before each call until we have looked into it.",
  /** The link on the website's call screen, and the button in the app. */
  button: "Do the face check",
  /** After the last try, at the door and on the check's page. */
  noTries: (supportEmail: string) => `The face check did not pass ${FACE_TRIES} times, so you cannot enter this call. The customer is not charged for it. If you are the host of this page, write to ${supportEmail} and a person will look at it.`,

  /** The check's page. */
  why: "A customer told us that someone else took one of your calls. Until our team has looked into it, we ask for a quick face check before each call you host. You look into your camera for a few seconds, and the picture is compared with the one from your identity check. Nothing of it is kept.",
  notNeeded: "No face check is needed for this call.",
  notOpenYet: "The face check opens when the call's room opens, 5 minutes before the call starts. Please come back then.",
  done: "Done. You can enter your call now.",
  doneFromApp: `If you came here from the ${APP_NAME} app, close this page and go back to the app.`,
  backToCall: "Back to your call",
  noticeTitle: (draft: boolean) => `Face Check Notice${draft ? " (draft, not in force yet)" : ""}`,
  noticeOpen: "open it on its own page",
  /** The unticked box (decision 34). Without the tick no check is made. */
  agree: `I have read this notice, and I agree that Amazon Web Services, for ${APP_NAME}, checks that I am a live person and compares my face with the picture from my identity check, as the notice describes.`,
  agreeNeeded: "Please tick the box first. Without it no face check is made.",
  start: "Start the face check",
  tries: (left: number) => `${left} of ${FACE_TRIES} tries left for this call`,
  /** How to say no, under the box. */
  noElsewhere: "You do not have to agree. If you do not, you cannot enter this call, and the customer is not charged for it.",
  noByEye: "You do not have to agree. If you do not, you can still enter this call, and a person on our team compares your pictures by eye instead.",
  enterWithout: "I do not agree: enter without the face check",
  /** The answers of a check. */
  failed: (left: number) => `That did not pass. Please try again, with your face well lit and nothing covering it. ${left === 1 ? "You have 1 try left." : `You have ${left} tries left.`}`,
  notFinished: "The check was not finished. Please start it again.",
  couldNot: "The face check could not be made just now. Nothing was counted. Please try again.",
  /** The check is switched on and not set up: trying again does not help, so that is not what she is told. */
  notSetUp: (supportEmail: string) => `The face check is not available right now, so you cannot enter this call yet. Our team has been told. You can also write to ${supportEmail}.`,
  notReached: `Cannot reach ${APP_NAME}. Check your connection and try again.`,
  cameraProblem: "The camera could not be used, or the check was stopped. Nothing was counted. Please try again.",

  /** The one email to a host when such a report opens (decision 33). She is not told who reported, or about which call. */
  hostSubject: "A face check before your calls",
  hostText: (name: string, appUrl: string, supportEmail: string) =>
    `Hi ${name},\n\nA customer told ${APP_NAME} that someone else took one of your calls. We are looking into it.\n\nUntil we have looked, you are asked for a quick face check before you enter each call you host. You look into your camera for a few seconds, and the picture is compared with the one from your identity check. Nothing of it is kept. Please come two minutes early.\n\nBefore the first check you are shown a short notice and asked whether you agree. The notice says what happens if you do not: ${appUrl}/face-check-notice\n\nIf you think this is a mistake, write to ${supportEmail}.`,

  /** Stripe has no picture of her face to compare with (or none Amazon can read): no check can be made, and she stays out until staff have looked. */
  noIdPicture: (supportEmail: string) => `The face check cannot be made: the picture from your identity check could not be used. You cannot enter this call until our team has looked. They have been told. You can also write to ${supportEmail}.`,

  /** Staff's emails: one to each admin, once for each call and kind. */
  staffSubject: (kind: StaffNote, hostName: string) => (kind === "failed" ? `Face check not passed: ${hostName}` : kind === "declined" ? `Please compare by eye: ${hostName}` : `Face check cannot be made: ${hostName}`),
  staffText: (kind: StaffNote, hostName: string, callStart: string, references: string, link: string) => `${STAFF_SAYS[kind](hostName, callStart)}\n\nThe open report about this host (${references}):\n${link}`,
} as const;

/** What staff are emailed about: three fails; a host who may say no did; the check is switched on but not set up; Stripe has no usable ID picture. */
export type StaffNote = "failed" | "declined" | "not_set_up" | "no_id_picture";

const STAFF_SAYS: Record<StaffNote, (hostName: string, callStart: string) => string> = {
  failed: (host, start) =>
    `${host} did not pass the face check ${FACE_TRIES} times before the call of ${start}. The host cannot enter that call, and its customer is not charged: if the call had not started yet, it was cancelled at no charge and the customer was told. Nothing was paused: poor light can cause a wrong result.`,
  declined: (host, start) =>
    `${host} entered the call of ${start} without a face check by machine: the host did not agree to it, and is based in the EU or the UK, where a host may say no. Please compare by eye: the host's ID picture at Stripe, the customer's picture, and the host's public videos.`,
  not_set_up: (host, start) =>
    `${host} was asked for a face check before the call of ${start}, but the face check is switched on and not set up (an Amazon setting or the restricted Stripe key is missing). The host cannot enter until it is set up, the report is closed, or the face check is switched off on the reports page.`,
  no_id_picture: (host, start) =>
    `${host} could not do the face check before the call of ${start}: the picture from the host's identity check could not be fetched from Stripe or could not be read (it may have been deleted there, or the Stripe key may not reach it). The host cannot enter calls until the report is closed. Please decide the report, or have the host do the identity check again.`,
};
