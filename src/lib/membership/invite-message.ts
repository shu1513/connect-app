/**
 * The few words a host may send with an invitation to her membership (plans/195-invite-with-a-message.md; the
 * founder, 30 December 2026: the host can "optionally send Sam Lee a message"). They are kept with the invitation
 * and shown to the invited person over its description, signed with her name.
 *
 * Not a message of a conversation: it starts none, counts toward none of a conversation's limits, and nobody
 * answers it. It passes the same word filter as a message (plans/60-message-word-filter.md), and is short.
 *
 * Plain, with no database in it, so it can be tested on its own.
 */
import { hasNotAllowedWord } from "@/lib/conversations/filter";
import { charCount } from "@/lib/conversations/rules";
import { APP_NAME } from "@/lib/home/app-name";
import { MEMBERSHIP_REFUSALS } from "./refusal-words";
import { MembershipError } from "./rules";

/** The longest such message, in characters. */
export const INVITE_MESSAGE_MAX = 300;

/**
 * What she wrote, as it is kept: line ends made alike, the ends trimmed, and the one character the database cannot
 * store taken out (as a message is tidied, src/lib/conversations/rules.ts). Null for nothing. One that is too long,
 * or holds a word messages do not allow, is refused: the invitation is then not sent.
 */
export function inviteMessageOf(text: unknown): string | null {
  if (typeof text !== "string") return null;
  const tidy = text.replace(/\u0000/g, "").replace(/\r\n?/g, "\n").trim();
  if (tidy === "") return null;
  if (charCount(tidy) > INVITE_MESSAGE_MAX) throw new MembershipError(MEMBERSHIP_REFUSALS.inviteMessageTooLong, { max: INVITE_MESSAGE_MAX });
  if (hasNotAllowedWord(tidy)) throw new MembershipError(MEMBERSHIP_REFUSALS.inviteMessageNotAllowed, { app: APP_NAME });
  return tidy;
}
