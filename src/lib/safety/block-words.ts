/**
 * The sentences about blocking someone, kept in one place so that the website and the phone app
 * say the same (plans/45-phone-apps/07-a-hosts-requests.md). They are said to a host about a customer and
 * to a customer about a host alike, so none of them says who asks whom for a call (plans/61-walk-findings.md).
 */
const DONE = "Blocked. You will have no more calls with each other, and any requests or future calls between you have ended.";
const notCancelled = (calls: number) =>
  `Blocked. ${calls} future ${calls === 1 ? "call" : "calls"} between you could not be cancelled just now; please cancel ${calls === 1 ? "it" : "them"} from your calls page, or try again in a minute.`;
/** Calls the blocker had booked himself that were past their free time (plans/143): said after the block, with the number. */
const chargedLate = (calls: number) =>
  calls === 1 ? "One call was cancelled after its free cancellation time, so it is charged in full." : `${calls} calls were cancelled after their free cancellation time, so they are charged in full.`;

export const BLOCK_WORDS = {
  label: (name: string) => `Block ${name}`,
  /** Over the website's box that asks before it blocks (plans/143). */
  title: (name: string) => `Block ${name}?`,
  /**
   * The phone app asks once more before it blocks. Only where the other person cannot be named (a request whose
   * details are withheld): everywhere else the question is the full sentence, `END_WORDS.blockWhat`.
   */
  // (The name comes first: where there is none to show, the sentence then starts "This person and you ...".)
  sure: (name: string) => `${name} and you will have no more calls with each other, and any requests or future calls between you end.`,
  yes: "Block",
  no: "Not now",
  done: DONE,
  notCancelled,
  /** What is said after a block, from what it did: one place, so that every page and screen says the same. */
  after: (did: { callsNotCancelled: number; callsChargedLate: number }) => {
    const first = did.callsNotCancelled > 0 ? notCancelled(did.callsNotCancelled) : DONE;
    return did.callsChargedLate > 0 ? `${first} ${chargedLate(did.callsChargedLate)}` : first;
  },
  wrong: "Something went wrong. Please try again.",
} as const;
