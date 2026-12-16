/**
 * The sentences about a time a host keeps for one person (plans/56-a-time-for-one-person.md): the
 * section on her calendar page, what she is told when a time cannot be kept, the two messages
 * to the person, and the box on her page. The booking page's own sentences for a kept time are
 * with the rest of that page's, in book-words.ts.
 */
import { KEPT, lengthWords, PROPOSAL_HOURS } from "./rules";

export const KEPT_WORDS = {
  // --- The host's calendar page
  title: "A time for one person",
  words:
    "Keep a time for someone who has been your customer in a call. It is for one date only and does not repeat every week. Nobody else can ask you for that time, and they can book it without waiting for your answer: by keeping it you have already said yes. They pay your usual price. Your weekly hours and your time off do not limit a time you keep.",
  noPeople: "There is nobody you can keep a time for right now. You can keep one for someone who has been your customer in a call, while the two of you can still book with each other.",
  person: "For",
  /** One person to choose; `lastCall` is the day of their last call, in her calendar's time zone. It tells two people with one name apart. */
  personLine: (name: string, lastCall: string) => `${name} (last call ${lastCall})`,
  /** The first line of the list of people: nobody is chosen until she chooses (plans/97-keep-a-time-on-a-calendar.md). */
  choose: "Choose a person",
  /** The card of the person chosen: how often the two have talked, and when last (in her calendar's time zone). */
  cardLine: (calls: number, lastCall: string) => `${calls} ${calls === 1 ? "call" : "calls"} with you · last call ${lastCall}`,
  noCard: "Nothing can be shown about this person right now.",
  /** The press never reached the server, or its answer never came. */
  notSent: "That could not be sent. Check your connection, look at the list of times you are keeping, and try again if it is not there.",
  /** Over the calendar she chooses the time on. */
  gridHow: "Press a time on the calendar to put the call there. With a mouse you can drag it to another time or day. Or type the day and time under the calendar.",
  /** The same in the phone apps, where a drag scrolls the screen. */
  gridHowPhone: "Tap a time on the calendar to put the call there, or choose the day and time under the calendar.",
  // ("You are taken" read oddly: the founder, 15 December 2026.)
  keyTaken: "Busy",
  keyShut: "Too soon, or too far ahead",
  keyBlock: "The time you are choosing",
  /** On the calendar of "Propose another time" (plans/102): the times of requests that still wait for her answer. */
  keyAsked: "Asked for, not answered yet",
  /** What is chosen, in words, under the calendar. */
  chosen: (day: string, clock: string, length: string) => `${day}, ${clock}, for ${length}.`,
  start: (timeZone: string) => `Start (${timeZone.replace(/_/g, " ")})`,
  length: "Length",
  keep: "Keep this time",
  listTitle: "Times you are keeping",
  /** One line of that list; `when` is in her calendar's time zone. */
  line: (when: string, minutes: number, name: string) => `${when}, ${lengthWords(minutes)}, for ${name}`,
  remove: "Remove",
  kept: "That time is now kept, and the person was told.",
  removed: "That time is no longer kept.",

  // --- Why a time cannot be kept, or removed
  notYourself: "You cannot keep a time for yourself.",
  notThisPerson: "You can keep a time only for someone who has been your customer in a call, and only while the two of you can still book with each other.",
  noStart: "Enter the day and time the call starts.",
  cannotBeBooked: "You cannot be booked right now, so a time cannot be kept. Check that your page is approved and not hidden, that you have weekly hours, and that your payout account is ready if you charge for calls.",
  notALength: "Choose one of the call lengths you offer.",
  /** (plans/101-booking-on-short-notice.md, rule 6: the same 10 minutes for a paid and a free call.) */
  tooSoon: (minutes: number) => `That is too soon for the time to be booked. A time you keep must start at least ${minutes} minutes from now.`,
  /** The same rule, said under the section's words before anything is pressed (plans/61-walk-findings.md). */
  soonest: (minutes: number) => `A time you keep must start at least ${minutes} minutes from now.`,
  tooFar: `A time can be kept up to ${KEPT.daysAhead} days ahead.`,
  taken: "You are already taken at that time: by a call, your break after one, a request of your own, or another time you are keeping.",
  tooMany: `You are already keeping ${KEPT.perHost} times. Remove one first.`,
  tooManyForOne: (name: string) => `You are already keeping ${KEPT.perPerson} times for ${name}. Remove one first.`,
  notThere: "That kept time can no longer be removed: it was booked or removed already, or its start has passed.",

  // --- The messages to the person (a message under "Messages" and an email with the same words). `when` is in the person's own time zone.
  keptSubject: (hostName: string) => `${hostName} has kept a time for you`,
  keptText: (hostName: string, when: string, minutes: number) =>
    `${hostName} has kept a time for a call with you: ${when}, for ${lengthWords(minutes)}.\n\nNobody else can ask ${hostName} for this time. When you book it, the call is fixed at once, without waiting for an answer, at ${hostName}'s usual price. Open the link to see the details and book it.`,
  removedSubject: (hostName: string) => `${hostName} is no longer keeping a time for you`,
  removedText: (hostName: string, when: string, minutes: number) => `${hostName} is no longer keeping ${when} (${lengthWords(minutes)}) for you. Nothing was booked.`,

  // --- "Propose another time" on a waiting request (plans/69-home-page-in-order.md, decision 4): a kept time that
  // expires, made from the request, which ends in the same step. Why one cannot be proposed, and the one message.
  proposeNotWaiting: "This request is no longer waiting for an answer. Nothing was proposed, and no time is kept.",
  proposeNotNow: "A request for a call right now cannot be given another time. Accept or decline it.",
  proposeSameStart: "That is the time they asked for. Accept the request.",
  proposeNotActive: "Your host profile is not active, so you cannot propose a time.",
  proposeNoLonger: "A time can no longer be proposed for this request.",
  proposeLengthGone: (minutes: number) => `You no longer offer calls of ${lengthWords(minutes)}, so a time cannot be proposed for this request.`,
  /** `oldWhen`, `when` and `until` are in the person's own time zone. */
  proposedSubject: (hostName: string) => `${hostName} has proposed another time`,
  // `cardStays`: the old request's card is one the person keeps in their account (plans/121-saved-cards.md), so nothing is said to be removed.
  proposedText: (hostName: string, oldWhen: string, when: string, minutes: number, until: string, cardStays = false) =>
    `${hostName} cannot do ${oldWhen}, and has kept another time for you instead: ${when}, for ${lengthWords(minutes)}. It is kept for you until ${until}.\n\nYour request for ${oldWhen} has ended. Nothing was held or charged for it${cardStays ? "" : ", and any card details saved for it are removed"}. When you book the new time, the call is fixed at once, without waiting for an answer, at ${hostName}'s usual price. Open the link to see the details and book it. If the new time does not suit you, you can ask ${hostName} for a different one.`,
  /** Said to the host in the small form, before she proposes. */
  proposeHint: `Their request for this time ends at once, and they are told. The time you choose is kept for them for up to ${PROPOSAL_HOURS} hours: if they book it, the call is fixed without another step from you.`,

  // --- The box on the host's page, for the person
  boxTitle: (hostName: string) => `${hostName} has kept a time for you`,
  boxWords: (hostName: string) => `Nobody else can ask for it. When you book it, the call is fixed at once: ${hostName} has already said yes.`,
  book: "Book this time",
  /** Under a proposed time, before the moment it expires (the page writes that moment in the reader's own time zone, and a full stop after it). */
  boxUntil: "Kept for you until ",
} as const;
