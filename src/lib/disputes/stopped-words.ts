/**
 * What a customer with a chargeback is told when they try to start something new that costs money
 * (plans/47-bank-disputes.md, decision 9; ./paying.ts decides who is stopped).
 *
 * The three sentences are written, with their blanks, among what booking refuses with
 * (src/lib/booking/refusal-words.ts; plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2h). Here
 * they are filled in English, as every caller has always been handed them; `stoppedSentence` gives the sentence
 * and its values back for one of them, so that a refusal can know its sentence and be said in the reader's
 * language.
 *
 * Plain: nothing of the database is read here.
 */
import { BOOKING_REFUSALS } from "@/lib/booking/refusal-words";
import { APP_NAME } from "@/lib/home/app-name";
import { say, type Values } from "@/lib/home/say";
import { SUPPORT_EMAIL } from "@/lib/terms";

const WHILE_OPEN = { app: APP_NAME };
const AFTER_LOSS = { app: APP_NAME, email: SUPPORT_EMAIL };
const IN_APP = { app: APP_NAME };

export const STOPPED_WHILE_OPEN = say(BOOKING_REFUSALS.stoppedWhileOpen, WHILE_OPEN, "en");
export const STOPPED_AFTER_LOSS = say(BOOKING_REFUSALS.stoppedAfterLoss, AFTER_LOSS, "en");
/**
 * The same refusal as the phone app says it (plans/45-phone-apps/09a-what-is-built-put-right.md, decision 5): it
 * names no bank and no dispute, whichever of the two sentences above the website would say. The stop looks at every
 * dispute of the customer's, also one about a contribution or a tip, which the apps do not have; and "your
 * messages" in an app are the conversations between two people. So the app says only where Connect's own message is.
 */
export const STOPPED_IN_APP = say(BOOKING_REFUSALS.stoppedInApp, IN_APP, "en");

const KNOWN: ReadonlyArray<readonly [text: string, sentence: string, values: Values]> = [
  [STOPPED_WHILE_OPEN, BOOKING_REFUSALS.stoppedWhileOpen, WHILE_OPEN],
  [STOPPED_AFTER_LOSS, BOOKING_REFUSALS.stoppedAfterLoss, AFTER_LOSS],
  [STOPPED_IN_APP, BOOKING_REFUSALS.stoppedInApp, IN_APP],
];

/** Which sentence one of the three finished texts is, with the values of its blanks; null for any other text. */
export function stoppedSentence(text: string): { sentence: string; values: Values } | null {
  const found = KNOWN.find(([english]) => english === text);
  return found ? { sentence: found[1], values: found[2] } : null;
}
