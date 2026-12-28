/**
 * What the screen before deleting an account says, made from the facts for one reader
 * (plans/45-phone-apps/19-deleting-your-account.md; plans/171-the-app-in-your-language/04-everything-else.md,
 * piece 4i). The facts are read in ./deleting.ts (`whatDeletingDoes`); the reader's sentences come from
 * `deleteSaidIn(language)` (./delete-said.ts). The website's page and the phone app's door both use these
 * functions, so the two say the same.
 *
 * Plain: nothing is read here, so it can be tried on its own.
 */
import type { Part } from "@/lib/booking/book-words";
import { moneysText, type MoneySum } from "@/lib/home/money";
import type { OwnFourteenDays } from "@/lib/membership/fourteen-days";
import type { MemberSaid } from "@/lib/membership/member-words";
import { SUPPORT_EMAIL } from "@/lib/terms";
import type { DeleteSaid } from "./delete-words";

export type WhatDeletingDoes = {
  /** A call of theirs is under way: deleting puts them out of it. */
  inCall: boolean;
  /**
   * Their calls that have not started, as host and as customer, the soonest first: each is cancelled at no charge.
   * `otherName`: the other person's name, or null where it may not be shown; `other`: what they are to this person.
   */
  calls: Array<{ otherName: string | null; other: "host" | "customer"; startsAt: Date }>;
  /** How many requests wait, asked by them or of them: each is ended. */
  waitingRequests: number;
  /** Their own memberships as a member, which end. `hostName`: null where the host's name may not be shown. */
  memberships: Array<{ id: string; hostName: string | null }>;
  /**
   * "Cancel within 14 days", for each of their own memberships that has something to say about it, as that
   * membership's own page knows it (`fourteenLines` below says it):
   * - `stopped`: a request on record that a rule stops for now, with the rule (its sentence in English, and its name);
   * - `open`: the button is open, with nothing on record yet (`asked` null) or a request the helper is finishing.
   *   `held`: this month's amount is only held on the card so far.
   */
  fourteen: Array<
    | { is: "stopped"; asked: NonNullable<OwnFourteenDays["asked"]>; blockedBy: string; blockedWhy: OwnFourteenDays["blockedWhy"] }
    | { is: "open"; membershipId: string; hostName: string | null; lastDay: string; asked: OwnFourteenDays["asked"]; held: boolean }
  >;
  /**
   * Only for someone with a host profile: how many members she has, her two totals of earnings not yet collected,
   * and whether her payout account is ready as last recorded. Each total in each money by itself (plans/182, rule 4;
   * part 12), the money of her price today first; empty for nothing.
   */
  // (`otherMoney`: her price is in another money than US dollars, or she was ever paid in one: plans/182, part 12.)
  host: { members: number; ready: MoneySum[]; waiting: MoneySum[]; payoutReady: boolean; otherMoney?: boolean } | null;
  /** They have a photo that will be deleted (one that Connect removed and locked is kept). */
  photo: boolean;
};

/**
 * What happens now, sentence by sentence and in order, only where it applies. (The earnings sentence is not among
 * them: it has a button of its own.) `said`: the reader's sentences, as for every function below.
 *
 * Someone whose name may not be shown is "your host" or "your customer", in the language of the sentence.
 */
export function happensNow(what: WhatDeletingDoes, said: DeleteSaid): Part[][] {
  return [
    ...(what.inCall ? [[said.inCall]] : []),
    ...what.calls.map((call) => said.call(call.otherName ?? said.callOther(call.other), call.startsAt)),
    ...(what.waitingRequests > 0 ? [[said.requests(what.waitingRequests)]] : []),
    ...what.memberships.map((membership) => [said.membership(membership.hostName ?? said.membershipHost)]),
    ...(what.host ? [[what.host.members > 0 ? `${said.hostPage} ${said.members(what.host.members)}` : said.hostPage]] : []),
    ...(what.photo ? [[said.photo]] : []),
    [said.signedOut],
  ];
}

/**
 * The lines about "Cancel within 14 days": for each, the membership's own words, the sentence that follows them
 * here, and the membership's number where its page is the way on (null where only writing to us helps).
 * `member`: a member's own sentences as said to the reader (src/lib/membership/member-said.ts).
 */
export function fourteenLines(what: WhatDeletingDoes, said: DeleteSaid, member: MemberSaid): Array<{ words: Part[]; then: string; membershipId: string | null }> {
  return what.fourteen.map((one) => {
    // A request on record that a rule stops for now: the membership page's own sentence with the rule's, and where to write.
    if (one.is === "stopped") return { words: [member.fourteenBlocked(one.asked, member.fourteenStops(one) ?? one.blockedBy)], then: said.fourteenStopped(SUPPORT_EMAIL), membershipId: null };
    // The button is open. The membership page's own words, whole; only a request on record is said in this screen's
    // own sentence, which names the membership's page where that page says "here": this screen has no such button.
    return {
      words: [`${one.asked ? said.fourteenAsked(one.asked) : member.fourteenFor(one.lastDay, null)} `, ...member.fourteenWhat(one.hostName ?? member.yourHost, one.held)],
      then: one.asked ? said.fourteenFinishing : said.fourteenOpen,
      membershipId: one.membershipId,
    };
  });
}

/**
 * The earnings sentence for a host with something not yet collected, or null. The sentence is the one it always
 * was; each of its two amounts is written in each money by itself ("$29.36 + A$76.78": plans/182, part 12). A side
 * with nothing reads as nothing in her first money ("A$0.00"). With an amount in another money than US dollars the
 * collection charge is named without a figure: it is 25 cents in US dollars only.
 */
export function earningsSentence(what: WhatDeletingDoes, said: DeleteSaid): string | null {
  if (!what.host) return null;
  const { ready, waiting, payoutReady } = what.host;
  const all = [...ready, ...waiting];
  if (all.length === 0) return null;
  return said.earnings(moneysText(ready, all[0].currency), moneysText(waiting, all[0].currency), payoutReady, Boolean(what.host.otherMoney) || all.some((one) => one.currency !== "usd"));
}

/** The sentences for everyone, and after them, for every host alike, how she can still object to a take-back afterwards. */
export function generalSentences(what: WhatDeletingDoes, said: DeleteSaid): string[] {
  return [...said.general, ...(what.host ? [said.objectLater(SUPPORT_EMAIL)] : [])];
}
