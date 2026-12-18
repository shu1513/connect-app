/**
 * The sentences of the website's account page that the phone app says too
 * (plans/45-phone-apps/18-the-account-page.md), word for word in one place. The website's page,
 * its actions and its password form read them from here; so does the app's door. A test pins each
 * one to the letter.
 *
 * A plain file with nothing of the server in it: the website's password form runs in the browser
 * and reads it too.
 *
 * Not here, on purpose: the website's lists "Projects you support" and "Tips you gave", its list
 * of memberships, its note for accounts made with Google, and its switch for emails about hosts a
 * person follows (that switch also rules emails about a diary, so it stays on the website).
 */
export const ACCOUNT_WORDS = {
  title: "Your account",

  // Your details.
  detailsTitle: "Your details",
  emailLead: "Email:",
  /** How an email address is changed: with the address to write to (`supportEmail`). */
  emailChange: (supportEmail: string) => `To change your email address, write to ${supportEmail}.`,
  name: "Your name",
  zone: "Your time zone (used for the times in your emails)",
  save: "Save",
  saved: "Your details were saved.",
  nameWrong: "Your name must be 2 to 50 characters long.",
  zoneWrong: "Please choose your time zone from the list.",

  // Your ratings.
  ratingsTitle: "Your ratings",
  ratings:
    "After a call, each person rates the other. You never see what one particular person gave you, only your averages. A rating starts to count a week after the call. Each person counts once, with their first rating of you. An average appears once five people's ratings count, and then moves three people at a time. It is worked out from the most recent people who rated you, up to about fifty, so it says how your calls are now.",
  asHost: "As a host:",
  asCustomer: "As a customer:",
  notEnough: "not enough ratings yet",

  // Your ID.
  idTitle: "Your ID",
  idConfirmed: "Confirmed.",
  idNot: "Not confirmed.",
  idButton: "Confirm who you are",
  idWhy: "with a photo of your ID and a selfie. Hosts need it, and some hosts only take calls from people who have done it.",
  idSmall: "Hosts you ask for a call can see that your ID is confirmed. They never see your ID or the name on it.",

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
  notices: "Emails about things that happen (a request for a later time that was accepted, a cancellation, money, a report) are always sent. Reminders are up to you.",
  reminders: "Email me a reminder before my calls",
  remindersSaved: "Your notification choice was saved.",
  // Said by the phone app only: the same switch rules the reminders sent to a person's phones.
  remindersAlso: "This also controls call and request reminders on your phones.",
  // The second switch (plans/145-calls-in-your-own-calendar, part 1): on for everybody from the first day. While it
  // is on, a person's emails about a booked call carry a small calendar file, which puts the call into their own calendar.
  calendar: "Email me calendar invitations for my calls",

  // People you have blocked.
  blockedTitle: "People you have blocked",
  blockedNone: "Nobody. You can block someone from a request or a call's page.",
  unblock: "Unblock",
  // Said to a host about a customer and to a customer about a host alike: it does not say who asks whom.
  unblocked: "Unblocked. You can have calls with each other again.",

  // The end of the page.
  close: (supportEmail: string) => `To close your account, write to ${supportEmail}.`,
} as const;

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

/** The line under "Your details": the person's own email address, and how it is changed. */
export function emailWords(email: string, supportEmail: string): string {
  return `${ACCOUNT_WORDS.emailLead} ${email}. ${ACCOUNT_WORDS.emailChange(supportEmail)}`;
}
