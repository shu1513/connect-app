/**
 * A report, as the person who makes it reads it: the form, its thank-you, the report's own page with the one
 * picture, and the report "Someone else took my call" (plans/171-the-app-in-your-language/04-everything-else.md,
 * piece 4g). Three areas: "report", "report-terms" and "report-refusals". The website's pages and the door for the
 * phone apps say them in the reader's language; the apps are sent each sentence filled in.
 *
 * What is SAVED never comes from here. A report keeps its reason as a key and its text as the person typed it; the
 * founder reads the reason in English (`REPORT_REASONS`, ./reports.ts). The sentence on a payment that waits for
 * such a report, and what staff write on a closed report, are saved in English (./stand-in-words.ts) and looked up
 * here only when a person's screen shows them.
 *
 * Not here, because a sentence stands once: "Report" (the area "videos"), "Report this page" (the area
 * "host-page"), "Something went wrong. Please try again." (the area "sign-in"), "Block this person" (the area
 * "block"), and the refusals other areas already hold ("Call not found.", "Request not found.", "Post not found.",
 * "Choose a reason.", and what a picture that cannot be taken is answered with).
 *
 * Sentences only, and no imports. `{name}`: the other person. `{reference}`: the report's number. `{app}`: the
 * app's name.
 */
export const REPORT_PAGE_WORDS = {
  /** The links that lead to the form: on a request and after a call. `reportThisPerson`: where the other person cannot be named. */
  reportPerson: "Report {name}",
  reportThisPerson: "Report this person",
  /** Said only when true: the call really was ended with the call's button ("End call now", or the earlier "End call and report"). */
  stopped: "The call has been ended for both of you.",
  /**
   * For the phone app, while the room's closing is not confirmed yet: nothing is promised that is not known. Not
   * "nobody can join it again": no new entry pass is handed out, but one handed out just before stays good until
   * the video service has confirmed that the room is closed.
   */
  stopping: "The call is being ended for both of you.",
  /** After what the form is about. `<rules>`: the link to the Community Rules. */
  readRules: "Read the <rules>rules</rules>.",
  what: "What happened?",
  choose: "Choose a reason",
  more: "Tell us more (optional)",
  send: "Send report",
  danger: "If someone is in danger right now, contact your local emergency services first.",
  /**
   * The reasons of the form, under the key each is saved with (`REPORT_REASONS`, ./reports.ts). Only the key is
   * saved: the founder reads her own English label, whatever language the form was read in. The last reason,
   * "Something else", is not written again here: it is the one a refund is asked with (the area "refund").
   */
  reasons: {
    impersonation: "Pretending to be someone else",
    sexual: "Nudity or sexual content",
    under18: "Someone under 18",
    threats: "Harassment or threats",
    offsite: "Asked to pay outside {app}",
    stand_in: "Someone else took my call",
  },
  /** Reporting a post does not block its host, so that is not promised for one. */
  thanksPost: "Thank you. Your report is R-{reference}. We will look at it.",
  thanksPerson: "Thank you. Your report is R-{reference}. We will look at it, and you will not hear from this person through {app} again.",
  /** The block went through, but a call still to come between the two could not be cancelled yet. `calls`: how many. */
  thanksNotCancelled:
    "Thank you. Your report is R-{reference}. This person is blocked, but {calls, plural, one {# future call} other {# future calls}} between you could not be cancelled just now. Please cancel {calls, plural, one {it} other {them}} from your calls page, or block this person again in a minute.",
  /** The block stands, but whether the calls still to come between the two were cancelled is not known. */
  thanksCallsUnsure: "Thank you. Your report is R-{reference}. This person is blocked, but we could not confirm that the future calls between you were cancelled. Please look at your calls page, or block this person again.",
  /** The report is saved and the block is not there. */
  savedNotBlocked: "Your report was saved: R-{reference}. This person is not blocked yet. Please block them.",
  /** The report is saved and nobody could find out whether the block stands. */
  savedBlockUnknown: "Your report was saved: R-{reference}. We could not confirm the block. Please block this person to make sure.",
  /** The report's own page. `yourReport`: what it says when it is opened with no sentence to show. */
  receiptTitle: "My report",
  yourReport: "Your report is R-{reference}.",
  /** The one picture a reporter may add (plans/62-stand-in-hosts.md, part 2, decisions 13 to 17). */
  picture: {
    /** The button that opens the chooser, on the report's form and on its own page (plans/203-after-a-bad-call.md, part C). */
    title: "Add a picture (optional)",
    /** The same button once a picture is chosen. */
    change: "Change the picture",
    /** On the report's own page: sends the chosen picture. */
    button: "Add the picture",
    /** The phone app's button on its thank-you (decision 17): the picture is added on the website, where the report's page is. */
    onWebsite: "Add a picture on the website",
  },
} as const;
export type ReportPageWords = typeof REPORT_PAGE_WORDS;

/**
 * What a person relies on when they report: who reads it, that a report about a person also blocks, that a report
 * does not change what a call is charged (plans/57), what the Block button of the report's page can cost
 * (plans/143), who sees the picture and how long it is kept (plans/80), and what the report "Someone else took my
 * call" does to the money (plans/62, part 1). An area of its own, so that a round of translating can leave it out
 * until a lawyer has read it.
 *
 * Sentences only. `{months}`: after how many months a picture is deleted. `{amount}`: money, written out.
 */
export const REPORT_TERMS = {
  aboutPost: "Tell us what is wrong with this post. Only our team reads this.",
  aboutVideo: "Tell us what is wrong with this video. Only our team reads this.",
  /** Short (the founder, 21 December 2026: less to read), with what stays for safety: who reads it, and that a report also blocks. */
  aboutPerson: "Only our team reads this. Reporting also blocks this person: they cannot contact you again.",
  /** Under "Report [name]" on the screen after "End call now". */
  reportWhat: "Tell us what happened. Only our team reads it. Reporting also blocks {name}.",
  /** A report is about safety, not about money (plans/57-a-report-is-not-about-money.md). */
  noMoney: "A report does not change what this call is charged.",
  /** The one exception, made on purpose (plans/62-stand-in-hosts.md, part 1, decision 10). */
  noMoneyBut: "A report does not change what this call is charged, with one exception: if you report that someone else took your call and you were in the call together for {minutes} minutes or less, you are not charged.",
  /** After the thank-you, where a refund can be asked for at this moment, and where it can once the booked time is over. */
  noMoneyRefundNow: "A report does not change what this call is charged. If something went wrong on this call, you can ask for a refund on its results page.",
  noMoneyRefundLater: "A report does not change what this call is charged. If something went wrong on this call, you can ask for a refund on its results page, once its booked time is over.",
  /** On the report's page, above its button (the second sentence, plans/143: this report keeps free only the calls booked before it). */
  receiptBlock: "The button below blocks the person this report is about, or tries again. A call you booked with them after this report, and can no longer cancel for free, is charged in full.",
  /** The one picture: who sees it and when it is deleted. */
  picture: {
    added: "Your picture was added to this report. Only {app}'s team sees it.",
    has: "This report has a picture. Only {app}'s team sees it, and it is deleted {months, plural, one {# month} other {# months}} after we close the report, unless it is still needed for an open case.",
  },
  /** Added to the thank-you after the report that someone else took the call: what becomes of the call's money. */
  standIn: {
    /** Added to the thank-you, by what the app decided about the call's money (plans/179, part 1), or `later` while the call's record is not final yet. */
    notCharged: "You are not charged for this call.",
    charged: "This call is charged as usual.",
    nothingLeft: "Nothing is charged for this call.",
    withBank: "The charge for this call is disputed at your bank, and your bank decides it.",
    later: "We will email you whether this call is charged.",
    /** On the call's page, in the receipt of a payment that waits. The host is not told who reported, or why. */
    waitingCustomer: "You told us that someone else took this call. We will email you whether it is charged.",
    waitingHost: "{app} is looking into this call. Nothing is charged or paid until that is decided.",
    /** The same after what is held. */
    heldWaitingCustomer: "{amount} is held. You told us that someone else took this call. We will email you whether it is charged.",
    heldWaitingHost: "{amount} is held. {app} is looking into this call. Nothing is charged or paid until that is decided.",
    /** Written on a hold that staff let go, before plans/179; both people read it on the call's page. Saved in English, and looked up when it is shown. */
    letGo: "{app} looked into this call and found that someone other than the host took it. Nothing is charged.",
    /** Written on a hold the app let go (plans/179, part 1); both people read it on the call's page. Saved in English, and looked up when it is shown. */
    letGoShort: "The customer reported that someone else took this call, and the two were in it together for {minutes} minutes or less. Nothing is charged.",
  },
} as const;
export type ReportTerms = typeof REPORT_TERMS;

/**
 * What filing a report, and adding its picture, is refused with (the area "report-refusals"). Thrown as a
 * `ReportError` or a `ReportPictureError` made from one of these entries, and said in the reader's language by
 * whoever catches it (`refusalSaid`, src/words/said.ts; `refuseWith` at the phone apps' door).
 *
 * Sentences only. `{max}`: the most characters a report's text may have, written as a plain number ("2000", as it
 * always was). `{supportEmail}`: the support address.
 */
export const REPORT_REFUSALS = {
  profileNotFound: "Profile not found.",
  /** A message a person reports that was removed meanwhile. */
  messageGone: "That message is no longer there.",
  notUnderstood: "Report not understood.",
  tooLong: "Please keep it under {max, plural, one {{max} character} other {{max} characters}}.",
  self: "You cannot report yourself.",
  tooMany: "You have sent a lot of reports today. If something urgent is happening, write to {supportEmail}.",
  /** "Someone else took my call", for everyone who may not choose it: not the customer of that call, or never in the room together with the host. */
  standInNotForYou: "This reason is for a call you were in together with the host.",
  /** One such report for each customer and call. */
  standInAlready: "You have already told us that someone else took this call. Your report is R-{reference}.",
  /** More than a day after the call's booked end (plans/179, part 1, decision 3). */
  standInTooLate: "This can be reported for {hours} hours after the call.",
  /** The one picture. */
  pictureAlready: "This report already has a picture. A report can have one.",
  pictureClosed: "This report is closed, so no picture can be added to it.",
  pictureNotForThis: "A picture cannot be added to a report for this reason.",
  /** In the phone apps, after a report that was saved: its picture did not get through (plans/203, part 3). */
  pictureNotAdded: "Your picture was not added to this report.",
} as const;
export type ReportRefusals = typeof REPORT_REFUSALS;
