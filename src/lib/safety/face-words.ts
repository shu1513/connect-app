/**
 * The sentences and the few fixed numbers of the face check before a call (plans/62-stand-in-hosts.md,
 * part 4). No database, nothing of the server: the website's pages, the phone app's answer and
 * the check script read the same ones. The browser reads this file too (the call's screen), so the
 * support address, which only the server knows, is handed in where a sentence names it.
 */

/** How many times a host may fail for one call before she cannot enter it (decision 31: "a few"; 3 is the builder's). */
export const FACE_TRIES = 3;

/**
 * Where a host who does not agree to the face check may still enter, with a person on staff comparing by eye
 * instead (the founder's decision of 30 November 2026: "EU and UK"). The 27 member states and the United Kingdom,
 * and with them Iceland, Liechtenstein and Norway, where the same law (the GDPR) applies. Not Switzerland: a
 * question for the lawyer.
 */
export const BY_EYE_COUNTRIES: readonly string[] = ["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "GB", "IS", "LI", "NO"];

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
  doneFromApp: "If you came here from the Connect app, close this page and go back to the app.",
  backToCall: "Back to your call",
  noticeTitle: (draft: boolean) => `Face Check Notice${draft ? " (draft, not in force yet)" : ""}`,
  noticeOpen: "open it on its own page",
  /** The unticked box (decision 34). Without the tick no check is made. */
  agree: "I have read this notice, and I agree that Amazon Web Services, for Connect, checks that I am a live person and compares my face with the picture from my identity check, as the notice describes.",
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
  notReached: "Cannot reach Connect. Check your connection and try again.",
  cameraProblem: "The camera could not be used, or the check was stopped. Nothing was counted. Please try again.",

  /** The one email to a host when such a report opens (decision 33). She is not told who reported, or about which call. */
  hostSubject: "A face check before your calls",
  hostText: (name: string, appUrl: string, supportEmail: string) =>
    `Hi ${name},\n\nA customer told Connect that someone else took one of your calls. We are looking into it.\n\nUntil we have looked, you are asked for a quick face check before you enter each call you host. You look into your camera for a few seconds, and the picture is compared with the one from your identity check. Nothing of it is kept. Please come two minutes early.\n\nBefore the first check you are shown a short notice and asked whether you agree. The notice says what happens if you do not: ${appUrl}/face-check-notice\n\nIf you think this is a mistake, write to ${supportEmail}.`,

  /** Staff's emails. */
  staffFailedSubject: (hostName: string) => `Face check not passed: ${hostName}`,
  staffFailedText: (hostName: string, callStart: string, references: string, link: string) =>
    `${hostName} did not pass the face check ${FACE_TRIES} times before the call of ${callStart}. The host cannot enter that call, and its customer is not charged. Nothing was paused: poor light can cause a wrong result.\n\nThe open report about this host (${references}):\n${link}`,
  staffByEyeSubject: (hostName: string) => `Please compare by eye: ${hostName}`,
  staffByEyeText: (hostName: string, callStart: string, why: ByEyeReason, references: string, link: string) =>
    `${hostName} entered the call of ${callStart} without a face check by machine, because ${BY_EYE_BECAUSE[why]}. Please compare by eye: the host's ID picture at Stripe, the customer's picture, and the host's public videos.\n\nThe open report about this host (${references}):\n${link}`,
} as const;

/** Why no check by machine was made for a call, and a person compares instead. */
export type ByEyeReason = "declined" | "not_set_up" | "no_id_picture";

const BY_EYE_BECAUSE: Record<ByEyeReason, string> = {
  declined: "the host did not agree to it, and is based in the EU, the EEA or the UK, where a host may say no",
  not_set_up: "the face check is switched on but not set up (the Amazon keys or the restricted Stripe key are missing)",
  no_id_picture: "the host's ID picture could not be fetched from Stripe (it may have been deleted there, or the Stripe key may not reach it)",
};
