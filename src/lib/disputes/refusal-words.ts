/**
 * What a host's press on a bank dispute's page or on a take-back's page is refused with, as sentences of two
 * areas (plans/171-the-app-in-your-language/04-everything-else.md, piece 4h):
 *
 * - "dispute-refusals" (`DISPUTE_REFUSALS`): why "Fight it" or "Give the money back" was not saved
 *   (./choose.ts);
 * - "owed-refusals" (`OWED_REFUSALS`): why "I think this is wrong" was not taken (`objectToDebt` in
 *   ./takeback.ts).
 *
 * Each is thrown as a `ChoiceError` or a `DebtError` made from its entry here, so that whoever catches it can say
 * it in the reader's language (`refusalSaid`; `refuseWith` at the phone apps' door), and can tell WHICH refusal
 * it caught by its sentence, never by its English text (`isRefusal`).
 *
 * Areas of their own: only areas so named are looked in for a refusal's sentence, and the phone apps do not carry
 * them. Only the server says them.
 *
 * Not here, on purpose: what only the founder is refused with (answering an objection, settling a take-back,
 * counting a reversal made by hand), which stays English in ./takeback.ts; and "Something went wrong. Nothing was
 * changed. Please try again.", which stands in the area "request-refusals".
 *
 * Sentences only, and no imports.
 */
export const DISPUTE_REFUSALS = {
  /** The press named neither of the two choices. */
  chooseOne: "Choose one of the two.",
  /** No such dispute, or another host's: the same answer. */
  notFound: "Dispute not found.",
  alreadyChosen: "This has already been chosen. The first choice stands.",
  nothingToChoose: "There is nothing to choose here any more: the time to choose is over, or the bank is no longer waiting for an answer.",
} as const;
export type DisputeRefusals = typeof DISPUTE_REFUSALS;

export const OWED_REFUSALS = {
  tooShort: "Please say in a sentence or two why you think this is wrong.",
  tooLong: "Please keep it under 2,000 characters.",
  /** No such take-back, another host's, or one of another dispute's page: the same answer. */
  notYours: "This is not one of your take-backs.",
  alreadyObjected: "We already have your objection. Nothing is taken until we have answered you.",
  alreadyAnswered: "We have answered your objection. If you still think this is wrong, please write to us.",
  noLonger: "This can no longer be objected to here. Please write to us.",
} as const;
export type OwedRefusals = typeof OWED_REFUSALS;
