/**
 * Why a host's short text post was not posted, and the line that stands in the place of her writing line once
 * posting is stopped for her (plans/144-text-posts-by-hosts.md): the area "posts-refusals"
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3u). Only the server says them: the website's page
 * and steps, and the phone apps' door, each in the reader's language. The phone apps carry none of it.
 *
 * `{max}`, `{most}`, `{hours}`: numbers the sentence counts itself (src/lib/posts/text-rules.ts). `{has}`: how many
 * characters her post has. `{app}`: the app's name. `{supportEmail}`: the address she can write to.
 *
 * Sentences only. `writeRefusedWords` (./text.ts) picks and fills one.
 */
export const POST_REFUSALS = {
  nothing: "Write something first.",
  tooLong: "A post can be up to {max, plural, one {# character} other {# characters}}. This one has {has}.",
  webAddress: "Your post was not posted. Posts cannot hold web addresses. If yours has none, check that a space follows every full stop.",
  /** The sentence a message gets, with "post". */
  notAllowed: "Your post was not posted. It has words that {app} does not allow. Please take them out and post again.",
  tooMany: "You have posted {most, plural, one {# time} other {# times}} in the last {hours, plural, one {# hour} other {# hours}}. Please try again later.",
  /** Also the line in the place of her writing line, on her page and in the phone apps. */
  stopped: "You cannot post at the moment, because two of your posts were removed. Write to us if you think this is a mistake. {supportEmail}",
  /** A press from a page that was open while something changed. */
  notNow: "You cannot post at the moment.",
  signedOut: "You are not signed in any more. Copy what you wrote, sign in again, and then post it.",
  wrong: "We could not post that right now. Please try again in a few minutes.",
} as const;

export type PostRefusals = typeof POST_REFUSALS;
