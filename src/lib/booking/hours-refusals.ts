/**
 * What the server refuses with when a host saves her hours, her time off or her choices
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3l; rule 2 of part 3). Each is thrown as a
 * `CalendarError` that knows its sentence (./calendar.ts, src/lib/app-door/calendar.ts), or said by the step that
 * read what was sent; the page or the phone apps' door that catches it says it in the reader's language
 * (`refusalSaid`, src/words/said.ts, after `refusedFor`, ./hours-refused.ts, has written a day or a length in it the
 * reader's way).
 *
 * An area of its own, "hours-refusals": only areas so named are looked in for a refusal's sentence, and the phone
 * apps do not carry them (the server says them).
 *
 * NOT here: what keeping a time for one person is refused with, and the sentences of the step "Fewer hours: what
 * happens to my members" (piece 3n); what a membership's own rules refuse an offer of less time with (part 4).
 *
 * Sentences only. Imports nothing.
 */
export const HOURS_REFUSALS = {
  // "My choices".
  zoneNotListed: "Choose your calendar's time zone from the list.",
  lengthsNone: "Offer at least one call length.",
  lengthsWrong: "A call length is from {min} to {max, plural, one {# minute} other {# minutes}}.",
  lengthsTooMany: "Offer up to {most, plural, one {# call length} other {# call lengths}}.",
  /** What a phone app installed before 18 December 2026 is told about its two lists (it has no boxes to type in). */
  lengthsEndsWrong: "Choose your shortest and your longest call from the lists. The shortest cannot be longer than the longest.",
  noticeNotListed: "Choose one of the listed notice periods.",
  horizonNotListed: "Choose how far ahead you can be booked from the list.",
  breakNotListed: "Choose one of the listed breaks.",

  // Her weekly hours, and dates with their own hours (plans/94).
  chooseDay: "Choose a day of the week.",
  /** The two times are examples of what the form takes, written as it takes them. */
  bothTimes: "Enter both times, for example 18:00 and 21:00.",
  endAfterStart: "The end must be later than the start. To go past midnight, add the rest on the next day.",
  /** Hours that overlap hours she already has. The day is named: with several days ticked, she must know which one. `{weekday}`: "Wednesday". */
  hoursOverlap: "Those hours overlap hours you already have on {weekday}. Nothing was saved.",
  /** A day of her week that already has six separate stretches. */
  hoursTooMany: "That is a lot of separate hours for {weekday}. Remove some first. Nothing was saved.",
  /** The same two for a date with its own hours. `{date}`: "Monday, December 21". */
  dayOverlap: "Two of the hours on {date} overlap. Nothing was saved.",
  dayTooMany: "That is a lot of separate hours for {date}. Remove some first. Nothing was saved.",
  dayPast: "That date has passed, so its hours cannot be changed. Nothing was saved.",
  dayTooFar: "A date can be given its own hours up to a year ahead. Nothing was saved.",
  /** Said of a change that cannot be read as one, or that names hours she no longer has. */
  hoursGone: 'Those hours could not be changed. Please look at "Available hours" again.',
  /** A stretch she changes or removes was changed meanwhile, in another window say. */
  hoursChangedMeanwhile: 'Those hours were changed in the meantime. Please look at "Available hours" again.',
  membersNotYetAdd: "Hours for members only can be added once you can offer a membership. Nothing was added.",
  membersNotYetKeep: "Hours for members only can be kept once you can offer a membership. Nothing was changed.",

  // A cut in hours and her members. (The step's own words are piece 3n's.)
  /** `{needed}`, `{offered}`: a length of time, "2 hours", "1 hour 30 minutes". */
  membersNoFit:
    "Your members' time would no longer fit: for their next months they need {needed} a month, and these hours would offer {offered}. Choose for each member whether to keep them, offer less time or pause them after this month.",
  chooseForEach: "Choose for each member whether to keep them, offer less time or pause them after this month.",
  lessOnlyStarted: "Less time can only be offered to a member whose month has started and who has no open offer.",
  keptTooMuch: "The members you keep need {needed} a month, and these hours offer {offered}. Pause more members, or offer less time.",
  monthJustEnded: "This member's month has just ended, so less time can no longer be offered for it. Please look at the page again.",
  /**
   * What her choices for her members are refused with when they were made on facts that have changed since: the step
   * she was shown is out of date, and she must be shown it again as things stand now.
   */
  lookAgainMembers: "Something about your members changed while this page was open. Nothing was saved. Please look at it again.",
  lookAgainNoCut: 'These hours were changed in the meantime, so there is nothing to choose for your members any more. Nothing was saved. Please look at "Available hours" again.',

  // Time off.
  offBoth: "Enter when your time off starts and ends.",
  offEndAfterStart: "The end must be later than the start.",
  offOver: "That time off is already over.",
  offTooLong: "Time off can be up to a year long.",
  offTooMany: "You have a lot of time off saved. Remove some first.",

  // Save on the website's calendar of hours, asked by the page's script.
  signedOut: "You are not signed in any more. Sign in again in another tab, then come back here and press Save.",
  otherAccount: "This browser is signed in to another account now, so nothing was saved. Load this page again to see that account's hours.",
  wentWrong: "Something went wrong. Please reload the page to see what was saved, and try again.",

  // Said by the door for the phone apps only.
  wentWrongApp: "Something went wrong. Look at what the screen shows now, and try again.",
  needsAll: "Please fill in every field.",
  /** A change of hours that would do something to members or invitations, while memberships are not fully on for the apps (decision 5). Also what hours for members only are locked with there. */
  touchesMembers: "This change affects your members; it cannot be made here right now.",
  /** A change that was worked out as touching nobody, and would touch someone after all once the calendar is held. */
  membersChangedMeanwhile: "Something about your members changed in the meantime. Nothing was saved. Please try again.",
} as const;
export type HoursRefusals = typeof HOURS_REFUSALS;
