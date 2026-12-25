/**
 * The frame of an email, as sentences: the greeting, the last lines, and the two lines a message from the app adds
 * under its words (plans/171-the-app-in-your-language/05-emails-and-notices.md, rule 7, piece 5a). The area
 * "email-frame"; another language's are in `src/words/<language>/email-frame.json`.
 *
 * There is no one function that builds "an email": each email glues its own text. What they all share stands here
 * once, so that it is translated once and every email reads it. Each shape the emails have today has its own
 * sentence, and none of their English is changed or made alike:
 *
 *   the greeting         "Hi Sam," and, where the name is gone, "Hello,"
 *   the plain end        a dash, then "Creator Blvd · questions: support@…"
 *   a reminder's end     the same, and "To stop reminder emails: <link>"
 *   a follower email's   the dash, the line with the postal address, why they get it, and how to stop them all
 *   a message's end      "Read it in the app:" (or the caller's own words and a colon) over the link, and
 *                        'You can read every message from Creator Blvd under "Messages" in the app:'
 *
 * The dash is a line, not a word: it stays in the code. An email is plain text, so nothing here sets a direction.
 *
 * `emailFrameIn` writes them from a words object (a test hands in a made-up one); a piece of the server asks
 * `emailFrame(language)` (./email-frame.ts), which reads the receiver's words.
 *
 * A plain file with nothing of the server in it.
 */
import { APP_NAME } from "./home/app-name";
import { insideSaid, type Inside } from "./home/day-names";
import { FRAME_WORDS } from "./home/frame-words";
import type { Language } from "./home/languages";
import { say } from "./home/say";
import { SUPPORT_EMAIL } from "./terms";

export const EMAIL_FRAME = {
  /** The first line of an email. {name}: the receiver's name. */
  hi: "Hi {name},",
  /** The first line of an email to someone whose name is gone: the last email after an account was deleted. */
  hello: "Hello,",
  /** The line under the dash at the end of an email: who sends it, and where to write. {app}: the site's name. */
  footer: "{app} · questions: {supportEmail}",
  /** Under that line, in a reminder. {url}: the page that switches reminder emails off. */
  stopReminders: "To stop reminder emails: {url}",
  /** The line under the dash in an email about a host someone follows. {address}: the sender's postal address, written as it is. */
  followFooter: "{app} · {address} · questions: {supportEmail}",
  /** Under it: why they get the email. {host}: the host's name; {url}: the page "Following". */
  followWhy: "You get this email because you follow {host} and asked for it. To choose your emails for each host: {url}",
  /** And the last line. {url}: the page that stops them all. */
  followStop: "To stop all emails about hosts you follow: {url}",
  /** Over the link, in the email that carries a message from the app. */
  readInApp: "Read it in the app:",
  /** The same line where the email names the link in its own words ("See Maya's calendar"). {words}: those words. */
  linkWords: "{words}:",
  /** Over the link to the Messages page, in the same email. {messages}: the name of that page in the top bar. */
  everyMessage: 'You can read every message from {app} under "{messages}" in the app:',
} as const;

export type EmailFrameWords = typeof EMAIL_FRAME;

/** What stands in an email about a host someone follows, under the dash. */
export type FollowFooter = { /** The sender's postal address, as it is set. */ address: string; hostName: string; /** The page "Following". */ choosePage: string; /** The link that stops all these emails. */ stopUrl: string };

/**
 * The frame's lines in one language, from that language's words.
 *
 * `messages`: the name of the Messages page as the top bar says it (the area "frame"), in the receiver's words and
 * in English: it is written in the language of the sentence it stands in.
 */
export function emailFrameIn(frame: EmailFrameWords, language: Language, messages: Inside = FRAME_WORDS.messages) {
  /** The dash and the line under it. `supportEmail`: only for an email that is handed the address from outside. */
  const footer = (supportEmail: string = SUPPORT_EMAIL): string => `—\n${say(frame.footer, { app: APP_NAME, supportEmail }, language)}`;
  return {
    /** "Hi Sam," */
    hi: (name: string): string => say(frame.hi, { name }, language),
    /** "Hello," */
    hello: (): string => say(frame.hello, {}, language),
    footer,
    /** The last lines of a reminder: the plain end, and how to stop reminder emails. */
    reminderFooter: (stopUrl: string): string => `${footer()}\n${say(frame.stopReminders, { url: stopUrl }, language)}`,
    /** The last lines of an email about a host someone follows: who sends it, why they get it, and the two ways to stop. */
    followFooter: (given: FollowFooter): string =>
      [
        "—",
        say(frame.followFooter, { app: APP_NAME, address: given.address, supportEmail: SUPPORT_EMAIL }, language),
        say(frame.followWhy, { host: given.hostName, url: given.choosePage }, language),
        say(frame.followStop, { url: given.stopUrl }, language),
      ].join("\n"),
    /** The line over a message's link: "Read it in the app:", or the email's own words for the link and a colon. */
    linkLine: (own?: string | null): string => (own === undefined || own === null ? say(frame.readInApp, {}, language) : say(frame.linkWords, { words: own }, language)),
    /** The line over the link to the Messages page. */
    everyMessage: (): string => say(frame.everyMessage, { app: APP_NAME, messages: insideSaid(messages, frame.everyMessage, EMAIL_FRAME.everyMessage, language) }, language),
  };
}

export type EmailFrame = ReturnType<typeof emailFrameIn>;
