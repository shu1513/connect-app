/**
 * The face check before a call, as the host who is asked for one reads it (plans/62-stand-in-hosts.md, part 4;
 * plans/171-the-app-in-your-language/04-everything-else.md, piece 4g). Three areas: "face-check",
 * "face-check-terms" and "face-check-refusals". Only the server says them: the website's page and its two
 * addresses, the door of a call, and through it the phone apps.
 *
 * Not here, because a sentence stands once: "Do the face check" (the area "safety-app", which the phone apps
 * carry), "{notice} (draft, not in force yet)" and "open it on its own page" (the area "id-check"), "Cannot reach
 * {app}. Check your connection and try again." (the area "app") and "Loading…" (the area "call"). The Face Check
 * Notice, its name and its text, is a legal document: English for good.
 *
 * What staff are emailed stays in ./face-words.ts, in English. The one email to the host is the area
 * "safety-email-terms" (./email-words.ts).
 *
 * Sentences only, and no imports. `{app}`: the app's name. `{tries}`: how many tries a call has. `{left}`: how
 * many are left. `{supportEmail}`: the support address.
 */
export const FACE_CHECK_WORDS = {
  title: "Face check",
  doneFromApp: "If you came here from the {app} app, close this page and go back to the app.",
  backToCall: "Back to my call",
  start: "Start the face check",
  /** Beside the button: "2 of 3 tries left for this call". */
  tries: "{left} of {tries, plural, one {# try} other {# tries}} left for this call",
  /** The answers of a check that count nothing, said by the page itself. */
  cameraProblem: "The camera could not be used, or the check was stopped. Nothing was counted. Please try again.",
  /** On the check's page, for a host who must do the ID check again first: the way to it. */
  newIdButton: "Do the identity check",
  // ---- A host on hold (plans/179, part 3): the box on her Home and Hosting pages, and the check she starts from it.
  /** The box. Its button is "Do the face check" (the area "safety-app"). */
  holdNotice: "Customers told us that someone other than you took their calls. Nobody can book you until you pass a face check.",
  /** Beside the button of a check from her own pages: "2 of 3 tries left today". */
  holdTries: "{left} of {tries, plural, one {# try} other {# tries}} left for now",
} as const;
export type FaceCheckWords = typeof FACE_CHECK_WORDS;

/**
 * What a host is told before she agrees to a face check, and the box she ticks (plans/62, decision 34): what is
 * compared with what and by whom, that nothing of it is kept, and what saying no means. An area of its own, so
 * that a round of translating can leave it out until a lawyer has read it. What is written down when she agrees
 * is the VERSION of the Face Check Notice that was shown (src/legal/accept.ts), never these sentences: a
 * translation changes no recorded version.
 */
export const FACE_CHECK_TERMS = {
  why: "A customer told us that someone else took one of your calls. So we ask for one quick face check before this call. You look into your camera for a few seconds, and the picture is compared with the one from your identity check. Nothing of it is kept.",
  /** The unticked box. Without the tick no check is made. */
  agree: "I have read this notice, and I agree that Amazon Web Services, for {app}, checks that I am a live person and compares my face with the picture from my identity check, as the notice describes.",
  /** How to say no, under the box. */
  noElsewhere: "You do not have to agree. If you do not, you cannot enter this call, and the customer is not charged for it.",
  noByEye: "You do not have to agree. If you do not, you can still enter this call, and a person on our team compares your pictures by eye instead.",
  enterWithout: "I do not agree: enter without the face check",
  // ---- The same for a host on hold, who does the check from her own pages (plans/179, part 3).
  whyHold: "Customers told us that someone other than you took their calls. So we ask for one quick face check before anyone can book you again. You look into your camera for a few seconds, and the picture is compared with the one from your identity check. Nothing of it is kept.",
  noHoldElsewhere: "You do not have to agree. If you do not, nobody can book you until you do.",
  noHoldByEye: "You do not have to agree. If you do not, a person on our team compares your pictures by eye instead, and you can be booked again once they have.",
  compareByEye: "I do not agree: compare by eye",
} as const;
export type FaceCheckTerms = typeof FACE_CHECK_TERMS;

/**
 * What keeps a host out of a call until the check is done, and what a check is answered with (the area
 * "face-check-refusals"). Thrown as a `FaceCheckError` made from one of these entries, and said in the reader's
 * language by whoever catches it; the check's page reads the same entries where it shows one without a throw.
 */
export const FACE_CHECK_REFUSALS = {
  /** At the door of a call, on the website and in the phone app: no entry until the check is done. */
  needed: "Before you enter this call, please do a quick face check. A customer told us that someone else took one of your calls. One check that passes is enough.",
  /** After the last try, at the door and on the check's page. */
  noTries: "The face check did not pass {tries, plural, one {# time} other {# times}}, so you cannot enter this call. The customer is not charged for it. If you are the host of this page, write to {supportEmail} and a person will look at it.",
  notNeeded: "No face check is needed for this call.",
  notOpenYet: "The face check opens when the call's room opens, 5 minutes before the call starts. Please come back then.",
  done: "Done. You can enter your call now.",
  agreeNeeded: "Please tick the box first. Without it no face check is made.",
  failed: "That did not pass. Please try again, with your face well lit and nothing covering it. {left, plural, one {You have # try left.} other {You have # tries left.}}",
  notFinished: "The check was not finished. Please start it again.",
  couldNot: "The face check could not be made just now. Nothing was counted. Please try again.",
  /** The check is switched on and not set up: trying again does not help, so that is not what she is told. */
  notSetUp: "The face check is not available right now, so you cannot enter this call yet. Our team has been told. You can also write to {supportEmail}.",
  /** Stripe no longer has the picture of her face: she does the ID check again, which stands for the face check (plans/179, part 2). */
  newIdNeeded: "Before you enter this call, please do the identity check again. A customer told us that someone else took one of your calls, and the picture from your first identity check is no longer there to compare with.",
  /** Her new ID check showed another ID than her first, or her first is from before IDs were marked: a person compares, and she stays out until then. */
  byEyeWaits: "We could not tell by ourselves that your new identity check shows the same ID as your earlier one, so a person on our team compares the pictures. You cannot enter this call until they have. They have been told. You can also write to {supportEmail}.",
  // ---- A host on hold, on the page of the check she starts from her own pages (plans/179, part 3).
  holdNotNeeded: "No face check is needed.",
  holdDone: "Done. You can be booked again.",
  /** After the last try of a day. */
  holdNoTries: "The face check did not pass {tries, plural, one {# time} other {# times}}. You can try again in 24 hours, or write to {supportEmail} and a person will look at it.",
  /** The same two as at the door of a call, for the check that belongs to no call. */
  holdNotSetUp: "The face check is not available right now. Our team has been told. You can also write to {supportEmail}.",
  holdNoIdPicture: "The face check cannot be made: the picture from your identity check could not be used. Our team has been told and will look. You can also write to {supportEmail}.",
  /** She said no, where she may: a person compares, and the hold stays until then. */
  holdSaidNo: "A person on our team compares your pictures by eye. You can be booked again once they have. They have been told. You can also write to {supportEmail}.",
  holdNewIdNeeded: "Please do the identity check again. Customers told us that someone other than you took their calls, and the picture from your first identity check is no longer there to compare with.",
  /** Stripe will not hand out the picture of her face (or Amazon cannot read it): no check can be made, and she stays out until staff have looked. */
  noIdPicture: "The face check cannot be made: the picture from your identity check could not be used. You cannot enter this call until our team has looked. They have been told. You can also write to {supportEmail}.",
} as const;
export type FaceCheckRefusals = typeof FACE_CHECK_REFUSALS;
