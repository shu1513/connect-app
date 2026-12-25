/**
 * What the phone apps say by themselves about notifications (the area "phone-notice-app",
 * plans/171-the-app-in-your-language/05-emails-and-notices.md, rule 11, piece 5m): the little box before the phone
 * itself asks whether notifications are allowed, the name of Android's channel for a call right now, the sentence
 * for a touched notification that is over, and the one notification the app makes itself. They follow the app's
 * language, like every other sentence the app says by itself.
 *
 * Not here, because a sentence stands once: Android's two other channels are named "My calls" (the area "call") and
 * "Messages" (the area "frame"), and the box's button is "Continue" (the area "sign-in"). The app carries all three.
 * The box's title is the same word as the heading on the Account page (the area "account"), which the apps are sent
 * by the server and do not carry: the app says this one before it asks the server anything, so it stands here.
 *
 * `askingNow` is also what the server sends to a host's phone when someone asks for a call now
 * (src/lib/notifications/phone-words.ts reads it from here), so that the sentence stands once.
 *
 * In this folder, importing nothing from outside it, because the phone apps read it (mobile/metro.config.js).
 *
 * Sentences only, and nothing about a tip, a contribution or a project. `{app}`: the app's name.
 */
import { APP_NAME } from "./app-name";
import type { Language } from "./languages";
import { say } from "./say";

export const PHONE_NOTICE_APP_WORDS = {
  /** The title of the little box that says why, just before the phone itself asks. */
  title: "Notifications",
  /** In that box, for a host who switches "Available now" on. */
  whyHost: "Your phone will now ask whether {app} may send you notifications. They tell you when someone asks you for a call, and when a call is about to start.",
  /** For a customer who has just sent a request. */
  whyCustomer: "Your phone will now ask whether {app} may send you notifications. They tell you when your request is answered, and when your call is about to start.",
  /** For a person who has just sent their first message from the app, if they were never asked. */
  whyWriter: "Your phone will now ask whether {app} may send you notifications. They tell you when you have a new message, and when a call is about to start.",
  /** Said when a touched notification leads nowhere any more. Nothing of what it was. */
  over: "That notification is no longer open.",
  /** Android's channel for someone asking for a call now, as the phone's own settings name it. */
  channelNow: "Calls right now",
  /** To a host: someone is asking for a call now. What the server sends to her phone, and the notification the app makes itself, only to sound once. */
  askingNow: "Someone is asking for a call now.",
} as const;
export type PhoneNoticeAppWords = typeof PHONE_NOTICE_APP_WORDS;

/** The moments at which the app asks for permission: a host switching "Available now" on, a customer's request, a person's first message. */
export type AskedAs = "host" | "customer" | "writer";

/** The one sentence before the phone itself asks, for that moment, in the language of the words handed in. */
export function whySaid(words: PhoneNoticeAppWords, who: AskedAs, language: Language): string {
  const sentence = who === "host" ? words.whyHost : who === "customer" ? words.whyCustomer : words.whyWriter;
  return say(sentence, { app: APP_NAME }, language);
}
