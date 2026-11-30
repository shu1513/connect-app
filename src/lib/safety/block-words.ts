/**
 * The sentences about blocking someone, kept in one place so that the website and the phone app
 * say the same (plans/45-phone-apps/07-a-hosts-requests.md). They are said to a host about a customer and
 * to a customer about a host alike, so none of them says who asks whom for a call (plans/61-walk-findings.md).
 */
export const BLOCK_WORDS = {
  label: (name: string) => `Block ${name}`,
  /** What blocking does, said before it is done. */
  what: (name: string) => `Block ${name}: no more calls between you`,
  /** The phone app asks once more before it blocks. */
  // (The name comes first: where there is none to show, the sentence then starts "This person and you ...".)
  sure: (name: string) => `${name} and you will have no more calls with each other, and any requests or future calls between you end.`,
  yes: "Block",
  no: "Not now",
  done: "Blocked. You will have no more calls with each other, and any requests or future calls between you have ended.",
  notCancelled: (calls: number) =>
    `Blocked. ${calls} future ${calls === 1 ? "call" : "calls"} between you could not be cancelled just now; please cancel ${calls === 1 ? "it" : "them"} from your calls page, or try again in a minute.`,
  wrong: "Something went wrong. Please try again.",
} as const;
