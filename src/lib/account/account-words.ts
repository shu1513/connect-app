/**
 * The sentences of the website's account page that the phone app says too
 * (plans/45-phone-apps/18-the-account-page.md), word for word in one place. The website's page,
 * its actions and its password form read them from here; so does the app's door. A test pins each
 * one to the letter.
 *
 * A plain file with nothing of the server in it: the website's password form runs in the browser
 * and reads it too.
 *
 * Not here, on purpose: the website's lists "Projects I support" and "Tips I gave", its list
 * of memberships, its note for accounts made with Google, and its switch for emails about hosts a
 * person follows (that switch also rules emails about a diary, so it stays on the website).
 */
import { say } from "@/lib/home/say";
import { SIGN_IN_WORDS } from "@/lib/home/sign-in-words";

export const ACCOUNT_WORDS = {
  title: "My account",

  // Your details.
  detailsTitle: "My details",
  emailLead: "Email:",
  /** How an email address is changed: with the address to write to (`supportEmail`). */
  emailChange: "To change your email address, write to {supportEmail}.",
  // The one name the app shows for a person (plans/204-one-display-name.md): the word step 2 of hosting uses.
  name: "Display name",
  zone: "Time zone",
  save: "Save",
  saved: "Your details were saved.",
  nameWrong: SIGN_IN_WORDS.nameWrong,
  zoneWrong: "Please choose your time zone from the list.",

  // Your ratings.
  ratingsTitle: "My ratings",
  // One line (the founder, 21 December 2026: less to read). It stays because the average is from recent ratings only.
  ratings: "From recent ratings of up to about 50 people.",
  asHost: "As a host:",
  asCustomer: "As a customer:",
  notEnough: "not enough ratings yet",

  // Your ID.
  idTitle: "My ID",
  idConfirmed: "Confirmed.",
  idNot: "Not confirmed.",
  // Nothing more here (the founder, 21 December 2026): the page behind the button says what the check is and what hosts see.
  idButton: "Confirm my ID",

  // Password.
  passwordTitle: "Password",
  passwordCurrent: "Current password",
  passwordNew: "New password (at least 12 characters)",
  passwordButton: "Change password",
  passwordWrong: "Your current password is not right.",
  passwordChanged: "Your password was changed. Your other devices have been signed out.",
  // Said by the phone app only, when no clear answer to a new password came back: it may have been changed or not.
  passwordNotKnown: "We could not tell whether your password was changed. If you are asked to sign in, try the new password first, then the old one.",

  // Notifications.
  noticesTitle: "Notifications",
  reminders: "Email me a reminder before my calls",
  remindersSaved: "Your notification choice was saved.",
  // The phone app's label for the same switch: there it also rules the reminders sent to a person's phones.
  remindersApp: "Reminders for calls and requests, by email and on my phone",
  // The second switch (plans/145-calls-in-your-own-calendar, part 1): on for everybody from the first day. While it
  // is on, a person's emails about a booked call carry a small calendar file, which puts the call into their own calendar.
  calendar: "Email me calendar invitations for my calls",

  // Your calendar (plans/145-calls-in-your-own-calendar/03-connect-google-calendar.md). No sentence explains the
  // button (the founder, 17 December 2026: no explaining text on screens): what connecting does is on the privacy page.
  yourCalendarTitle: "My calendar",
  calendarConnect: "Connect Google Calendar",
  calendarConnected: "Connected to Google Calendar.",
  // Small and grey beside the line, as beside a connected social account (plans/137). The phone app asks first.
  calendarUnlink: "Unlink",
  calendarUnlinkAsk: "Unlink Google Calendar?",
  // Google no longer takes our key, or our calendar is gone there.
  calendarStopped: "Your Google Calendar is no longer connected.",
  calendarAgain: "Connect again",
  // What a try at connecting says when it did not connect. A try that connected says nothing: the line above does.
  calendarSaidNo: "You did not connect Google Calendar. Nothing was changed.",
  calendarNotConnected: "Google Calendar was not connected. Nothing was changed. Please try again.",
  // Said by the phone app only, when the phone could not open Google's page.
  calendarNotOpened: "Google's page could not be opened on this phone. Nothing was changed. Please try again.",
  // The same for Outlook (plans/145-calls-in-your-own-calendar/04-connect-outlook.md). One connection for each
  // person: connecting one replaces the other.
  outlookConnect: "Connect Outlook",
  outlookConnected: "Connected to Outlook.",
  outlookUnlinkAsk: "Unlink Outlook?",
  outlookStopped: "Your Outlook calendar is no longer connected.",
  outlookSaidNo: "You did not connect Outlook. Nothing was changed.",
  outlookNotConnected: "Outlook was not connected. Nothing was changed. Please try again.",
  outlookNotOpened: "Microsoft's page could not be opened on this phone. Nothing was changed. Please try again.",
  // Apple's Calendar (plans/145-calls-in-your-own-calendar/05-icloud.md): a subscription. Apple's Calendar fetches
  // the person's list of calls from us; there is no sign-in at Apple and no key.
  appleSubscribe: "Subscribe in Apple Calendar",
  appleSubscribed: "Subscribed in Apple Calendar.",
  appleUnlinkAsk: "Unlink Apple Calendar?",
  appleStopped: "Your Apple Calendar is no longer connected.",
  // Said once, after "Unlink": our side is ended, and only the person can remove the subscription at Apple.
  appleUnlinked: 'Now remove "{app}" in Apple\'s Calendar too.',
  appleNotOpened: "Apple's Calendar could not be opened on this phone. Nothing was changed. Please try again.",

  // People you have blocked.
  blockedTitle: "People I have blocked",
  unblock: "Unblock",
  // Said to a host about a customer and to a customer about a host alike: it does not say who asks whom.
  unblocked: "Unblocked. You can have calls with each other again.",

  // The end of the page.
  close: "To close your account, write to {supportEmail}.",

  // The person's language (plans/171-the-app-in-your-language): its own name stands beside this, with a link to the page "Language".
  languageTitle: "Language",
  languageChange: "Change",
} as const;

export type AccountWords = typeof ACCOUNT_WORDS;

/** The two limits of a name, and of a new password, as the website's forms have them. */
export const ACCOUNT_LIMITS = { nameMin: 2, nameMax: 50, passwordMin: 12, passwordMax: 128 } as const;

/**
 * A name as it is kept: runs of spaces (line breaks too) become one space, none at either end. Null when it is
 * then not 2 to 50 characters long, or when it holds the empty character (code 0), which the database cannot
 * keep. The one rule for a name given at sign-up and for a later change of name.
 */
export function tidiedName(sent: string): string | null {
  if (sent.includes("\0")) return null;
  const name = sent.replace(/\s+/g, " ").trim();
  return name.length < ACCOUNT_LIMITS.nameMin || name.length > ACCOUNT_LIMITS.nameMax ? null : name;
}

/** The line under "My details": the person's own email address, and how it is changed. */
export function emailWords(email: string, supportEmail: string, said: Pick<AccountWords, "emailLead" | "emailChange"> = ACCOUNT_WORDS, language: string = "en"): string {
  return `${said.emailLead} ${email}. ${say(said.emailChange, { supportEmail }, language)}`;
}
