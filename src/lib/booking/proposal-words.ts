/**
 * The sentences of "Propose another time" with every time that works (plans/131-propose-all-free-times.md): the
 * host's form on a waiting request, the page on which the person chooses, and the messages. Few words: the calendar
 * shows the rest (the founder, 13 December 2026: users should not have to read extra text).
 */
import { INVITE, PROPOSAL } from "./proposal-rules";

/**
 * The invitation (plans/155-away-pause-invitation-and-note.md, part 2): a host offers her free times to a person
 * whose request to her ended without a call. Everything else it says is the proposal's own (`PROPOSAL_WORDS`).
 */
export const INVITE_WORDS = {
  /** On the host's requests page, over the people she can invite. */
  listTitle: "Earlier requests",
  /** Before the time the person had asked for. */
  askedFor: "Asked for ",
  button: "Invite",
  /** The title of the form's box (website) and screen (apps). */
  boxTitle: (name: string) => `Invite ${name}`,
  /** Under "Send to …". */
  hint: `They have ${PROPOSAL.answerHours} hours to choose a time, and the call is then booked without another step from you.`,
  sent: "Sent. They were told which times they can choose from.",
  notInvitable: "This person can no longer be invited.",
  tooMany: `You can have ${INVITE.openAtMost} invitations open at a time. Wait for an answer, or take one back.`,
  // --- To the person: the message's one line, the page's title, and the row on the home page
  sentSubject: (hostName: string, minutes: number) => `${hostName} invites you to a ${minutes}-minute call`,
  chooseTitle: (hostName: string, minutes: number) => `${hostName} invites you to a ${minutes}-minute call:`,
  homeLine: "Invites you to a call.",
  homeButton: "Choose a time",
  /** In the apps, on the ended request the invitation is for. */
  theirs: (hostName: string) => `${hostName} invites you to a call.`,
} as const;

export const PROPOSAL_WORDS = {
  // --- The host's form on a waiting request
  /** The form's title, in its box on the website and on its own screen in the apps (plans/156-propose-in-its-own-box.md). */
  boxTitle: (name: string) => `Propose another time to ${name}`,
  /** The box's own way out, on the website. Nothing she marked is lost by it: it is there when she opens the box again. */
  boxClose: "Close",
  /**
   * What "Send" offers by itself, and on which clock the times are. Not on show since 21 December 2026 (the founder:
   * "seems unnecessary"): the time zone stands beside the month and the key says the rest. Still read to someone who
   * cannot see the calendar, shown where the calendar is not drawn (no script), and sent to phone apps installed
   * before that day, which show it.
   */
  included: (zone: string) => `Your open hours are already included. Times are in your calendar's time zone, ${zone}.`,
  /** Only for phone apps installed before 21 December 2026, which show this sentence over the calendar. The line under the calendar says it now (`noExtra`). */
  howTouch: "Tap the calendar to add another hour, for this person only.",
  /** The typed way to add a time was removed on 16 December 2026 (the founder). These words still go to phone apps installed before that, which show it and refuse a page without them. */
  typedLegend: "Or type a time to add:",
  typedDay: "Day",
  typedFrom: "From",
  typedTo: "To",
  typedAdd: "Add",
  typedWrong: (minutes: number) => `Choose a day you can still be booked on, and a start and an end at least ${minutes} minutes apart.`,
  /**
   * The key, over the calendar: two short names (the founder, 21 December 2026: "maybe just 'My open hours' and
   * 'time made just for …'"; the words are mine). "Extra" says both that it comes on top of her open hours and that
   * it is for this person only. How a time is added is said under the calendar, while none is added (`noExtra`).
   */
  keyOpen: "Your open hours",
  keyExtra: (name: string) => `Extra time for ${name}`,
  /** Under the calendar: one line for each extra time, with a button that takes it out again. */
  extraLine: (day: string, from: string, to: string) => `${day}, ${from} to ${to}`,
  remove: "Remove",
  /** In the place of the lines, while nothing is added: how a time is added, with a mouse and with a finger. */
  noExtra: "Drag on the calendar to add extra time.",
  noExtraTouch: "Tap the calendar to add extra time.",
  send: (name: string) => `Send to ${name}`,
  /** Said to the host before she sends. */
  // Short (21 December 2026), with both things that follow at once: the request ends, and their choice books the call.
  hint: `This ends their request. They have ${PROPOSAL.answerHours} hours to choose a time; it is then booked without asking you again.`,
  sent: "Sent. Their request for the old time has ended, and they were told which times they can choose from.",
  tooManyStretches: `A proposal can hold up to ${PROPOSAL.stretchesAtMost} added times. Remove some and send again.`,
  nothingToChoose: "There is no time they could choose. Add a time and send again.",

  // --- The message to the person: one line and the day to choose by (the founder, 15 December 2026: "this text … is way
  // too long. Instead, maybe just 'Maya proposes another time for your 30 minutes call:' then the calendar"). The
  // calendar is behind the message's link. `until` is in the person's own time zone.
  sentSubject: (hostName: string, minutes: number) => `${hostName} proposes another time for your ${minutes}-minute call`,
  sentText: (until: string) => `Choose by ${until}.`,

  // --- The page of one proposal: the same line, and the calendar right under it
  chooseTitle: (hostName: string, minutes: number) => `${hostName} proposes another time for your ${minutes}-minute call:`,
  /** Before the moment the time to answer ends (the page writes that moment in the reader's own time zone, and a full stop after it). */
  chooseUntil: "Choose by ",
  chooseSend: "Choose this time",
  noStarts: (hostName: string) => `None of the proposed times is free any more. You can ask ${hostName} for another time on their page.`,
  /** She cannot be booked at all right now (her page is closed, hidden or paused): no invitation to ask her again. */
  notTaking: (hostName: string) => `${hostName} is not taking calls right now.`,
  none: "None of these work",
  noneDone: "Answered: none of the times work. Nothing was booked.",
  hostPage: (hostName: string) => `${hostName}'s page`,
  /** After a time was chosen: these words, the call's time after them, and a link to the call. */
  chose: "You booked ",
  seeCall: "See your call",
  /** How a proposal that can no longer be answered reads, for the one who would have chosen. */
  over: {
    chosen: "A time was chosen, and the call is booked.",
    none: "You said none of these times work. Nothing was booked.",
    taken_back: (other: string) => `${other} took back the proposed times. Nothing was booked.`,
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

/**
 * The same for a call that is already booked (part 2): either of its two people proposes, the other one chooses, and
 * the call moves. Until then the call stays as it is, and every sentence that ends without a move says so.
 */
export const MOVE_WORDS = {
  // --- On the call's page
  button: "Propose another time",
  mine: (other: string) => `You proposed other times. ${other} can choose until `,
  mineSee: "See it",
  theirs: (other: string) => `${other} proposes another time for this call.`,
  theirsChoose: "Choose a time",
  /** In the apps, on the request its host answered with other times (part 3): the way to the times. */
  theirsRequest: (hostName: string) => `${hostName} proposes another time.`,

  // --- The page on which a person proposes
  title: (other: string) => `Propose another time for your call with ${other}`,
  /** Before the call's time as it is now. */
  nowAt: "The call is now at ",
  /** Under it; `other` can choose until the moment the page writes after these words. */
  // Only the deadline (21 December 2026): that the call stays as it is stands once, under the button.
  staysUntil: (other: string) => `${other} can choose until `,
  back: "Back to the call",
  /** The customer's form: what is green, and how to mark. A host's form says what part 1's says. */
  /** Not on show since 21 December 2026, as the host's (`PROPOSAL_WORDS.included`): read aloud, shown without script, and sent to older phone apps. */
  included: (hostName: string, zone: string) => `Green is when ${hostName} is usually open. Times are in your time zone, ${zone}.`,
  /** Only for phone apps installed before 21 December 2026. */
  howTouch: "Tap the calendar to mark an hour you are free.",
  keyOpen: (hostName: string) => `${hostName}'s open hours`,
  keyExtra: "When you are free",
  noExtra: "Drag on the calendar to mark when you are free.",
  noExtraTouch: "Tap the calendar to mark when you are free.",
  typedWrong: (minutes: number) => `Choose a day the call can still be moved to, and a start and an end at least ${minutes} minutes apart.`,
  hintHost: (name: string) => `The call stays as it is until ${name} chooses a time.`,
  hintCustomer: (hostName: string) => `The call stays as it is until ${hostName} chooses one of your times.`,
  sent: (name: string) => `Sent. The call stays as it is until ${name} chooses a time.`,
  needOne: (minutes: number) => `Mark at least one time you are free, ${minutes} minutes or longer.`,
  nothingToChoose: (hostName: string) => `${hostName} is taken at every time you marked. Mark another time and send again.`,
  zoneChanged: "The time zone changed while this page was open. Nothing was sent. Please mark the times again.",
  notSent: "That did not go through. Nothing was sent. Please try again.",

  // --- Refusals, for the one who proposes and the one who chooses
  notMovable: "This call can no longer be moved.",
  tooLate: `A call can be moved until ${PROPOSAL.lastBeforeCallHours} hours before it starts.`,
  startGone: "That time is no longer free. Choose another one.",
  moneyBusy: "The card for this call is being checked right now. Nothing was changed. Please try again in a few minutes.",
  cardFirstMine: "Confirm your card for this call first. Then you can move it.",
  cardFirstTheirs: "The card for this call has to be confirmed first. Then the call can be moved.",
  tooFarForCard: "This call cannot be moved that far ahead. Choose a nearer time.",

  // --- The one who chooses
  /** Above the times, for the one who chooses: these words, the call's time as it is now, a full stop, and the second sentence. */
  chooserNow: "Your call is now at ",
  chooserStays: "It stays there unless you choose another time.",
  /** Under the chosen time: these words, the new time, a full stop. */
  boxLine: "The call moves to ",
  boxSame: "Everything else stays the same.",
  noStarts: "None of the proposed times is free any more.",
  /** After a time was chosen: these words, the new time, and a link to the call. */
  chose: "The call moved to ",
  seeCall: "See your call",
  over: {
    chosen: "A time was chosen, and the call moved.",
    none: "You said none of these times work. Your call stays as it is.",
    taken_back: (other: string) => `${other} took back the proposed times. Your call stays as it is.`,
    ran_out: "The time to choose has passed. Your call stays as it is.",
    replaced: "These times can no longer be chosen.",
  },
  sentOver: {
    chosen: (other: string) => `${other} chose a time, and the call moved.`,
    none: (other: string) => `${other} answered that none of the times work. Your call stays as it is.`,
    taken_back: "You took this proposal back. Your call stays as it is.",
    ran_out: (other: string) => `${other} did not choose in time. Your call stays as it is.`,
    replaced: () => "These times can no longer be chosen.",
  },
  noneDone: "Answered: none of the times work. Your call stays as it is.",
  takenBackDone: "Taken back. Your call stays as it is.",

  // --- The messages. Every moment is written in the reader's own time zone.
  sentText: (until: string, now: string) => `Choose by ${until}. Until you choose, the call stays at ${now}.`,
  movedSubject: (other: string, when: string) => `Your call with ${other} moved to ${when}`,
  /** `heldAmount`: for the customer, when the card hold of the old time is let go. */
  movedText: (was: string, heldAmount: string | null) =>
    `It was at ${was}. Everything else stays the same.${heldAmount ? ` Your bank may show the earlier ${heldAmount} as pending for a few days. It will not be charged. ${heldAmount} is held again 2 days before the new time.` : ""}`,
  noneText: (other: string) => `${other} answered that none of the times you proposed work. Your call stays as it is.`,
  takenBackText: (other: string) => `${other} took back the times proposed for your call. Your call stays as it is.`,
  ranOutSubject: (other: string) => `${other} did not choose another time`,
  ranOutText: (other: string, when: string) => `${other} did not choose one of the times you proposed. Your call stays at ${when}.`,
} as const;
