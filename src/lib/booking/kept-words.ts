/**
 * The sentences about a time a host keeps for one person (plans/56-a-time-for-one-person.md): the
 * section on her calendar page, what she is told when a time cannot be kept, the two messages
 * to the person, and the box on her page. The booking page's own sentences for a kept time are
 * with the rest of that page's, in book-words.ts.
 */
import { KEPT, lengthWords } from "./rules";

export const KEPT_WORDS = {
  // --- The host's calendar page
  title: "A time for one person",
  words:
    "Keep a time for someone who has been your customer in a call. Nobody else can ask you for that time, and they can book it without waiting for your answer: by keeping it you have already said yes. They pay your usual price. Your weekly hours and your time off do not limit a time you keep.",
  noPeople: "There is nobody you can keep a time for right now. You can keep one for someone who has been your customer in a call, while the two of you can still book with each other.",
  person: "For",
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
  tooSoon: (hours: number, paid: boolean) =>
    // (The rule takes a paid start exactly that many hours ahead, and a free one only later than that.)
    `That is too soon for the time to be booked${paid ? " and paid for" : ""}. A time you keep must start ${paid ? "at least" : "more than"} ${hours} hours from now.`,
  /** The same rule, said under the section's words before anything is pressed (plans/61-walk-findings.md). */
  soonest: (hours: number, paid: boolean) => `A time you keep must start ${paid ? "at least" : "more than"} ${hours} hours from now.`,
  tooFar: `A time can be kept at most ${KEPT.daysAhead} days ahead.`,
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

  // --- The box on the host's page, for the person
  boxTitle: (hostName: string) => `${hostName} has kept a time for you`,
  boxWords: (hostName: string) => `Nobody else can ask for it. When you book it, the call is fixed at once: ${hostName} has already said yes.`,
  book: "Book this time",
} as const;
