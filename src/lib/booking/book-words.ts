/**
 * The sentences of the page on which a customer asks a host for a call at a time, kept in one
 * place so that the website's page and the phone app say the same
 * (plans/45-phone-apps/06-asking-for-a-call.md).
 *
 * A sentence that stresses some words, or names an exact moment, is given in parts: the website
 * writes a moment in the browser's time zone, the phone in its own.
 */
import { formatMoney } from "@/lib/payments/access";
import { AFTER_CALL_MINUTES, END_NOW_RULE, KEPT_LEAD_MINUTES, LIMITS, PAY, lengthWords, noticeWords } from "./rules";
import { APP_NAME } from "@/lib/home/app-name";
import { WAY_WORDS } from "@/lib/home/on-the-way";
import { MAX_SAVED_CARDS } from "./saved-card-rules";

/** A piece of a sentence: plain words, words to stress, or an exact moment (as an ISO time). */
export type Part = string | { bold: string } | { time: string };

const CANCEL_RULE: Record<number, string> = {
  0: "You can cancel for free any time before the call starts.",
  60: "You can cancel for free until 1 hour before the call starts. After that, cancelling costs the full booked price.",
  720: "You can cancel for free until 12 hours before the call starts. After that, cancelling costs the full booked price.",
  1440: "You can cancel for free until 24 hours before the call starts. After that, cancelling costs the full booked price.",
};

/**
 * What is being asked for, said on the phone app's summary in the words the app stores' rules
 * turn on (plans/45-phone-apps/06-asking-for-a-call.md, "Keeping the 4.9%"): a live call between
 * two people that nobody records (the terms forbid recording, and Connect records none). The
 * cancelling rule beside it is the one that holds for this call: a free call can always be
 * cancelled for free, whatever rule the host has set for her paid ones. A paid call that starts sooner than her
 * time for free cancelling (`cancelPassed`, plans/101-booking-on-short-notice.md, rule 4) gets no rule here: "free
 * until 24 hours before" would be untrue for a call in half an hour, and the point below says what holds.
 *
 * Since 14 December 2026 the rule stands here only when cancelling is free until the call starts. A rule that costs
 * something is in view among the points instead (`pointsInView`; the founder: it is shown, not tucked away), and is
 * not said twice on one screen.
 */
export function whatIsAskedFor(paid: boolean, freeCancelMinutes: number, cancelPassed = false): string {
  const rule = paid && (cancelPassed || freeCancelMinutes > 0) ? "" : CANCEL_RULE[0];
  return `A live, private one-on-one video call. It is not recorded. ${rule}`.trim();
}

export const BOOK_WORDS = {
  gone: "That time is no longer open",
  /**
   * A time that can no longer be asked for only because it is too close (plans/101-booking-on-short-notice.md, rule
   * 9), in place of "no longer open": the customer is told the reason. `tooSoon` is the whole sentence, for a
   * refusal; the title and the reason apart are for the page that stands in place of the summary.
   */
  tooSoonTitle: "This time starts too soon",
  tooSoonWhy: (hostName: string, noticeMinutes: number) => `${hostName} takes requests until ${noticeWords(noticeMinutes)} before a time. Please choose a later one.`,
  tooSoon: (hostName: string, noticeMinutes: number) => `This time starts too soon. ${hostName} takes requests until ${noticeWords(noticeMinutes)} before a time. Please choose a later one.`,
  /** The same for a time the host keeps for this person: her own notice does not count there, only the shortest anyone has. */
  tooSoonKeptWhy: `A time kept for you can be booked until ${noticeWords(KEPT_LEAD_MINUTES)} before it starts.`,
  tooSoonKept: `This time starts too soon. A time kept for you can be booked until ${noticeWords(KEPT_LEAD_MINUTES)} before it starts.`,
  /** With a host's open times, always: how close to its start a time can still be asked for. */
  askUntil: (hostName: string, noticeMinutes: number) => `You can ask ${hostName} for a time until ${noticeWords(noticeMinutes)} before it starts.`,
  chooseAnother: "Choose another time",
  ownTitle: "This is your own page",
  own: "You cannot book a call with yourself.",
  /** The founder, 14 December 2026: "Call with Maya", in place of "Ask Maya for a call". */
  title: (hostName: string) => `Call with ${hostName}`,
  hostTime: (hostName: string, when: string) => `For ${hostName}: ${when}`,
  /** The price of the booked length, and nothing else (the founder, 13 December 2026). That less is charged when the host is late or leaves early is said in the points. */
  price: (totalCents: number, minutes: number) => (totalCents > 0 ? `${formatMoney(totalCents)} for ${lengthWords(minutes)}` : "Free"),
  // ("Request" already says that she has to accept: the founder, 14 December 2026. First "Request a call with Maya at this time"; the same day without "at this time".)
  pointsTitle: (hostName: string) => `Request a call with ${hostName}`,
  /** The label of the note that goes with the request (the founder, 14 December 2026: "Message to Maya" and no more). The field itself stops at `LIMITS.noteMax` letters; who may read a note is in the Privacy Policy. */
  note: (hostName: string) => `Message to ${hostName}`,
  idLine: (hostName: string) => `${hostName} can see that your ID is confirmed, never your ID or the name on it.`,
  /** The one button of the box on the host's calendar (plans/122-book-on-the-calendar.md): it sends the request, with the card for a paid call. */
  send: "Request to book",
  /** For someone who is not signed in yet: straight to sign-up, and back to the same time (plans/147-sign-up-to-book.md). Someone who has an account gets the small line under it. The words are the phone apps' too. */
  signUp: WAY_WORDS.toBook,
  signIn: WAY_WORDS.signInLink,
  /** For someone who is signed in and has new terms to accept first (plans/91): the way to that one screen, and back to the same time. */
  termsFirst: "Accept the updated terms to request this call",
  /** The phone app's booking screen, until its own part of plan 122: for a paid call its button leads on to the card. */
  button: (paid: boolean) => (paid ? "Continue to card details" : "Request to book"),
  /** The line that opens the rest of what the tick box about the card stands for (`cardTermsMore`). */
  cardTermsTitle: "Card terms",
  /** The line that opens the points that are not in view at first (`pointsInView`). */
  fullDetails: "Full details",
  /** For a time the host kept for this person (plans/56-a-time-for-one-person.md): nothing is asked, the call is booked. */
  keptTitle: (hostName: string) => `Book the time ${hostName} kept for you`,
  keptPointsTitle: "What happens when you book this time",
  /** The website's one button for a kept time; and the phone app's, which leads on to the card for a paid call until its own part of plan 122. */
  keptSend: "Book this call",
  keptButton: (paid: boolean) => (paid ? "Continue to card details" : "Book this call"),
  /** In place of the promise and the button, when the person is already taken at the kept time by something of their own. */
  keptOwnTaken: `You already have a request or a call at that time, or within ${AFTER_CALL_MINUTES} minutes of it. You can book this time once that one is cancelled.`,
  keptOwnTakenLink: "See your calls and requests",
} as const;

/** Said in place of the host's cancelling rule when her time for free cancelling has already passed for the time asked for (plans/101, rule 4). */
export const cancelPassedWords = (hostName: string, kept: boolean) =>
  `This call starts sooner than ${hostName}'s time for free cancelling. So cancelling is free only until the price is held on your card, which happens right after ${kept ? "you book" : `${hostName} accepts`}. After that it costs the full booked price.`;

/**
 * The points a customer reads before sending the request: that it is a request, by when the
 * answer comes, what it keeps free, and, for a paid call, everything about the money.
 */
export function bookPoints(input: {
  hostName: string;
  totalCents: number;
  freeCancelMinutes: number;
  answerBy: Date;
  /** What can be said, before the host has answered, about until when a card that could not be held can be put right (`payByAtAsking` in rules.ts). */
  payBy: { kind: "day_before"; until: Date } | { kind: "a_day" } | { kind: "close" };
  /** The host's time for free cancelling has already passed for this start (plans/101, rule 4). Never for a free call, or a host whose rule is "until the start". */
  cancelPassed?: boolean;
  hostToo: boolean;
  kept?: boolean;
  /** With `kept`: the time is one the host proposed among others (plans/131). It is hers to give, but not kept for the person until they book. */
  proposed?: boolean;
}): Part[][] {
  const { hostName } = input;
  const total = formatMoney(input.totalCents);
  // `kept`: a time the host keeps for this person (plans/56, decision 7). The call is fixed as soon as the request is
  // sent (for a paid call: as soon as the card is saved), so nothing here speaks of waiting, of other people asking,
  // or of taking the request back.
  const points: Part[][] = input.kept
    ? [
        input.proposed ? [{ bold: "This time is not kept for you yet." }, ` Until your call is booked, someone else may take it.`] : [{ bold: "This time is kept for you." }, ` Nobody else can ask ${hostName} for it.`],
        [
          { bold: input.totalCents > 0 ? "Your call is booked as soon as your card is saved." : "Your call is booked as soon as you press the button." },
          input.proposed ? ` ${hostName} has already said yes to this time, so there is no waiting for an answer.` : ` ${hostName} has already said yes by keeping this time, so there is no waiting for an answer.`,
        ],
      ]
    : [
        // The button that leads here says "Reserve" (the founder, 14 December 2026), so this no longer says "not a reservation": it says what has to happen first.
        // ("Other people may ask for the same time, and Maya chooses." stood after it; the founder took it out the same day. The Terms, section 5.5, say it.)
        [{ bold: `${hostName} has to accept before the call is booked.` }],
        ["You will have an answer by ", { time: input.answerBy.toISOString() }, ". If there is none by then, the request ends by itself."],
        [`While you wait, this time is kept for this request in your own ${APP_NAME} calendar: you cannot ask for another call that overlaps it or starts in the ${AFTER_CALL_MINUTES} minutes after it.`],
      ];
  if (input.hostToo) points.push([{ bold: "You are a host too:" }, input.kept ? " nobody can book you during this call, and you can no longer accept requests for that time." : " while this request waits, and during the call, nobody can book you at this time."]);
  if (!input.kept) points.push(["You can cancel the request for free at any time before it is accepted."]);
  if (input.totalCents > 0) {
    // The card is tried 48 hours before the start, or at the host's yes when that comes later (`PAY` in rules.ts). Her 24
    // hours to answer begin when the card is saved, and that step may take `LIMITS.cardStepMinutes`. So "48 hours" alone is
    // said only when her last moment to answer, moved by that long, is still 48 hours before the start (the start is
    // `PAY.fixMs` after `payBy.until`). A time she keeps is booked when the card is saved: there the far kind is enough.
    const sure =
      input.payBy.kind === "day_before" &&
      (Boolean(input.kept) || input.payBy.until.getTime() + PAY.fixMs - input.answerBy.getTime() >= PAY.triedBeforeStartMs + LIMITS.cardStepMinutes * 60_000);
    const heldWhen = sure ? "48 hours before the call starts" : "48 hours before the call starts, or immediately if the call is sooner";
    const byItself = "You do not need to come back for the hold. ";
    points.push(
      // The one line in view, in the founder's words (14 December 2026): nothing is charged now, the money is held 48 hours
      // before the call, and the charge comes after it. Holding is not charging, and the line keeps the two apart.
      [{ bold: "Nothing is charged now." }, ` ${input.kept ? `${total} is` : `If ${hostName} accepts the call, ${total} is`} held on your card ${heldWhen}. You will be charged after the call.`],
      // What cancelling costs. While no money is held, cancelling costs nothing (`cancellationOutcome` in src/lib/payments/rules.ts):
      // so a customer who asks after her time for free cancelling is told exactly until when it is free.
      [input.cancelPassed ? cancelPassedWords(hostName, Boolean(input.kept)) : CANCEL_RULE[input.freeCancelMinutes]],
      [
        `After the call you are charged for the time ${hostName} was in the call during the booked time, never more than ${total}. `,
        { bold: "That includes time they spend waiting if you are late or do not join." },
        " If they are late, leave early or do not show up, you do not pay for that time.",
      ],
      // What "End call now" costs him (plans/51): part of the wording CARD_CONSENT_VERSION names.
      [END_NOW_RULE],
      input.payBy.kind === "day_before"
        ? [`${byItself}If your card cannot be held, we email you and you can fix it until `, { time: input.payBy.until.toISOString() }, ". After that an unpaid call is cancelled at no cost."]
        : [
            input.payBy.kind === "close"
              ? `${byItself}If your card cannot be held, we email you at once and you have 15 minutes to fix it on the call's page, and never past the start of the call.`
              : `${byItself}If your card cannot be held, we email you at once and you have 24 hours to fix it on the call's page, but no later than 1 hour before the call. If ${hostName} says yes close to the call, you have at least 15 minutes, but never past its start. The call's page shows until when.`,
            " After that an unpaid call is cancelled at no cost.",
          ],
    );
  } else points.push([CANCEL_RULE[0]]);
  return points;
}

/**
 * Which of `bookPoints` are in view from the start; the others are folded under "Full details", one press away. They
 * are given as places in that list, in the list's own order. Since 14 December 2026 (the founder: nobody should have to
 * read more than needed) one line is in view: for a paid call "Nothing is charged now." with when the money is held and
 * that the charge comes after the call, for a free call that cancelling is free. A time kept for the person keeps one more in view, the point that
 * the call is booked at once: there no host has to accept, so pressing the button is final. No point is left out.
 *
 * A cancelling rule that costs something is in view too, right after the line about the money (the founder, 14 December
 * 2026: "if Maya has a cancelling rule that is not free right before the call, we should show it, not tucked away"):
 * her rule of 1, 12 or 24 hours, and the words for a call that starts sooner than that time (`cancelPassed`). Only
 * "free any time before the call starts" stays folded.
 */
export function pointsInView(input: {
  totalCents: number;
  hostToo: boolean;
  kept?: boolean;
  /** With `kept`: a time out of a host's proposal (plans/131). */
  proposed?: boolean;
  freeCancelMinutes: number;
  cancelPassed?: boolean;
  /**
   * The person has asked for a call before, with this box: the money line ("Nothing is charged now. If … accepts
   * the call, $50.00 is held …") is then under "Full details" with the rest (the founder, 21 December 2026, on the
   * picture of that paragraph: "doesn't have to show up every single time. first time sure. but after the first
   * time I think it can be tucked away with the rest"). The cancelling rule stays in view: it is each host's own.
   */
  askedBefore?: boolean;
}): number[] {
  // Where the points about the money begin (for a free call: where the cancelling rule stands): after the opening
  // points (two for a kept time, three and "You can take the request back" otherwise) and the one for a host.
  const money = (input.kept ? 2 : 4) + (input.hostToo ? 1 : 0);
  // A time chosen out of a proposal shows the money line only (the founder, 15 December 2026, on the picture of the box
  // inside the message: "we can remove those parts too"): its message already says that she proposes the time, and
  // the button says "Book this call". "Your call is booked as soon as…" is under "Full details" there.
  const view = [...(input.kept && !input.proposed ? [1] : []), ...(input.askedBefore && input.totalCents > 0 ? [] : [money])];
  // The cancelling point stands right after the money line (see `bookPoints`).
  const costs = input.totalCents > 0 && (Boolean(input.cancelPassed) || input.freeCancelMinutes > 0);
  return costs ? [...view, money + 1] : view;
}

/**
 * The wording about the card, since "2026-12-h" (plans/121-saved-cards.md): there is no tick box. Under a card
 * that is typed stands one grey line, and the rest is under "Card terms" right above the button; pressing the
 * button is the agreement. **This is the wording CARD_CONSENT_VERSION (rules.ts) names:** change the version
 * whenever any of it changes. Whether a press under a short line covers what is folded is asked in
 * docs/for-the-lawyer.md (section 76).
 */
export const CARD_WORDS = {
  /** The heading over the card. */
  title: "Your card",
  /** Under a card typed now, in view (decision 3b): pressing the button does not by itself tell a person that the card is kept. */
  savedLine: "Your card is saved for your next calls.",
  /** Beside a saved card: the way to the others, and to a new one. */
  change: "Change",
  useNew: "Use a new card",
  expired: "expired",
  /** With `MAX_SAVED_CARDS` in the list no new card is typed: one is removed first. (So what the page says of a typed card is always true: it is saved.) */
  full: `You have ${MAX_SAVED_CARDS} saved cards. To use a new one, remove a card first.`,
  yourCards: "Your cards",
} as const;

/**
 * What stands under "Card terms". `how`: the button whose press is the agreement, and the card it is given for:
 * one typed now (`"new"`), or a saved card by its name ("Visa ending 4242"). Without `how` it is the part for the
 * phone app's tick box (`cardTermsWords`), which says the first and the last sentence itself.
 */
export function cardTermsMore(totalCents: number, kept = false, how: { button: string; card: "new" | { label: string } } | null = null): string {
  const total = formatMoney(totalCents);
  const ifAccepted = kept ? "" : ", if your request is accepted,";
  const held = `${kept ? "Up" : "If your request is accepted, up"} to ${total} is held on your card while you are not present. If you ask for more time during the call, the price of that extra time is held on the same card and charged in the same way.`;
  const remove = 'You can remove the card at any time under "Your cards" in your account.';
  if (!how) return `${held} ${remove}`;
  const allow =
    how.card === "new"
      ? `By pressing "${how.button}" you allow ${APP_NAME} to save this card for your future calls and${ifAccepted} to charge up to ${total} after the call.`
      : `By pressing "${how.button}" you allow ${APP_NAME}${ifAccepted} to charge your ${how.card.label} up to ${total} after the call.`;
  return `${allow} ${held} ${remove} Where you have a 14-day right to cancel (United Kingdom and Europe), you ask for the call as booked and know that the right ends once the call has taken place.`;
}

/**
 * The words beside the tick box of the phone app's booking screen, until the app has its own part of
 * plans/121-saved-cards.md: what that screen shows must be true, and a card typed there is saved too.
 * Part of the wording CARD_CONSENT_VERSION names.
 */
export function cardTermsWords(totalCents: number, kept = false): string {
  // A time the host keeps for the person is booked when the card is saved: nothing waits to be accepted, and the words do not say so.
  return `I allow ${APP_NAME} to save this card for my future calls and${kept ? "" : ", if my request is accepted,"} to charge up to ${formatMoney(totalCents)} after the call. Where I have a 14-day right to cancel (United Kingdom and Europe), I ask for the call as booked and know that the right ends once the call has taken place.`;
}

/** Shown in place of the summary when the customer must pass the identity check first. */
export const CONFIRM_ID_FIRST = {
  title: "One thing first",
  words: (reason: "free" | "host", hostName: string) =>
    `${reason === "free" ? "Before your first free call, please confirm who you are" : `${hostName} only takes calls from people who have confirmed their ID. Please confirm who you are`}: a photo of your ID and a selfie on Stripe's own pages. We never keep the photos. It takes a couple of minutes and is needed once.`,
  small: (hostName: string) => `${hostName} will see only that your ID is confirmed, never your ID or the name on it.`,
  button: "Confirm who I am",
} as const;
