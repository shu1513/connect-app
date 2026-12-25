/**
 * The frame of an email in the RECEIVER's language (plans/171-the-app-in-your-language/05-emails-and-notices.md,
 * rule 7, piece 5a): the greeting and the last lines, read from the area "email-frame". What each line is, and its
 * English, is in ./email-frame-words.ts.
 *
 *   const frame = emailFrame(language);                    // `language`: the receiver's (./receiver-language.ts)
 *   [frame.hi(customer.name), "", ...lines, "", frame.footer()].join("\n")
 *
 * In English every line is to the letter what the emails wrote before there were languages.
 *
 * For the server only (it reads the words through src/words/areas.ts); the always-on helper reads it too.
 */
import { FRAME_WORDS } from "./home/frame-words";
import type { Language } from "./home/languages";
import { emailFrameIn, type EmailFrame } from "./email-frame-words";
import { words } from "@/words/areas";

export function emailFrame(language: Language): EmailFrame {
  return emailFrameIn(words(language, "email-frame"), language, { said: words(language, "frame").messages, english: FRAME_WORDS.messages });
}
