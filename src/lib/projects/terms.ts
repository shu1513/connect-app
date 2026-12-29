/**
 * What a host is told about the money of her project, what a press or a tick of hers does for good, and what a
 * visitor is told before they contribute (the area "project-terms",
 * plans/171-the-app-in-your-language/04-everything-else.md, piece 4k, first half; part 4, rule 3).
 *
 * An area of its own, so that a round of translating can leave it out until a lawyer has read it: each sentence
 * states a rule about money, a fee, what is kept, where a picture is sent, or what cannot be undone. A person
 * goes ahead on it.
 *
 * ONLY THE WEBSITE says them, like the rest of a project (./words.ts): the phone apps do not carry this area and
 * no file of the apps' door reads it.
 *
 * `<when></when>`: a moment, written by the reader's own browser. `{app}`: the app's name. Amounts of money are
 * handed in as they are written everywhere else.
 *
 * Sentences only, and no imports.
 */
export const PROJECT_TERMS = {
  /** Under "Contributions" on her page: what a contribution is, and what she can suggest. */
  collecting:
    "People can support this project with money, once or every month. A contribution buys nothing: no call and no promised reward. You suggest up to three amounts for each kind, and a contributor can also type their own ($5 to $100,000). A kind you leave empty is not offered; with no amount at all, your project takes no contributions.",
  /** After the totals, while nothing can be collected: when a share can be. */
  notReady: "Nothing is ready to collect right now: a share can be collected 7 days after its money was taken, or 30 days for large amounts from one person.",
  /** Beside a monthly contribution that waits. */
  monthlyPaused: "Paused, because one of the two accounts was paused; it carries on when that is over.",
  /** A payment that is only held. `{amount}`: money; `<when></when>`: the moment it is taken. */
  held: "{amount} is held on their card and taken on <when></when>. Until then you can let it go, at no cost to anyone.",
  disputed: "The contributor's bank has disputed this charge, so nothing can be collected or refunded from it now.",
  /** Once her share of a payment has been sent to her. */
  shareSent: "Your share has been sent to you, so only {app} can refund this now. If {app} does, you owe your share of it back: you are told, and it is listed under your earnings.",
  /** What a press of "Refund" answers with. `{amount}`: what goes back. */
  refunded: "The refund of {amount} is on its way to the contributor's card. Our fee goes back in the same proportion.",
  /** Over the tick that ends her project, and the tick itself. `{name}`: the project's name. */
  endMeans: "The diary stays readable at its address, marked as ended, and you can then start a new project. Ending cannot be undone.",
  endYes: "Yes, end “{name}”.",
  /** Beside "Remove this post". */
  removeMeans: "It disappears from the diary with its pictures and cannot be brought back. If it was reported, {app} keeps what it said.",
  /** Under "Pictures" on a post's page. `{most}`: how many pictures a post can have. */
  pictures: "Up to {most} in a post. {app} makes its own copy of your picture and checks it automatically before anyone else can see it. The copy is usually sent to an outside checking service for that.",
  /**
   * On the Hosting page, for a host with a project, before she changes her country or starts a move into one of
   * the six countries whose hosts are paid in their own name. `{countries}`: those six, in a row.
   */
  moveNote:
    "Projects are not offered for hosts based in {countries}. While you are based in one of them, your project is not shown and its monthly contributions are not charged. Nothing is deleted: if you move back, your project is shown again and the monthly contributions go on.",
  /**
   * The same since every host outside the United States and Hungary is paid in her own name (plans/189): for a
   * host in one of those two with a project, before she changes her country or starts a move. (Hungary is still
   * paid Connect's way, so a project goes on there.)
   */
  moveNoteAbroad:
    "Projects are offered only for hosts based in the United States or Hungary. While you are based elsewhere, your project is not shown and its monthly contributions are not charged. Nothing is deleted: if you move back, your project is shown again and the monthly contributions go on.",
  /** On the diary's page, under "Contribute": what a visitor is told before they choose an amount. `{host}`: the host's name. */
  contribute:
    "A contribution supports {host}'s project. It does not buy a call or any promised reward, and it is not a donation to a charity. The amount is first only held on your card and normally taken three days later; until then you can cancel and pay nothing.",
} as const;
export type ProjectTerms = typeof PROJECT_TERMS;
