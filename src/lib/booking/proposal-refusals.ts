/**
 * What the server refuses with when someone proposes other times, answers a proposal or moves a booked call
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3p; the area "proposal-refusals").
 *
 * An area of its own, said by the server only: the phone apps do not carry it, they show what the server answers.
 * A host and a customer both meet these: either of a call's two people proposes, and the other one chooses.
 *
 * Three of them are also shown where nothing was refused: a page that finds the call can no longer be moved
 * (`notMovable`, `tooLate`), and the box under a time that was taken meanwhile (`startGone`). They are read from
 * here, so each stands once.
 *
 * Not here: what proposing on a WAITING REQUEST is refused with because of the request, her calendar or her account
 * ("This request is no longer waiting for an answer. …"). Those are the sentences of a kept time, of her requests
 * and of the ID check (`KEPT_WORDS`, `WAITING_WORDS`, `HOST_NOTE_WORDS`, `HOST_ID_WORDS`, `INVITE_WORDS`): each is
 * moved with its own screen, and is thrown from src/lib/booking/proposals.ts as it is until then.
 *
 * Sentences only. The numbers in them are the rules' (`PROPOSAL`, ./proposal-rules.ts), put in where one is thrown.
 */
export const PROPOSAL_REFUSALS = {
  // --- Proposing
  /** `most`: how many added times one proposal can hold. */
  tooManyStretches: "A proposal can hold up to {most, plural, one {# added time} other {# added times}}. Remove some and send again.",
  /** A host sent times of which the person could choose none. */
  nothingToChoose: "There is no time they could choose. Add a time and send again.",
  /** A customer marked times for a booked call, and its host is taken at each of them. */
  hostTaken: "{host} is taken at every time you marked. Mark another time and send again.",
  /** The same where her name cannot be read. */
  hostTakenNameless: "The host is taken at every time you marked. Mark another time and send again.",
  /** A customer sent no time that is long enough for the call. */
  needOne: "Mark at least one time you are free, {minutes, plural, one {# minute} other {# minutes}} or longer.",
  zoneChanged: "The time zone changed while this page was open. Nothing was sent. Please mark the times again.",
  /** A step that failed for a reason nobody can name. */
  notSent: "That did not go through. Nothing was sent. Please try again.",

  // --- Answering
  notOpen: "This proposal can no longer be answered.",

  // --- Moving a booked call, for the one who proposes and the one who chooses
  notMovable: "This call can no longer be moved.",
  /** `hours`: how long before its start a call can still be moved. */
  tooLate: "A call can be moved until {hours, plural, one {# hour} other {# hours}} before it starts.",
  startGone: "That time is no longer free. Choose another one.",
  moneyBusy: "The card for this call is being checked right now. Nothing was changed. Please try again in a few minutes.",
  cardFirstMine: "Confirm your card for this call first. Then you can move it.",
  cardFirstTheirs: "The card for this call has to be confirmed first. Then the call can be moved.",
  tooFarForCard: "This call cannot be moved that far ahead. Choose a nearer time.",
} as const;

export type ProposalRefusals = typeof PROPOSAL_REFUSALS;
