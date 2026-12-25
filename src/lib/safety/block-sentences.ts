/**
 * Blocking someone, as the person who blocks reads it (plans/171-the-app-in-your-language/04-everything-else.md,
 * piece 4g). Three areas: "block", "block-terms" and "block-refusals". The website's pages and the door for the
 * phone apps say them in the reader's language; the apps are sent each sentence filled in. They are said to a
 * host about a customer and to a customer about a host alike.
 *
 * Not here, because a sentence stands once: "Block {name}" (the area "host-page"), "Not now" (the area "app"),
 * "No" (the area "ended") and "Something went wrong. Please try again." (the area "sign-in"). The question that
 * names a contribution is the website's alone (./block-web-terms.ts).
 *
 * Sentences only, and no imports. `{name}`: the other person inside a sentence. `{first}`: the same person where
 * the name begins a sentence, so that a stand-in for a name that cannot be shown ("This customer") fits there too.
 * `{calls}`: how many calls.
 */
export const BLOCKING_WORDS = {
  /** Over the box that asks before it blocks (plans/143). */
  title: "Block {name}?",
  /** Where the other person cannot be named (a request whose details are withheld, and a report's own page). */
  labelNobody: "Block this person",
  titleNobody: "Block this person?",
  yes: "Block",
  done: "Blocked. You will have no more calls with each other, and any requests or future calls between you have ended.",
  notCancelled:
    "Blocked. {calls, plural, one {# future call} other {# future calls}} between you could not be cancelled just now; please cancel {calls, plural, one {it} other {them}} from your calls page, or try again in a minute.",
  /** The block stands. Nothing more is claimed: whether every call still to come was cancelled is said when the block is made. */
  blocked: "You have blocked {name}.",
  blockAgain: "Block {name} again",
  blockAgainTitle: "Block {name} again?",
  /** On the phone app's page of a call that is over: the way to "Report" and "Block" later. */
  reportOrBlock: "Report or block {name}",
  /**
   * A host declines a "Call now" request and blocks its customer in one go (plans/85). No screen offers it since
   * 20 December 2026; the step and its words stay for a page or a copy of the app that still does.
   */
  now: {
    declineAndBlock: "Decline and block",
    sure: "Decline this call and block {name}? They will not be able to ask you for a call again. You can undo a block on your account page.",
    /** In the phone apps, which have no such page. */
    sureInApp: "Decline this call and block {name}? They will not be able to ask you for a call again.",
    yes: "Yes, decline and block",
    failed: "The call was declined, but the block did not go through.",
    again: "Try the block again",
    done: "Declined and blocked. They cannot ask you for a call again.",
  },
} as const;
export type BlockingWords = typeof BLOCKING_WORDS;

/**
 * What a block does and what it costs, said before it is done and after it (the area "block-terms"). A block
 * costs what cancelling costs (plans/143-a-block-follows-the-cancelling-rule.md): a customer's own calls with the
 * host are cancelled as his own cancellations, and one past its free time is charged in full. Agreed wording, so
 * an area of its own that a round of translating can leave out until a lawyer has read it.
 *
 * One whole question for each case, never put together from halves. These are the phone apps' questions too, so
 * none of them names a contribution: `…Members` names a membership, and is said in the apps only while
 * memberships are on for them (plans/45-phone-apps/09a-what-is-built-put-right.md, decision 2).
 */
export const BLOCK_TERMS = {
  /** The phone app's question on a request whose details are withheld: nobody can be named there. */
  sureNobody: "This person and you will have no more calls with each other, and any requests or future calls between you end.",
  /** A host blocks a customer. */
  customer: "{first} can no longer ask you for calls or write to you. Your other calls with {name} that are still to come are cancelled at no charge. {first} is told that those have ended, never that you blocked them.",
  customerMembers:
    "{first} can no longer ask you for calls or write to you. Your other calls with {name} that are still to come are cancelled at no charge, and any membership between you ends. {first} is told that those have ended, never that you blocked them.",
  /** A customer blocks a host: a host does not ask a customer for calls, so it is said the other way round (plans/61). */
  host: "You will have no more calls with {name}, and {name} can no longer write to you. Your calls with {name} that are still to come are cancelled as if you had cancelled them yourself: one you can no longer cancel for free is charged in full. {first} is told that those have ended, never that you blocked them.",
  hostMembers:
    "You will have no more calls with {name}, and {name} can no longer write to you. Your calls with {name} that are still to come are cancelled as if you had cancelled them yourself: one you can no longer cancel for free is charged in full. Any membership between you ends. {first} is told that those have ended, never that you blocked them.",
  /** Under "Block [name] again": what blocking again does, with nothing claimed about what the first block managed. */
  again: "Blocking again tries once more to cancel any calls with {name} that are still to come. {first} is not told.",
  /** For a customer the try can cost what the first block would have: a call of his past its free time. */
  againHost: "Blocking again tries once more to cancel any calls with {name} that are still to come. One you can no longer cancel for free is charged in full. {first} is not told.",
  /** Calls the blocker had booked himself that were past their free time: said after the block, with the number. */
  chargedLate:
    "{calls, plural, one {One call was cancelled after its free cancellation time, so it is charged in full.} other {# calls were cancelled after their free cancellation time, so they are charged in full.}}",
} as const;
export type BlockTerms = typeof BLOCK_TERMS;

/** What a block is refused with (the area "block-refusals"). Thrown as a `BlockError` made from one of these entries. Sentences only. */
export const BLOCK_REFUSALS = {
  self: "You cannot block yourself.",
  personNotFound: "Person not found.",
} as const;
export type BlockRefusals = typeof BLOCK_REFUSALS;
