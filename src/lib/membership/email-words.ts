/**
 * The emails about a membership, picked and filled in for the person who RECEIVES them
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5d). The sentences are in
 * ./email-sentences.ts, each written whole, as the areas "membership-email" and "membership-email-terms".
 * `membershipEmails` picks the sentences of one email and fills their blanks, in the receiver's language:
 * ./emails.ts and the reminder (src/lib/notifications/membership-reminders.ts) ask `membershipEmailsIn(language)`
 * (./email-said.ts) once for the member and once for the host, because the two may read different languages.
 *
 * In English every email is to the letter what it was before its sentences moved here
 * (./emails-written.test.ts holds each of them against what the old code wrote).
 *
 * What stands INSIDE a sentence is written in that sentence's language: English while the sentence still waits
 * for its translation, so that nobody reads a sentence that is half one language and half another. That goes for
 * member time ("1 hour 30 minutes"), a moment (in the receiver's own time zone), the name of a button or a page,
 * a reason the database keeps in English, and the stand-in for a host with no name to show. Money is written as
 * everywhere, in the money each email is handed (`currency`: the month's, the agreement's or the offer's,
 * plans/182-a-hosts-own-currency.md, part 7; US dollars when none is handed in). A name is never touched.
 *
 * Plain words and plain logic: nothing here reads the database or the list of areas.
 */
import { emailFrameIn, EMAIL_FRAME, type EmailFrame } from "@/lib/email-frame-words";
import { moneyText } from "@/lib/format";
import { APP_WORDS } from "@/lib/home/app-words";
import { sentenceLanguage } from "@/lib/home/day-names";
import { APP_NAME } from "@/lib/home/app-name";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { LENGTH_WORDS, lengthSaid } from "@/lib/home/length-words";
import { say, type BlanksOf, type Values } from "@/lib/home/say";
import { dayWritten, momentWritten } from "@/lib/moment-written";
import type { PauseReason, ReminderFacts } from "@/lib/notifications/membership-reminder-facts";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { MEMBERSHIP_EMAIL, MEMBERSHIP_EMAIL_TERMS, type MembershipEmailTerms, type MembershipEmailWords } from "./email-sentences";
import { MEMBER_TERMS, MEMBERSHIP_WORDS, type MemberTerms, type MembershipWords } from "./member-sentences";
import { MEMBERSHIP_REASONS, membershipReasonSaid, type MembershipReasons } from "./reason-words";
import { endMessageLine } from "./end-message";
import { ACCOUNT_PAUSE, ENDED_BY_HOST, HOST_CALLS_PAUSE, keepsOwnPrice, payBackReasonFor } from "./rules";

/** The sentences `membershipEmails` picks from, as said to one receiver. */
export type MembershipEmailSet = {
  words: MembershipEmailWords;
  terms: MembershipEmailTerms;
  /** "Hi Sam," (the area "email-frame"). */
  frame: Pick<EmailFrame, "hi">;
  /** The saved reasons as this receiver is told them (the area "membership-reasons"). */
  reasons: MembershipReasons;
  lengths: typeof LENGTH_WORDS;
  /**
   * What the member's own pages say and an email says too (the area "membership"): the heading of an invitation and
   * of an offer of more time, which are those emails' subjects; "You can still book Maya like any customer."; the
   * three buttons an email names; and the stand-in for a host with no name to show.
   */
  membership: Pick<MembershipWords, "inviteTitle" | "moreTitle" | "pausedCanBook" | "keepButton" | "cancelTitle" | "noThanks" | "yourHost">;
  /** "Nothing was charged.", as the member's own page says it (the area "member-terms"). */
  memberTerms: Pick<MemberTerms, "nothingCharged">;
  /** "People I have talked to", as a host's home page calls it (the area "app"). */
  contacts: string;
};

/** The same in English, as it is written in the code. */
export const ENGLISH_MEMBERSHIP_EMAILS: MembershipEmailSet = { words: MEMBERSHIP_EMAIL, terms: MEMBERSHIP_EMAIL_TERMS, frame: emailFrameIn(EMAIL_FRAME, ENGLISH), reasons: MEMBERSHIP_REASONS, lengths: LENGTH_WORDS, membership: MEMBERSHIP_WORDS, memberTerms: MEMBER_TERMS, contacts: APP_WORDS.contacts };

/** Who an email is for: their name for the greeting, and the time zone a moment is written in. */
export type Receiver = { name: string; timeZone: string | null };

/** One email as the outbox takes it. */
export type Written = { subject: string; text: string };

/** Words of a screen that an email names: as the receiver's words have them, and in English. */
type Named = { said: string; english: string };

/** What is put INSIDE one sentence, written in that sentence's language. */
type Inside = {
  /** Member time: "2 hours", "1 hour 30 minutes". */
  time(minutes: number): string;
  /** A moment, in the receiver's time zone: "Saturday, December 12 at 7:30 AM PST". */
  when(receiver: { timeZone: string | null }, moment: Date): string;
  /** A plain day as it was typed ("2026-11-10"). */
  day(day: string): string;
  /** The name of a button or a page, as the screens say it. */
  named(words: Named): string;
  /** Why a membership ended, as the database keeps it, looked up. */
  reason(saved: string): string;
  /** The host's name, or the stand-in where she has none to show. */
  host(name: string | null): string;
};

/** The names of an object's entries that are one sentence each (not a list of sentences). */
type Sentences<O> = { [K in keyof O]: O[K] extends string ? K : never }[keyof O];

/** Why a monthly payment did not go through, as the email says it. */
export type FailedWhy = "hold_lost" | "no_card" | "approve" | "refused";

/** What still stands in the way of a renewal after one side took its stop back: whose stop, or null. */
export type StillStopped = "member" | "host" | "declined" | "offer_off" | null;

/**
 * Every email about a membership for one receiver: `set` is the sentences in the receiver's language, `language`
 * that language. Each entry writes one email: its subject and its text.
 */
export function membershipEmails(set: MembershipEmailSet, language: Language) {
  const { words: W, terms: T } = set;

  /** One sentence filled in. `said`: as the receiver's words have it; `english`: the same entry as written in the code. */
  const put = <S extends string>(said: S, english: string, values: (inside: Inside) => BlanksOf<S>): string => {
    const written = sentenceLanguage(said, english, language);
    const own = written === language;
    const inside: Inside = {
      time: (minutes) => (written === ENGLISH ? lengthSaid(LENGTH_WORDS, minutes, ENGLISH) : lengthSaid(set.lengths, minutes, written)),
      when: (receiver, moment) => momentWritten(receiver, written, moment),
      day: (day) => dayWritten(day, written),
      named: (words) => (own ? words.said : words.english),
      // A text the look-up does not know (one the founder typed, an older wording) comes back as it is.
      reason: (saved) => membershipReasonSaid(own ? set.reasons : MEMBERSHIP_REASONS, saved, written),
      host: (name) => name ?? (own ? set.membership.yourHost : MEMBERSHIP_WORDS.yourHost),
    };
    return say(said, values(inside), language);
  };
  /** A sentence of the area "membership-email-terms", by its name. */
  const term = <K extends Sentences<MembershipEmailTerms>>(key: K, values: (inside: Inside) => BlanksOf<MembershipEmailTerms[K]>): string => put(T[key] as string, MEMBERSHIP_EMAIL_TERMS[key], values as (inside: Inside) => Values);
  /** A sentence of the area "membership-email", by its name. */
  const word = <K extends Sentences<MembershipEmailWords>>(key: K, values: (inside: Inside) => BlanksOf<MembershipEmailWords[K]>): string => put(W[key] as string, MEMBERSHIP_EMAIL[key], values as (inside: Inside) => Values);

  /** The sentences of one paragraph, in a row. One that is not said is left out. */
  const together = (...sentences: Array<string | false | null | undefined>): string => sentences.filter((sentence): sentence is string => Boolean(sentence)).join(" ");
  /** A whole email's text: the greeting, then its paragraphs, an empty line between each two. */
  const text = (to: Receiver, ...paragraphs: string[]): string => `${[set.frame.hi(to.name), ...paragraphs].join("\n\n")}\n`;

  // What the member's own pages say, as an email names it.
  const KEEP: Named = { said: set.membership.keepButton, english: MEMBERSHIP_WORDS.keepButton };
  const CANCEL: Named = { said: set.membership.cancelTitle, english: MEMBERSHIP_WORDS.cancelTitle };
  const NO_THANKS: Named = { said: set.membership.noThanks, english: MEMBERSHIP_WORDS.noThanks };
  const CONTACTS: Named = { said: set.contacts, english: APP_WORDS.contacts };
  /** "You can still book Maya like any customer." (kept with the member's page's sentences; the page itself no longer says it). */
  const canBook = (host: string) => put(set.membership.pausedCanBook, MEMBERSHIP_WORDS.pausedCanBook, () => ({ host }));
  /** "Your membership: <the page>", over the link to the member's own page. */
  const yourMembership = (page: string) => word("yourMembership", () => ({ url: page }));

  return {
    /** The language these emails are written in. */
    language,

    // ---- Money: a month is held, a payment did not go through, an amount went back.

    /** The monthly receipt: the amount is held now, when it will be taken, and that cancelling before then costs nothing. */
    receipt: (member: Receiver, given: { host: string; totalCents: number; /** The money of the amounts; US dollars when it is not said. */ currency?: string; minutes: number; endsAt: Date; takenBy: Date; page: string }): Written => ({
      subject: term("receiptSubject", () => ({ host: given.host, amount: moneyText(given.totalCents, given.currency) })),
      text: text(
        member,
        term("receiptMonth", (i) => ({ host: given.host, time: i.time(given.minutes), when: i.when(member, given.endsAt) })),
        term("receiptHeld", (i) => ({ amount: moneyText(given.totalCents, given.currency), when: i.when(member, given.takenBy) })),
        T.receiptCancel,
        yourMembership(given.page),
      ),
    }),

    /** A monthly payment did not go through. `triesAgain`: whether the app tries the card again by itself. */
    paymentFailed: (member: Receiver, given: { host: string; totalCents: number; /** The money of the amounts; US dollars when it is not said. */ currency?: string; why: FailedWhy; triesAgain: boolean; giveUpAt: Date; payPage: string }): Written => ({
      subject: term("failedSubject", () => ({ host: given.host })),
      text: text(
        member,
        together(
          term("failedNotHeld", () => ({ amount: moneyText(given.totalCents, given.currency), host: given.host })),
          given.why === "hold_lost" ? T.failedHoldLost : given.why === "no_card" ? T.failedNoCard : given.why === "approve" ? T.failedApprove : T.failedRefused,
          T.failedUntil,
        ),
        term("failedPayHere", () => ({ url: given.payPage })),
        together(given.triesAgain ? T.failedTryAgain : T.failedNoMoreTries, term("failedGiveUp", (i) => ({ when: i.when(member, given.giveUpAt) }))),
      ),
    }),

    /** A pay-back has gone through: to the card, or paid another way because it could not go to the card (plans/127). `reason`: the pay-back's own, as the database keeps it. */
    payBack: (member: Receiver, given: { host: string; amountCents: number; /** The money of the amounts; US dollars when it is not said. */ currency?: string; reason: string; how: "card" | "by_hand"; page: string }): Written => {
      const amount = moneyText(given.amountCents, given.currency);
      // The reason is a whole sentence of its own, looked up (the area "membership-reasons"): it names the host where she cancelled.
      const reason = payBackReasonFor(given.reason, given.host, set.reasons, language);
      return given.how === "by_hand"
        ? {
            subject: term("payBackByHandSubject", () => ({ amount })),
            text: text(member, together(term("payBackByHand", () => ({ amount, host: given.host, app: APP_NAME })), reason), term("payBackWrite", () => ({ supportEmail: SUPPORT_EMAIL })), given.page),
          }
        : { subject: term("payBackSubject", () => ({ amount })), text: text(member, together(term("payBack", () => ({ amount, host: given.host })), reason), T.payBackDays, given.page) };
    },

    // ---- Paused, and able to resume.

    /** The membership is paused: why, what becomes of its money, and how it can be resumed. To the member. `reason`: as the database keeps it. */
    /**
     * `anew` (plans/182, part 11): what the member agreed to is in another money than her membership of today. Then
     * they come back only as someone who joins, and the last sentence is the one that says so, whatever paused them.
     */
    pausedMember: (member: Receiver, given: { host: string; reason: string; page: string; anew?: boolean; /** What the host wrote for the member with a pause for "no room" (plans/191, rule 2), as its finished sentence: 'Maya's message: "…"'. */ wrote?: string | null }): Written => {
      const { host, reason } = given;
      const why = Object.hasOwn(W.pausedMember, reason) ? (reason as keyof MembershipEmailWords["pausedMember"]) : "other";
      const why_ = put(W.pausedMember[why], MEMBERSHIP_EMAIL.pausedMember[why], () => ({ host }));
      // Her own words follow the reason, in a paragraph of their own.
      const because = reason === "no_room" && given.wrote ? `${why_}\n\n${given.wrote}` : why_;
      const subject = word("pausedSubject", () => ({ host }));
      // Paused with an account (plans/53): the paid month is settled as after an ending, and resuming waits for the account.
      // (For a member whose price is in another money than her membership of today, both of these end in the one
      // sentence that is true for them, "you get her membership as it is then", in place of "at the price you had".)
      if (reason === ACCOUNT_PAUSE) return { subject, text: text(member, because, T.pausedAccountMoney, term(given.anew ? "pausedResumeAnew" : "pausedAccountResume", () => ({ host })), yourMembership(given.page)) };
      // The host is paused for missed calls (plans/99-host-misses-calls.md). Never why she is paused.
      if (reason === HOST_CALLS_PAUSE) return { subject, text: text(member, because, T.pausedCallsMoney, term(given.anew ? "pausedResumeAnew" : "pausedCallsResume", () => ({ host })), yourMembership(given.page)) };
      return {
        subject,
        text: text(
          member,
          because,
          together(reason === "cancel_now" && T.pausedCancelNow, T.pausedNoTime, canBook(host), keepsOwnPrice(reason) && !given.anew ? term("pausedResumeOwnPrice", () => ({ host })) : term("pausedResumeAnew", () => ({ host }))),
          yourMembership(given.page),
        ),
      };
    },

    /** The same pause, to the host. Not written when she herself is not taking calls: that pause has its own email. */
    pausedHost: (host: Receiver, given: { member: string; reason: string; hostPage: string }): Written => {
      const { member, reason } = given;
      const why = Object.hasOwn(W.pausedHost, reason) ? (reason as keyof MembershipEmailWords["pausedHost"]) : "other";
      const because = put(W.pausedHost[why], MEMBERSHIP_EMAIL.pausedHost[why], () => ({ member }));
      const subject = word("pausedHostSubject", () => ({ member }));
      if (reason === ACCOUNT_PAUSE) return { subject, text: text(host, because, T.pausedAccountHost) };
      return { subject, text: text(host, because, W.pausedHostStays, given.hostPage) };
    },

    /**
     * A paused membership can be resumed: the pause of an account is over (plans/53), or the host takes calls again (plans/99).
     *
     * `anew` (plans/182, part 14), as in `pausedMember`: what the member agreed to is in another money than her
     * membership of today. They come back only as someone who joins, so the paragraph says "you get {host}'s
     * membership as it is then" in place of "with the time you had, at the price you had", and keeps the rest.
     */
    canResume: (member: Receiver, given: { host: string; after: "account" | "host_calls"; page: string; anew?: boolean }): Written => ({
      subject: word("canResumeSubject", () => ({ host: given.host })),
      text: text(
        member,
        given.after === "account" ? word("canResumeAccount", () => ({ host: given.host })) : word("takesCallsAgain", () => ({ host: given.host, app: APP_NAME })),
        term(given.anew ? "canResumeHowAnew" : "canResumeHow", () => ({ host: given.host })),
        yourMembership(given.page),
      ),
    }),

    /**
     * Paused for "no room", and her hours hold this membership again (plans/191, rule 3). `anew` as in `canResume`.
     * A member paused for no room comes back at the price they had, as the pause email said.
     */
    roomBack: (member: Receiver, given: { host: string; page: string; anew?: boolean }): Written => ({
      subject: word("roomBackSubject", () => ({ host: given.host })),
      text: text(member, word("roomBack", () => ({ host: given.host })), term(given.anew ? "canResumeHowAnew" : "roomBackHow", () => ({ host: given.host })), yourMembership(given.page)),
    }),

    // ---- Ended for good.

    /** `reason`: why, as the database keeps it. `note`: more for the member alone, already written in their language (a cancellation within 14 days says what goes back and what stays paid for). */
    endedMember: (member: Receiver, given: { host: string; reason: string; note?: string; /** The few words the host sent with her own "End membership" (./end-message.ts). */ hostMessage?: string | null; page: string }): Written => ({
      subject: word("endedSubject", () => ({ host: given.host })),
      text: text(
        member,
        // Her own "End membership" is not given as a reason (the founder, 30 December 2026: "Your membership with Maya Lopez
        // has ended." plus the host's message is sufficient). What she wrote is hers: put in whole, on one line.
        given.reason === ENDED_BY_HOST ? word("endedMemberByHost", () => ({ host: given.host })) : word("endedMember", (i) => ({ host: given.host, reason: i.reason(given.reason) })),
        ...(given.reason === ENDED_BY_HOST && given.hostMessage ? [endMessageLine(given.hostMessage, given.host)] : []),
        ...(given.note ? [given.note, T.endedNoCharge] : [together(T.endedNoCharge, T.endedPaidBack)]),
        given.page,
      ),
    }),

    /** To the host. `reason`: null where she is not told it (a member's bank dispute): neutral words stand in its place. */
    endedHost: (host: Receiver, given: { member: string; reason: string | null; hostPage: string }): Written => ({
      subject: word("endedHostSubject", () => ({ member: given.member })),
      text: text(host, given.reason === null ? word("endedHostNoReason", () => ({ member: given.member })) : given.reason === ENDED_BY_HOST ? word("endedHostByHost", () => ({ member: given.member })) : word("endedHost", (i) => ({ member: given.member, reason: i.reason(given.reason ?? "") })), T.endedHostMoney, given.hostPage),
    }),

    // ---- How a membership comes to exist.

    /** The host invites someone. `link`: the address that carries this invitation. */
    invited: (member: Receiver, given: { host: string; minutes: number; monthlyCents: number; pricePer15Cents: number; /** The money of the amounts; US dollars when it is not said. */ currency?: string; until: Date; link: string; /** How much less a member's time costs than her regular price, in whole percent; left out or null when it is not cheaper. */ percentOff?: number | null; /** The few words she sent with it: they stand first, signed with her name. */ message?: string | null }): Written => ({
      // The heading of the invitation's own page.
      subject: put(set.membership.inviteTitle, MEMBERSHIP_WORDS.inviteTitle, () => ({ host: given.host })),
      text: text(
        member,
        // (What she wrote is hers: it is put in whole, never read as a sentence with blanks. On one line, inside its
        // quotation marks: her line breaks never make a paragraph of the email that looks like ours.)
        ...(given.message ? [`\u201c${given.message.replace(/\s*\n\s*/g, " ")}\u201d \u2013 ${given.host}`] : []),
        term("invited", (i) => ({ host: given.host, time: i.time(given.minutes), monthly: moneyText(given.monthlyCents, given.currency), price: moneyText(given.pricePer15Cents, given.currency) })),
        ...(given.percentOff ? [term("invitedCheaper", () => ({ percent: String(given.percentOff) }))] : []),
        term("invitedUntil", (i) => ({ when: i.when(member, given.until) })),
        given.link,
      ),
    }),

    /** An invitation is over without a joining: taken back by the host, or run out. To the invited person. */
    invitationOverMember: (member: Receiver, given: { host: string; how: "taken_back" | "ran_out" }): Written => ({
      subject: word("inviteOverSubject", () => ({ host: given.host })),
      text: text(member, together(given.how === "ran_out" ? word("inviteRanOut", () => ({ host: given.host })) : word("inviteTakenBack", () => ({ host: given.host })), set.memberTerms.nothingCharged, canBook(given.host))),
    }),

    /** An invitation ran out. To the host. */
    invitationOverHost: (host: Receiver, given: { member: string; hostPage: string }): Written => ({
      subject: word("inviteOverHostSubject", () => ({ member: given.member })),
      text: text(host, word("inviteOverHost", (i) => ({ member: given.member, page: i.named(CONTACTS) })), given.hostPage),
    }),

    /** Someone joined, or came back after a pause. To the host. `ownAccount`: her customers' cards are charged in her own name (plans/78). */
    joined: (host: Receiver, given: { member: string; resumed: boolean; minutes: number; totalCents: number; /** The money of the amounts; US dollars when it is not said. */ currency?: string; ownAccount: boolean; hostPage: string }): Written => ({
      subject: given.resumed ? word("resumedSubject", () => ({ member: given.member })) : word("joinedSubject", () => ({ member: given.member })),
      text: text(
        host,
        together(
          given.resumed
            ? term("joinedResumed", (i) => ({ member: given.member, time: i.time(given.minutes), amount: moneyText(given.totalCents, given.currency) }))
            : term("joinedNew", (i) => ({ member: given.member, time: i.time(given.minutes), amount: moneyText(given.totalCents, given.currency) })),
          W.joinedCanBook,
          given.ownAccount ? T.joinedPaidOwnAccount : T.joinedPaid,
        ),
        given.hostPage,
      ),
    }),

    // ---- The renewal: stopped, and switched back on.

    /** The renewal is stopped, by the member or by the host. To the member, who keeps the month they paid for. */
    renewalStoppedMember: (member: Receiver, given: { host: string; by: "member" | "host"; endsAt: Date; page: string }): Written => {
      const { host } = given;
      const own = given.by === "member";
      return {
        subject: own ? term("stoppedByMemberSubject", () => ({ host })) : term("stoppedByHostSubject", () => ({ host })),
        text: text(
          member,
          together(own ? term("stoppedByMember", () => ({ host })) : term("stoppedByHost", () => ({ host })), term("stoppedUntil", (i) => ({ when: i.when(member, given.endsAt) }))),
          own ? term("stoppedChangeMind", (i) => ({ button: i.named(KEEP) })) : T.stoppedPausedCosts,
          given.page,
        ),
      };
    },

    /** The member stopped the renewal. To the host, with the day in her own time zone. */
    renewalStoppedHost: (host: Receiver, given: { member: string; endsAt: Date; hostPage: string }): Written => ({
      subject: word("stoppedHostSubject", () => ({ member: given.member })),
      text: text(host, term("stoppedHost", (i) => ({ member: given.member, when: i.when(host, given.endsAt) })), given.hostPage),
    }),

    /** One side takes its stop back. To the member, saying how things really stand: with another stop still there (`left`), it is still paused at the month's end. */
    renewalBackMember: (member: Receiver, given: { host: string; by: "member" | "host"; left: StillStopped; page: string }): Written => {
      const { host, left } = given;
      const said =
        left === "host"
          ? term("backMemberHostStop", () => ({ host }))
          : left === "declined"
            ? term("backMemberDeclined", (i) => ({ host, button: i.named(NO_THANKS) }))
            : left === "member"
              ? term("backMemberOwnStop", (i) => ({ host, button: i.named(KEEP) }))
              : left === "offer_off"
                ? term("backMemberOfferOff", (i) => ({ host, button: i.named(KEEP) }))
                : given.by === "member"
                  ? term("backMemberByMember", () => ({ host }))
                  : term("backMemberByHost", () => ({ host }));
      return { subject: left ? word("backStillSubject", () => ({ host })) : word("backGoesOnSubject", () => ({ host })), text: text(member, said, given.page) };
    },

    /** The same, to the host. */
    renewalBackHost: (host: Receiver, given: { member: string; by: "member" | "host"; left: StillStopped; hostPage: string }): Written => {
      const { member, left } = given;
      const said =
        left === "host"
          ? term("backHostHostStop", () => ({ member }))
          : left === "declined"
            ? term("backHostDeclined", (i) => ({ member, button: i.named(NO_THANKS) }))
            : left === "member"
              ? term("backHostOwnStop", () => ({ member }))
              : left === "offer_off"
                ? term("backHostOfferOff", (i) => ({ member, button: i.named(KEEP) }))
                : given.by === "member"
                  ? term("backHostByMember", () => ({ member }))
                  : term("backHostByHost", () => ({ member }));
      const subject = left ? word("backHostStillSubject", () => ({ member })) : given.by === "member" ? word("backHostKeepsSubject", () => ({ member })) : word("backHostGoesOnSubject", () => ({ member }));
      return { subject, text: text(host, said, given.hostPage) };
    },

    // ---- The host changes what her membership costs or gives.

    /**
     * The host lowered the member price: this member pays less from their next month, for the same time.
     * `openOffer`: an offer of less time that still waits for an answer, with what a month of it would cost; then
     * there is no "next month for the same time" to promise (plans/134). `openMonthCents`: the amount of a month
     * whose payment is open now, which it keeps.
     */
    lowerPrice: (member: Receiver, given: { host: string; pricePer15Cents: number; monthlyCents: number; beforeCents: number; /** The money of the amounts; US dollars when it is not said. */ currency?: string; minutes: number; openMonthCents: number | null; openOffer: { minutes: number; monthlyCents: number } | null; page: string }): Written => {
      const { host, openOffer } = given;
      const subject = term("priceSubject", () => ({ host }));
      if (openOffer) return { subject, text: text(member, term("priceWithOffer", (i) => ({ host, price: moneyText(given.pricePer15Cents, given.currency), time: i.time(openOffer.minutes), amount: moneyText(openOffer.monthlyCents, given.currency) })), given.page) };
      const openMonthCents = given.openMonthCents;
      return {
        subject,
        text: text(
          member,
          together(
            term("priceLowered", () => ({ host })),
            openMonthCents !== null
              ? term("priceOpenMonth", (i) => ({ open: moneyText(openMonthCents, given.currency), amount: moneyText(given.monthlyCents, given.currency), time: i.time(given.minutes) }))
              : term("priceNextMonth", (i) => ({ amount: moneyText(given.monthlyCents, given.currency), before: moneyText(given.beforeCents, given.currency), time: i.time(given.minutes) })),
            T.priceNoChange,
          ),
          given.page,
        ),
      };
    },

    /** The host offers this member less time instead of a pause (plans/134). `link`: the member's page, with this offer's own mark. */
    lessOffer: (member: Receiver, given: { host: string; offeredMinutes: number; minutesNow: number; offeredCents: number; nowCents: number; /** The money of the amounts; US dollars when it is not said. */ currency?: string; answerBy: Date; link: string }): Written => ({
      subject: word("lessOfferSubject", () => ({ host: given.host })),
      text: text(
        member,
        term("lessOffer", (i) => ({ host: given.host, offered: i.time(given.offeredMinutes), now: i.time(given.minutesNow), offeredAmount: moneyText(given.offeredCents, given.currency), nowAmount: moneyText(given.nowCents, given.currency), when: i.when(member, given.answerBy) })),
        T.lessOfferElse,
        T.lessOfferStays,
        given.link,
      ),
    }),

    /** What became of an offer of less time. To the member. */
    lessOutcomeMember: (member: Receiver, given: { host: string; outcome: "accepted" | "declined" | "taken_back_kept" | "taken_back_paused"; minutes: number; page: string }): Written => {
      const { host, outcome } = given;
      const said =
        outcome === "accepted"
          ? term("lessAccepted", (i) => ({ time: i.time(given.minutes), host }))
          : outcome === "declined"
            ? term("lessDeclined", () => ({ host }))
            : outcome === "taken_back_kept"
              ? term("lessTakenBackKept", () => ({ host }))
              : term("lessTakenBackPaused", () => ({ host }));
      return { subject: word("lessOutcomeSubject", () => ({ host })), text: text(member, said, given.page) };
    },

    /** The same, to the host. */
    lessOutcomeHost: (host: Receiver, given: { member: string; outcome: "accepted" | "declined" | "taken_back_kept" | "taken_back_paused"; minutes: number; hostPage: string }): Written => {
      const { member, outcome } = given;
      const said =
        outcome === "accepted"
          ? term("hostAccepted", (i) => ({ member, time: i.time(given.minutes) }))
          : outcome === "declined"
            ? term("lessHostDeclined", () => ({ member }))
            : outcome === "taken_back_kept"
              ? term("lessHostTakenBackKept", () => ({ member }))
              : term("lessHostTakenBackPaused", () => ({ member }));
      return { subject: word("lessOutcomeHostSubject", () => ({ member })), text: text(host, said, given.hostPage) };
    },

    /** The host offers this member more time a month (plans/133): what it would cost, from when, and that nothing changes without a yes. */
    moreOffer: (member: Receiver, given: { host: string; offeredMinutes: number; minutesNow: number; offeredCents: number; nowCents: number; /** The money of the amounts; US dollars when it is not said. */ currency?: string; answerBy: Date; page: string }): Written => ({
      // The heading of that offer on the member's own page.
      subject: put(set.membership.moreTitle, MEMBERSHIP_WORDS.moreTitle, () => ({ host: given.host })),
      text: text(
        member,
        term("moreOffer", (i) => ({ host: given.host, offered: i.time(given.offeredMinutes), now: i.time(given.minutesNow), offeredAmount: moneyText(given.offeredCents, given.currency), nowAmount: moneyText(given.nowCents, given.currency), when: i.when(member, given.answerBy) })),
        T.moreOfferElse,
        given.page,
      ),
    }),

    /** The member accepted more time: the new amount, the day it is first held, and how to stop it. */
    moreAcceptedMember: (member: Receiver, given: { host: string; minutes: number; monthlyCents: number; /** The money of the amounts; US dollars when it is not said. */ currency?: string; from: Date; page: string }): Written => ({
      subject: term("moreAcceptedSubject", (i) => ({ host: given.host, time: i.time(given.minutes) })),
      text: text(member, term("moreAccepted", (i) => ({ time: i.time(given.minutes), host: given.host, when: i.when(member, given.from), amount: moneyText(given.monthlyCents, given.currency) })), T.moreAcceptedCancel, given.page),
    }),

    /** The same, to the host: that they accepted. */
    moreAcceptedHost: (host: Receiver, given: { member: string; minutes: number; hostPage: string }): Written => ({
      subject: word("moreAcceptedHostSubject", () => ({ member: given.member })),
      text: text(host, term("hostAccepted", (i) => ({ member: given.member, time: i.time(given.minutes) })), given.hostPage),
    }),

    /** "No thanks" to an offer of more time. To the host. */
    moreDeclinedHost: (host: Receiver, given: { member: string; minutes: number; hostPage: string }): Written => ({
      subject: word("moreOutcomeHostSubject", () => ({ member: given.member })),
      text: text(host, term("moreHostDeclined", (i) => ({ member: given.member, time: i.time(given.minutes) })), given.hostPage),
    }),

    /** The host took an offer of more time back. To the member. */
    moreTakenBackMember: (member: Receiver, given: { host: string; minutes: number; page: string }): Written => ({
      subject: word("moreOutcomeSubject", () => ({ host: given.host })),
      text: text(member, term("moreTakenBack", (i) => ({ host: given.host, time: i.time(given.minutes) })), given.page),
    }),

    /** The host switched her membership off: this member keeps the month they paid for, and is paused when it ends unless it is on again and they keep it. */
    /**
     * `noKeep` (plans/182, part 11): it was switched off because the money of her price changed with a move. The
     * sentence about keeping it is then left out: this member cannot keep a membership in another money (ending.ts,
     * `undoStop`), and the email promises nothing it cannot hold. Everything else is the same email.
     */
    offerOff: (member: Receiver, given: { host: string; endsAt: Date; page: string; noKeep?: boolean }): Written => ({
      subject: word("offerOffSubject", () => ({ host: given.host })),
      text: text(member, term("offerOff", (i) => ({ host: given.host, when: i.when(member, given.endsAt) })), ...(given.noKeep ? [] : [term("offerOffKeep", (i) => ({ host: given.host, button: i.named(KEEP) }))]), given.page),
    }),

    // ---- The reminder before a month ends.

    /**
     * How much time is left, the moment it expires, and what comes then: the next payment, an offer of less time to
     * answer, or a pause. `facts`: what the reminder says, as it is kept beside the email
     * (src/lib/notifications/membership-reminder-facts.ts): the sentences are filled from those very facts, so the
     * words and the facts cannot say two things. `host`: null for a host with no name to show. `exception`: the
     * month has time that came back because the host cancelled a call.
     */
    reminder: (member: Receiver, given: { host: string | null; facts: ReminderFacts; /** The money of the amounts; US dollars when it is not said. */ currency?: string; endsAt: Date; minutesLeft: number; exception: boolean; page: string }): Written => {
      const { facts, page } = given;
      const ends = (i: Inside) => i.when(member, given.endsAt);
      const subject = put(T.reminderSubject[facts.kind], MEMBERSHIP_EMAIL_TERMS.reminderSubject[facts.kind], (i) => ({ host: i.host(given.host) }));
      // (The time left is said as of the moment of writing: a booking made before this is read uses some of it.)
      const first = together(
        term("reminderEnds", (i) => ({ host: i.host(given.host), when: ends(i), time: i.time(given.minutesLeft) })),
        facts.goesBack ? T.reminderUnusedGoesBack : T.reminderUnusedExpires,
        !facts.goesBack && given.exception && term("reminderException", (i) => ({ host: i.host(given.host) })),
      );
      if (facts.kind === "renewal") {
        return { subject, text: text(member, first, term("reminderRenewal", (i) => ({ amount: moneyText(facts.totalCents, given.currency), time: i.time(facts.minutes), when: ends(i) })), term("reminderCancelHere", (i) => ({ button: i.named(CANCEL), url: page }))) };
      }
      if (facts.kind === "offer") {
        // An offer is named by its numbers and by the link that carries its own id.
        return {
          subject,
          text: text(member, first, term("reminderOffer", (i) => ({ host: i.host(given.host), when: ends(i), time: i.time(facts.offeredMinutes), amount: moneyText(facts.offeredTotalCents, given.currency) })), word("reminderAnswerHere", () => ({ url: `${page}?offer=${facts.offerId}` }))),
        };
      }
      const reason: PauseReason = facts.reason;
      return { subject, text: text(member, first, together(put(T.reminderPaused[reason], MEMBERSHIP_EMAIL_TERMS.reminderPaused[reason], (i) => ({ button: i.named(NO_THANKS) })), T.reminderPausedCosts), yourMembership(page)) };
    },
  };
}

export type MembershipEmails = ReturnType<typeof membershipEmails>;
