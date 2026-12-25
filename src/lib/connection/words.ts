/**
 * The sentences of the connection check (the areas "connection" and "connection-terms",
 * plans/171-the-app-in-your-language/04-everything-else.md, piece 4j): the line on the website's page, what is
 * said while a check runs, the four answers, "Test again", and what only the phone app says. One place for the
 * website's test box (src/components/connection-test.tsx) and the phone app's
 * (plans/45-phone-apps/09c-the-connection-check.md), so the two cannot drift apart.
 *
 * They differ in one thing. The website sends a made-up picture, so it says nothing about the camera. A phone's
 * video kit can only send the camera's picture or the phone's screen, so the app's check sends the camera's
 * picture, and says so before a check starts and while it runs. Those sentences are an area of their own
 * (`CONNECTION_TERMS`, below).
 *
 * Not here, because a sentence stands once: the name "Test my connection", which the page's title, the button
 * and the app's screen all read from the Hosting page's words (the area "hosting", `testConnection`,
 * src/lib/home/hosting-frame-words.ts). What the door for the phone apps refuses a check with is the area
 * "connection-refusals" (./refusal-words.ts).
 *
 * Sentences only; the functions that pick and fill them stand below the lists. The phone app reads this file as
 * it is, and carries both areas: it says them by itself, before the server is asked anything. So it imports only
 * from the folders the app's bundler reads (mobile/metro.config.js).
 */

import { APP_NAME } from "../home/app-name";
import { say } from "../home/say";
import type { Answer } from "./answer";

/**
 * What the person is told when a check is over: for each answer of the rule (./answer.ts) a title and a line,
 * each a whole sentence. One place, so the call page and the test's own page say the same. The answer's name
 * decides which is shown, never its text.
 */
const ANSWERS = {
  good: { title: "No connection problems found.", tip: "This was a short check from this device, on the network you are on now." },
  weak: {
    title: "Your connection is weak.",
    tip: "The picture or sound may break up. Try moving closer to your Wi-Fi, closing other video or downloads, or using another network.",
  },
  no_connection: {
    title: "This device could not reach the video service.",
    tip: "Check that you are online. An office, school or hotel network may be blocking video calls: try another network or mobile data.",
  },
  not_measured: { title: "We could not measure your connection on this device.", tip: "That is not a sign of a problem. You can still join." },
} as const satisfies Record<Answer, { title: string; tip: string }>;

export const CONNECTION_WORDS = {
  /** The one line under the title of the website's page of the check (the founder, 21 December 2026: less to read). */
  takes: "Takes about 12 seconds.",
  /** While a check runs, on the website and in the app. */
  testing: "Testing your connection… This takes about 12 seconds. You do not have to wait for it.",
  /** The way to start once more, under an answer. */
  again: "Test again",
  answers: ANSWERS,
  // What only the phone app says.
  /** Before the check starts on a connection that is not Wi-Fi, or when the phone cannot tell (plans/45, 09c, decision 5). */
  mobileData: "This phone does not seem to be on Wi-Fi. On mobile data the check uses up to a few megabytes.",
  /** The check has no picture to send: the camera is switched off, or the phone does not let the app use it. `{app}`: the app's name. */
  noCamera: "The check needs your camera's picture. Switch the camera on, or allow {app} to use it in the phone's settings, and try again.",
} as const;
export type ConnectionWords = typeof CONNECTION_WORDS;

/**
 * What the phone app tells a person about their camera's picture: that the check sends it to the video service,
 * that nobody sees it, and that we do not keep it (the area "connection-terms"). The person starts the check on
 * it, so it is **an area of its own, holding only such sentences**: a round of translating can leave it out until
 * a lawyer has read it. Nothing is written down when a check is started: no version of these sentences is
 * recorded, and none is changed here.
 *
 * Unlike the other "-terms" areas, the phone app carries this one: it says these sentences by itself, before it
 * asks the server for anything. The website never says them: its check sends a made-up picture.
 *
 * `{app}`: the app's name.
 */
export const CONNECTION_TERMS = {
  /** Beside the way to start a check, before the first one. */
  before: "About 12 seconds. The check sends your camera's picture to the video service. Nobody sees it, and {app} does not keep it. Your microphone is not used.",
  /** While a check runs, after the sentence every check says then (`CONNECTION_WORDS.testing`). */
  sending: "Your camera's picture is being sent to the video service for this check. Nobody sees it, and {app} does not keep it.",
} as const;
export type ConnectionTerms = typeof CONNECTION_TERMS;

/** What the website's test box draws. The box runs in the browser, which holds no translations: the page that draws it hands this over. */
export type TestBoxSaid = { start: string; testing: string; again: string; answers: Record<Answer, { title: string; tip: string }> };

/**
 * The website's test box in the reader's language: `<ConnectionTest said={testBoxSaid(words(language, "connection"), words(language, "hosting").testConnection)} />`.
 * `start`: "Test my connection", the Hosting page's word.
 */
export function testBoxSaid(words: ConnectionWords, start: string): TestBoxSaid {
  return { start, testing: words.testing, again: words.again, answers: words.answers };
}

/**
 * The three things the phone app's box says that name the app or speak of the camera, filled in.
 *
 * `testing` is two stretches in one paragraph, one after the other: the sentence every check says while it runs,
 * then the app's own about the camera's picture. Each is a run of whole sentences and is translated whole;
 * nothing of a sentence is put together here.
 */
export function appCheckSaid(words: ConnectionWords, terms: ConnectionTerms, language: string): { before: string; testing: string; noCamera: string } {
  return {
    before: say(terms.before, { app: APP_NAME }, language),
    testing: `${words.testing} ${say(terms.sending, { app: APP_NAME }, language)}`,
    noCamera: say(words.noCamera, { app: APP_NAME }, language),
  };
}
