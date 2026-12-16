/**
 * The sentences of "Propose another time" with every time that works (plans/131-propose-all-free-times.md): the
 * host's form on a waiting request, the page on which the person chooses, and the messages. Few words: the calendar
 * shows the rest (the founder, 13 December 2026: users should not have to read extra text).
 */
import { PROPOSAL } from "./proposal-rules";
import { lengthWords } from "./rules";

export const PROPOSAL_WORDS = {
  // --- The host's form on a waiting request
  /** Over the calendar: what is already in, and how to add. */
  /** Said to everyone, also to someone who cannot see the calendar: what "Send" offers by itself, and on which clock the times are. */
  included: (zone: string) => `Your open hours are already included. Times are in your calendar's time zone, ${zone}.`,
  how: "Drag on the calendar to add other times, for this person only.",
  /** The same where a finger is used: a drag scrolls the page there. */
  howTouch: "Tap the calendar to add another hour, for this person only.",
  /** The same by typing, for a keyboard and for an exact time. */
  typedLegend: "Or type a time to add:",
  typedDay: "Day",
  typedFrom: "From",
  typedTo: "To",
  typedAdd: "Add",
  typedWrong: (minutes: number) => `Choose a day you can still be booked on, and a start and an end at least ${minutes} minutes apart.`,
  keyOpen: "Your open hours",
  keyExtra: "Added for this person",
  /** Under the calendar: one line for each extra time, with a button that takes it out again. */
  extraLine: (day: string, from: string, to: string) => `${day}, ${from} to ${to}`,
  remove: "Remove",
  noExtra: "No other times added.",
  send: (name: string) => `Send to ${name}`,
  /** Said to the host before she sends. */
  hint: `Their request for this time ends at once. They have ${PROPOSAL.answerHours} hours to choose a time, and the call is then booked without another step from you.`,
  sent: "Sent. Their request for the old time has ended, and they were told which times they can choose from.",
  tooManyStretches: `A proposal can hold up to ${PROPOSAL.stretchesAtMost} added times. Remove some and send again.`,
  nothingToChoose: "There is no time they could choose: you have no open hours ahead, and no added time is long enough for the call. Add a time and send again.",

  // --- The message to the person. `oldWhen` and `until` are in the person's own time zone.
  sentSubject: (hostName: string) => `${hostName} proposed other times for your call`,
  // `cardStays`: the old request's card is one the person keeps in their account (plans/121-saved-cards.md), so nothing is said to be removed.
  sentText: (hostName: string, oldWhen: string, minutes: number, until: string, cardStays: boolean) =>
    `${hostName} cannot do ${oldWhen}, and proposed other times for your call of ${lengthWords(minutes)}. Open the link and choose one by ${until}. The call is booked as soon as you choose: ${hostName} has already said yes to these times.\n\nThe times are not kept for you, so one may be taken by someone else before you choose.\n\nYour request for ${oldWhen} has ended. Nothing was held or charged for it${cardStays ? "" : ", and any card details saved for it are removed"}.`,

  // --- The page of one proposal
  chooseTitle: (hostName: string) => `${hostName} proposed other times`,
  /** Before the moment the time to answer ends (the page writes that moment in the reader's own time zone, and a full stop after it). */
  chooseUntil: "Choose a time by ",
  markedLabel: "Offered to you only",
  chooseSend: "Choose this time",
  noStarts: (hostName: string) => `None of the proposed times is free any more. You can ask ${hostName} for another time on their page.`,
  none: "None of these work",
  noneDone: "Answered: none of the times work. Nothing was booked.",
  hostPage: (hostName: string) => `${hostName}'s page`,
  /** How a proposal that can no longer be answered reads, for the one who would have chosen. */
  over: {
    chosen: "A time was chosen, and the call is booked.",
    none: "You answered that none of the times work. Nothing was booked.",
    taken_back: (other: string) => `${other} took the proposal back. Nothing was booked.`,
    ran_out: "The time to choose has passed. Nothing was booked.",
  },
  /** The same proposal, for the one who sent it. */
  sentTitle: (other: string) => `Times you proposed to ${other}`,
  sentOpen: (other: string) => `${other} can choose a time until `,
  sentOver: {
    chosen: (other: string) => `${other} chose a time, and the call is booked.`,
    none: (other: string) => `${other} answered that none of the times work. Nothing was booked.`,
    taken_back: "You took this proposal back. Nothing was booked.",
    ran_out: (other: string) => `${other} did not choose in time. Nothing was booked.`,
  },
  /** On the host's requests page: the proposals she sent that still wait for the person's choice. */
  listTitle: "Times you proposed",
  listLine: (name: string) => `${name} can choose until `,
  listOpen: "Open",
  takeBack: "Take back",
  takenBackDone: "Taken back. Nothing was booked.",
  notOpen: "This proposal can no longer be answered.",

  // --- The messages after an answer without a time
  noneSubject: (other: string) => `${other}: none of the proposed times work`,
  noneText: (other: string) => `${other} answered that none of the times you proposed work. Nothing was booked.`,
  takenBackSubject: (other: string) => `${other} took back the proposed times`,
  takenBackText: (other: string) => `${other} took back the times proposed for your call. Nothing was booked. You can ask for another time on their page.`,
} as const;
