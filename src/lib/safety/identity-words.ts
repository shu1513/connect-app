/**
 * The sentences of "Confirm who you are", kept in one place so that the website's page and the
 * phone app say the same (plans/45-phone-apps/06-asking-for-a-call.md).
 */
import { IDENTITY_TRIES, type HostIdStand } from "./identity-rules";
import { APP_NAME } from "@/lib/home/app-name";

export const IDENTITY_WORDS = {
  title: "Confirm who you are",
  passed: "Done. Your identity is confirmed.",
  what: "This confirms that you are a real adult. Hosts need it, and some hosts only take calls from people who have done it. You take a photo of your ID and a selfie on Stripe's own pages. We never keep the photos. Stripe tells us that you are a real person, your date of birth, the name on the ID and the ID's number. We use your date of birth only to check whether you are 18 or older. We do not keep it. We do not keep the ID's number either: we keep only a scrambled mark made from it, so that one ID can be linked to one account only. If you host and a customer reports that someone else took one of your calls, our team may look at your ID picture at Stripe, and until we have looked you are asked for a quick face check before each call, which compares you with that picture.",
  pending: "Your last check is still being looked at. This usually takes a minute or two.",
  noTries: `You have used all ${IDENTITY_TRIES} tries. Please write to us.`,
  /** Above the button, under the Identity Check Notice (plans/46-agreements-live.md, decision 9): pressing the button is the agreement. */
  agree: `By pressing the button you confirm that you have read this notice, and you agree that Stripe, for ${APP_NAME}, compares a picture of your face with your identity document as it describes.`,
  /**
   * The unticked box above the button (plans/62-stand-in-hosts.md, part 2, decision 23). The page is the same for
   * everyone, so the sentence fits a customer too. It stands word for word in the Identity Check Notice in effect
   * (a test keeps watch), whose version is written on the check's own line: nothing more is stored for the tick.
   */
  own: "I am doing this check myself, with my own ID. If I host calls, I am the person customers will see on them. If someone else manages my page, they must hand this step to me.",
  /** Without the tick no check is started. */
  ownNeeded: "Please tick the box first: this check must be your own, with your own ID.",
  noticeTitle: (draft: boolean) => `Identity Check Notice${draft ? " (draft, not in force yet)" : ""}`,
  noticeOpen: "open it on its own page",
  button: (pending: boolean) => (pending ? "I agree, start a new check at Stripe" : "I agree, continue to Stripe"),
  tries: (left: number) => `${left} of ${IDENTITY_TRIES} tries left`,
  small: "Hosts you ask for a call can see that your ID is confirmed. They never see your ID, your photos or the name on it.",
  notStarted: "The check could not be started. Please try again.",
  // One ID, one account (plans/86-one-id-one-account.md).
  /** The ID is linked to another account that can still be used (decision 6). No account and no address is shown. */
  sameId: `This ID is already linked to another ${APP_NAME} account. One person can have one account. We have sent an email to that account's address, so you can find it. If you cannot use that account, write to us.`,
  /** The same, when the other account is closed or deleted: there is nobody to email and nothing to sign in to. */
  sameIdGone: `This ID cannot be used for a new ${APP_NAME} account. If you think this is a mistake, write to us.`,
  /** The ID's number could not be read (decision 17). */
  unreadable: "We could not read the number on this ID. Please try again, or use another ID (a passport, a driving licence or an ID card). This did not use up one of your tries.",
  /** The email to the account that already has the ID (decision 7). It names nobody. */
  holderSubject: `Someone tried to use your ID for another ${APP_NAME} account`,
  holderEmail:
    `Someone tried to use the ID on your ${APP_NAME} account to confirm a new account. That check was refused: one ID can be linked to one account only.\n\nIf it was you: one person can have one account, and this is yours. Sign in with this email address.\n\nIf it was not you, write to us.`,
} as const;

/** What the ID page says about a check that was refused under plans/86, or nothing. */
export type IdRefusal = "same_id" | "same_id_gone" | "unreadable";
export const refusalWords = (refused: IdRefusal | null): string | null =>
  refused === "same_id" ? IDENTITY_WORDS.sameId : refused === "same_id_gone" ? IDENTITY_WORDS.sameIdGone : refused === "unreadable" ? IDENTITY_WORDS.unreadable : null;

/**
 * For a host who has not passed the check yet (plans/82-id-check-before-the-first-call.md). Her page may be live
 * and people may ask her, but she cannot accept a request, switch on "available now", offer a membership, or keep
 * or propose a time for someone until she has passed. The website and the phone app say the same.
 */
export const HOST_ID_WORDS = {
  /** In the place of the Accept button. */
  toAccept: "Confirm who you are to accept this request.",
  /** Under a switch or a form that is greyed out. */
  toUse: "Confirm who you are to use this.",
  /** A check was started and has no result yet: Stripe is still looking, or she left Stripe's pages before the end. */
  pending: "Your ID check is not finished yet.",
  noTries: `You have used all ${IDENTITY_TRIES} tries of the ID check. Please write to us.`,
  button: "Confirm who you are",
  /** The check's own page says where it stands, and lets her start again if she left it unfinished. */
  buttonPending: "See where your check stands",
  // What the server answers a press with.
  refusedAccept: "Confirm who you are before you accept a request.",
  refusedNow: "Confirm who you are before you switch on Available now.",
  refusedMembership: "Confirm who you are before you offer a membership.",
  refusedKeep: "Confirm who you are before you keep or propose a time for someone.",
  /** In the email about a new request, for a host who has not passed. The address of the check follows it. */
  inEmail: "Before you can accept it, confirm who you are with a photo of your ID and a selfie. It takes a few minutes:",
  inEmailPending: "Before you can accept it, your ID check has to be finished. See where it stands:",
  inEmailNoTries: `Before you can accept it, you need to confirm who you are, and you have used all ${IDENTITY_TRIES} tries of the ID check. Please write to us.`,
} as const;

/**
 * What a host who has not passed is shown where a button would be, or beside something greyed out: the line, and
 * the words of the way to the check (none once she has used every try). `line` is the sentence for a check not
 * started yet (`toAccept` or `toUse`). Null for a host who has passed. One rule for the website and the phone apps.
 */
export function hostIdNeededWords(stand: HostIdStand, line: string): { line: string; button: string | null } | null {
  if (stand === "passed") return null;
  if (stand === "no_tries") return { line: HOST_ID_WORDS.noTries, button: null };
  return stand === "pending" ? { line: HOST_ID_WORDS.pending, button: HOST_ID_WORDS.buttonPending } : { line, button: HOST_ID_WORDS.button };
}
