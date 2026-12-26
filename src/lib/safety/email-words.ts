/**
 * The emails about safety that a PERSON receives, as sentences
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5j): a report that was looked at, a reminder
 * of the rules, a paused account, low ratings, the face check before a host's calls, an ID that belongs to
 * another account, and a host who is not taking calls (missed calls, or away). Two areas:
 *
 * - `SAFETY_EMAIL` ("safety-email"): the ordinary sentences.
 * - `SAFETY_EMAIL_TERMS` ("safety-email-terms"): what tells a person about money, a rule, a pause and what it
 *   stops, a deadline or their rights. **An area of its own, holding only such sentences**, so that a round of
 *   translating can leave it out until a lawyer has read it (rule 8 of that part).
 *
 * Each is written in the language of the person who RECEIVES the email, never of whoever pressed
 * (src/lib/receiver-language.ts). A paragraph of an email is one entry: one or more whole sentences with their
 * blanks, so that a translator can order them as the language needs. The greeting and the last lines are the
 * frame's (the area "email-frame"). What the founder is emailed stays English where it is written.
 *
 * Not here, because a sentence stands once: the titles of the rules (the area "paused-account-terms"), the name
 * of the button "Take calls again" (the area "calls-pause"), "Only {app} can start your hosting again. …" (the
 * area "calls-pause-refusals"), how three or more things in a row are joined before the last two (the area
 * "lists"), and "If you think this is a mistake, write to {supportEmail}." as a paragraph of its own (the area
 * "app", where a paused account's screen says it). The functions that write an email from these: ./person-emails.ts and
 * src/lib/missed-calls/words.ts.
 *
 * `{app}`: the app's name. `{supportEmail}`: where to write. Only the server says these areas: an email is never
 * bundled into the phone apps.
 *
 * The two objects hold sentences only. A plain file with nothing of the server in it.
 */
import { EMAIL_FRAME, emailFrameIn, type EmailFrame } from "@/lib/email-frame-words";
import { APP_WORDS, type AppWords } from "@/lib/home/app-words";
import { ENGLISH, type Language } from "@/lib/home/languages";

export const SAFETY_EMAIL = {
  // ---- A report that staff have looked at, to the person who made it. `{reference}`: the report's number.
  reportClosedSubject: "Your report R-{reference} has been looked at",
  reportClosed: "Thank you for your report R-{reference}. We have looked at it and taken the action we thought right. For privacy we cannot say what that was.",
  reportAgain: "If anything else happens, please report it again.",

  // ---- A reminder of the rules. The rule itself follows `warningLead` on a line of its own.
  warningSubject: "A reminder of the {app} rules",
  warningLead: "This is a reminder of one of the rules of {app}:",
} as const;
export type SafetyEmail = typeof SAFETY_EMAIL;

export const SAFETY_EMAIL_TERMS = {
  // ---- The report "Someone else took my call": what became of the call's money, once the app has decided it
  // (plans/179-someone-else-took-my-call-without-staff.md, part 1). The one email this report sends its reporter.
  reportMoneySubject: "Your report R-{reference}: the charge for the call",
  reportClosedNotCharged: "Thank you for your report R-{reference}. You are not charged for this call. If it was already charged, the money is on its way back to you.",
  reportClosedCharged: "Thank you for your report R-{reference}. This call is charged as usual.",
  /** It would have been charged as usual, but the money had been let go meanwhile. */
  reportClosedNothingLeft: "Thank you for your report R-{reference}. Nothing is charged for this call.",

  // ---- A reminder of the rules: the rule in short, one line for each. `{title}`: the rule's title with its full
  // stop, as the area "paused-account-terms" has it ("No scams."). The rule "Nothing illegal." has no more to say,
  // so it has no line here.
  rules: {
    sexual: "{title} {app} is not for that, and our payment company does not allow it.",
    under18: "{title} Everyone on a call must be an adult.",
    impersonation: "{title} Your name, your face, your accounts.",
    harassment: "{title} Treat the other person with respect.",
    scam: "{title} No tricks to get money or information out of the other person.",
    privacy: "{title} What is said on a call stays between you.",
    recording: "{title} Do not record a call. We do not record them either.",
    offsite: "{title} That is what keeps both people protected.",
    advice: "{title} Sharing your own experience is fine. Presenting it as medical, legal or financial advice is not.",
    spam: "{title} No mass requests, no advertising on calls, no second account.",
    content: "{title} Photos, pictures, text and links must be yours to post and follow these rules.",
  },
  /** The last paragraph of the reminder. `{url}`: the page of the rules. */
  warningKeep: "Please keep to the rules. Breaking them again can mean a paused or closed account. The full rules are at {url}. If you think this is a mistake, write to {supportEmail}.",

  // ---- A paused account: why (one of these), and what the pause stops.
  pausedSubject: "Your {app} account is paused",
  /** A pause a person at the app made. The rule follows on a line of its own, with what that person typed. */
  pausedRule: "Your account has been paused because of this rule:",
  pausedUnderage: "Your account has been paused because the identity check you took gave an age under 18, and {app} is for adults only.",
  // The app's own pauses (./auto-pause-rules.ts). They name the rule and never a number of the person's own.
  pausedReports:
    "Your account has been paused automatically, because several different people who had paid calls with you reported you to us within a short time. The app made this pause by itself, without a person at {app} deciding it; a person will look at it if you write to us.",
  /** `{average}`, `{raters}`: the numbers of the rule. */
  pausedRatingsHost:
    "Your account has been paused automatically, because your average rating as a host, counting paid calls only, is {average} or lower from {raters} or more people. We wrote to you about your ratings before. The app made this pause by itself, without a person at {app} deciding it; a person will look at it if you write to us.",
  pausedRatingsCustomer:
    "Your account has been paused automatically, because your average rating as a customer, counting paid calls only, is {average} or lower from {raters} or more people. We wrote to you about your ratings before. The app made this pause by itself, without a person at {app} deciding it; a person will look at it if you write to us.",
  pausedStandIn:
    "Your account has been paused automatically, because customers told us that someone other than you took their calls. The app made this pause by itself, without a person at {app} deciding it; a person will look at it if you write to us.",
  pausedMeans:
    "You can still sign in and see your past calls and receipts, but you cannot book, host or join calls until the pause is lifted. We are ending your requests that were waiting and cancelling your calls that have not started, at no charge to anyone. If you think this is a mistake, write to {supportEmail}.",

  // ---- The one warning about low ratings, before a pause for them. `{warnAverage}`, `{lowAverage}`, `{raters}`,
  // `{days}`: the numbers of the rule.
  ratingsSubject: "Your ratings on {app} are low",
  ratingsHost: "Your average rating as a host on {app}, counting paid calls only, is {warnAverage} or lower.",
  ratingsCustomer: "Your average rating as a customer on {app}, counting paid calls only, is {warnAverage} or lower.",
  ratingsLine:
    "We are telling you because an account whose average is {lowAverage} or lower from {raters} or more people is paused automatically, no sooner than {days, plural, one {# day} other {# days}} from now. A paused account cannot book, host or join calls, and its memberships and running monthly contributions are paused.",
  ratingsCounted:
    "A rating starts to count a week after the call, and each person counts once. Your account page shows your average from the most recent people who rated you, after paid and free calls alike, so it can be a different number. If you have a question, write to {supportEmail}.",

  // ---- The one face check before a host's next call, when a report "Someone else took my call" about her opens. She is
  // not told who reported, or about which call.
  faceSubject: "A face check before your next call",
  faceReported: "A customer told {app} that someone else took one of your calls.",
  faceCheck:
    "You are asked for one quick face check before you enter your next call. You look into your camera for a few seconds, and the picture is compared with the one from your identity check. Nothing of it is kept. Please come two minutes early. Once it passes, you are not asked again because of this report.",
  /** `{url}`: the Face Check Notice. */
  faceNotice: "Before the check you are shown a short notice and, if you have not agreed to it before, asked whether you agree. The notice says what happens if you do not: {url}",
  /** In the place of the two sentences above, when Stripe no longer has the picture from her identity check. `{url}`: her ID page. */
  faceNewId: "The picture from your identity check is no longer there to compare with. Please do the identity check again before your next call: {url}",

  // ---- A host on hold (plans/179, part 3): a second customer reported the same. In general words: never who, never how many.
  holdSubject: "A face check before you can be booked again",
  holdReported: "Customers told {app} that someone other than you took their calls.",
  holdWhat: "Until you pass one quick face check, nobody can book you, send you a request or become a member. The calls you have booked and your members stay as they are.",
  /** `{url}`: the page of the check. */
  holdCheck: "You can do the check now: {url}",

  // ---- One ID, one account: to the account that already has the ID. It names nobody.
  idSubject: "Someone tried to use your ID for another {app} account",
  idRefused: "Someone tried to use the ID on your {app} account to confirm a new account. That check was refused: one ID can be linked to one account only.",
  idYours: "If it was you: one person can have one account, and this is yours. Sign in with this email address.",
  idNotYou: "If it was not you, write to us.",

  // ---- A host who is not taking calls: paused for missed calls (the first time, and again), or for being away.
  callsSubject: "You are not taking calls on {app} at the moment",
  callsAgainSubject: "Your hosting on {app} is paused again",
  /** Why, the first time: with the calls she missed, or without. `{calls}`: those calls in a row (`missedCall`, `missedList`). */
  missedTwo: "You were not there for two booked calls in a row: {calls}.",
  missedTwoNone: "You were not there for two booked calls in a row.",
  /** Why she is paused again, after she started again herself. */
  missedNext: "After you started taking calls again, you were not there for your next booked call: {calls}.",
  missedNextNone: "After you started taking calls again, you were not there for your next booked call.",
  /** One call she missed. `{name}`: who waited; `{when}`: when it was to start, in her time zone. */
  missedCall: "with {name} on {when}",
  /** Those calls in a row: exactly two; and for three or more, the last two. (The ones before are joined as the area "lists" joins every list.) */
  missedList: {
    two: "{first}, and {second}",
    end: "{first}, and {last}",
  },
  callsMeans:
    "So your hosting on {app} is paused: nobody can book you or ask you for a call, the calls you had coming were cancelled at no charge, and your members cannot use their time. Membership time a member has not used by the end of their month goes back to them. Everything else about your account is as before.",
  /** `{button}`: the button's name on her home page ("Take calls again"). */
  callsStartAgain: 'You can start again yourself: sign in and press "{button}" on your home page.',
  callsNextMiss: "If you are then not there for your next booked call, your hosting is paused again, and only {app} can start it again.",
  /** A host who was away. `{days}`: how long; `{count}`: how many requests ran out meanwhile, written as it is ("1000", as before: no "1,000"). */
  awayRanOut:
    "You have not opened {app} for {days, plural, one {# day} other {# days}}, and {count, plural, one {a request for a call} other {{count} requests for a call}} ran out without an answer.",
  awayMeans:
    "So your hosting is paused: nobody can ask you for a call or book you, and your members cannot book new calls. Membership time a member has not used by the end of their month goes back to them. The calls you have booked stay booked, and everything else about your account is as before.",
  awayStartAgain: 'You can start again yourself at any time: sign in and press "{button}" on your home page.',
} as const;
export type SafetyEmailTerms = typeof SAFETY_EMAIL_TERMS;

/** "If you think this is a mistake, write to {supportEmail}.", where the area "app" has it: the last of what a paused account's screen says. */
export const mistakeIn = (app: Pick<AppWords, "paused">): string => app.paused[2];

/**
 * The two areas as one receiver reads them, with the frame every email shares ("Hi Sam,", the last lines), the
 * receiver's language, and `mistake`: the sentence above, from its own area.
 */
export type SafetyEmailWords = { own: SafetyEmail; terms: SafetyEmailTerms; frame: EmailFrame; language: Language; mistake: string };

/** The same in English, as the code writes it: for the checks and the tests, and for whoever is handed no receiver. */
export const ENGLISH_SAFETY_EMAIL: SafetyEmailWords = { own: SAFETY_EMAIL, terms: SAFETY_EMAIL_TERMS, frame: emailFrameIn(EMAIL_FRAME, ENGLISH), language: ENGLISH, mistake: mistakeIn(APP_WORDS) };
