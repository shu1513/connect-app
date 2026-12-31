/**
 * The few words a host may send with her own "End membership" (plans/196-a-message-when-she-ends-a-membership.md; the
 * founder, 30 December 2026: an optional message in the confirmation step "would soften the blow"). They are kept
 * with the ended membership and shown to the member under "has ended", signed with her name.
 *
 * As the few words sent with an invitation (./invite-message.ts): not a message of a conversation, the same word
 * filter as a message (plans/60-message-word-filter.md), and as short. One that is refused ends nothing.
 *
 * Plain, with no database in it, so it can be tested on its own.
 */
import { hasNotAllowedWord } from "@/lib/conversations/filter";
import { charCount } from "@/lib/conversations/rules";
import { APP_NAME } from "@/lib/home/app-name";
import { INVITE_MESSAGE_MAX } from "./invite-message";
import { MEMBERSHIP_REFUSALS } from "./refusal-words";
import { MembershipError } from "./rules";

/** The longest such message, in characters: as long as the one sent with an invitation. */
export const END_MESSAGE_MAX = INVITE_MESSAGE_MAX;

/**
 * What she wrote, as it is kept: line ends made alike, the ends trimmed, and the one character the database cannot
 * store taken out. Null for nothing. One that is too long, or holds a word messages do not allow, is refused: the
 * membership is then not ended.
 */
export function endMessageOf(text: unknown): string | null {
  if (typeof text !== "string") return null;
  const tidy = text.replace(/\u0000/g, "").replace(/\r\n?/g, "\n").trim();
  if (tidy === "") return null;
  if (charCount(tidy) > END_MESSAGE_MAX) throw new MembershipError(MEMBERSHIP_REFUSALS.endMessageTooLong, { max: END_MESSAGE_MAX });
  if (hasNotAllowedWord(tidy)) throw new MembershipError(MEMBERSHIP_REFUSALS.endMessageNotAllowed, { app: APP_NAME });
  return tidy;
}

/** What she wrote, as one line inside quotation marks, signed with her name: how an email and a line of the apps say it. */
export function endMessageLine(message: string, hostName: string): string {
  return `\u201c${message.replace(/\s*\n\s*/g, " ")}\u201d \u2013 ${hostName}`;
}
