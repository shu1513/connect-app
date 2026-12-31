/**
 * What a host reads about her own membership and her members, picked and filled in
 * (plans/45-phone-apps/13b-a-hosts-memberships.md): the "Membership" part of Hosting, the page
 * that shows a change before it is saved, and what she is told after each button. One set for the
 * website's three files (src/app/host/membership.tsx, src/app/host/membership/page.tsx,
 * src/app/host/membership-actions.ts) and for the phone app, which is sent the same ones.
 * Plain words and plain logic: nothing here reads anything.
 *
 * The sentences themselves are in ./host-sentences.ts, each written whole, as the areas "host-membership" and
 * "host-membership-terms" (plans/171-the-app-in-your-language/04-everything-else.md, piece 4d). `hostSaid` picks
 * the sentence for a case and fills its blanks, in the reader's language: a page or the door asks
 * `hostSaidIn(language)` (./host-said.ts). A sentence that stresses some words, or names an exact moment, is
 * handed out in parts: the website writes a moment in the browser's time zone, the phone in its own.
 *
 * `HOST_WORDS` and `HOST_APP_WORDS`, below, are the same in English under their old names, for whoever still reads
 * them: the check scripts and the tests that hold the English word for word.
 *
 * Not here: the refusals of the money functions (offers.ts, ending.ts, join.ts), which know their own sentences
 * (the area "membership-refusals"); a member's own sentences (member-words.ts: its reasons for a pause say "you
 * cancelled it", and are never a host's); and the website's own ways around (the area "host-membership-web").
 */
import { hourOf } from "@/lib/home/hourly-price";
import { ACCOUNT_WORDS } from "@/lib/account/account-words";
import { APP_WORDS } from "@/lib/home/app-words";
import { INVITE_PAGE_WORDS } from "@/lib/home/invite-words";
import type { Part } from "@/lib/booking/book-words";
import { FEWER_HOURS_WORDS, type FewerHoursWords } from "@/lib/booking/fewer-hours-words";
import { CALL_WORDS } from "@/lib/home/call-words";
import { sentenceLanguage } from "@/lib/home/day-names";
import { HOME_CALENDAR_WORDS } from "@/lib/home/home-calendar-words";
import { HOST_PROFILE_WORDS } from "@/lib/home/host-profile-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { LENGTH_WORDS, lengthSaid } from "@/lib/home/length-words";
import { NOTIFY_WORDS } from "@/lib/home/notify-words";
import { say, type Values } from "@/lib/home/say";
import { sentenceParts } from "@/lib/home/sentence-parts";
import { formatMoney } from "@/lib/payments/access";
import { HOST_MEMBERSHIP_REFUSALS, HOST_MEMBERSHIP_TERMS, HOST_MEMBERSHIP_WORDS, type HostMembershipTerms, type HostMembershipWords } from "./host-sentences";
import { MEMBERSHIP_WORDS } from "./member-sentences";
import { MEMBERSHIP_REFUSALS, type MembershipRefusals } from "./refusal-words";

/** Why a host cannot offer a membership, where the form would be. */
export type CannotOffer = "no_page" | "free_calls" | "payouts";

/**
 * Whether a member's month renews, as their row says it. Said as it is: a renewal that a stop,
 * the founder's switch or an unanswered offer stands in the way of is never promised.
 */
export type Renewal = "stopped" | "not_open" | "offer" | "renews";

/** What the page that shows a change is about: switching the membership off, changing it, or offering it for the first time. */
export type ChangeKind = "switch_off" | "switch_on" | "change" | "first_offer";

/**
 * The sentences `hostSaid` picks from, as said to one reader: the two areas of a host's membership, the area
 * "lengths" for member time ("2 hours 30 minutes"), and eleven sentences that stand in other areas already.
 */
export type HostSet = {
  words: HostMembershipWords;
  terms: HostMembershipTerms;
  /** The two reasons she cannot offer a membership that saving one is also refused with (the area "membership-refusals"). */
  refusals: Pick<MembershipRefusals, "callsFree" | "payoutsNotReady">;
  lengths: typeof LENGTH_WORDS;
  /** "A member", "Pause after this month", "Pause now" and "Do not change anything", as the step "Fewer hours" says them (the area "fewer-hours"). */
  fewer: Pick<FewerHoursWords, "aMemberFirst" | "pauseLater" | "pauseNow" | "cancel">;
  /** The mark "Paused", as a member's own pages say it (the area "membership"). */
  paused: string;
  /** "Not yet" (the area "host-profile"), "Saved." ("notify"), "Close" ("home-calendar"), and "Something went wrong. Nothing was changed. Please try again." ("call"). */
  notYet: string;
  nowSaved: string;
  close: string;
  save: string;
  wentWrong: string;
  /** "Not now" (the area "app") and "Invite" (the area "invite"): the two buttons of what "Invite Sam to my membership" asks first. */
  notNow: string;
  invite: string;
};

/** The same in English, as it is written in the code. */
export const ENGLISH_HOST: HostSet = {
  words: HOST_MEMBERSHIP_WORDS,
  terms: HOST_MEMBERSHIP_TERMS,
  refusals: MEMBERSHIP_REFUSALS,
  lengths: LENGTH_WORDS,
  fewer: FEWER_HOURS_WORDS,
  paused: MEMBERSHIP_WORDS.standing.paused,
  notYet: HOST_PROFILE_WORDS.notYet,
  nowSaved: NOTIFY_WORDS.nowSaved,
  close: HOME_CALENDAR_WORDS.close,
  save: ACCOUNT_WORDS.save,
  wentWrong: CALL_WORDS.wentWrong,
  notNow: APP_WORDS.notNow,
  invite: INVITE_PAGE_WORDS.button,
};

/**
 * Every sentence a host reads about her membership for one reader: `set` is the sentences in the reader's
 * language, `language` that language. Each entry is a finished sentence, or a function that picks the sentence for
 * a case and fills its blanks; one that names a moment or stresses words gives the sentence in parts.
 *
 * Money is written as everywhere (`formatMoney`). Member time that stands INSIDE a sentence is written in that
 * sentence's language: English while the sentence still waits for its translation, so that nobody reads a sentence
 * that is half one language and half another.
 *
 * `currency`: the money of this host's price, which her membership is offered in
 * (plans/182-a-hosts-own-currency.md, part 7). US dollars when none is handed in. What is about ONE member (their
 * own price, what more time would cost them) takes that member's money, `of`, which may be an older one.
 */
export function hostSaid(set: HostSet, language: Language, currency: string = "usd") {
  const { words: W, terms: T } = set;
  const [EW, ET] = [HOST_MEMBERSHIP_WORDS, HOST_MEMBERSHIP_TERMS];
  /** Member time inside a sentence: "2 hours", "2 hours 30 minutes". `said`: the sentence as the reader gets it; `english`: the same entry as written in the code. */
  const length = (minutes: number, said: string, english: string): string => {
    const written = sentenceLanguage(said, english, language);
    return written === ENGLISH ? lengthSaid(LENGTH_WORDS, minutes, ENGLISH) : lengthSaid(set.lengths, minutes, written);
  };
  /** A sentence with marks, cut into the parts a page draws. `moments`: for each mark that stands for a moment, the moment. */
  const parts = (sentence: string, values: Values, moments: Record<string, Date> = {}): Part[] => sentenceParts(sentence, values, Object.fromEntries(Object.entries(moments).map(([mark, at]) => [mark, at.toISOString()])), language);
  const money = (cents: number, of: string = currency) => formatMoney(cents, of);

  return {
    /** The language these sentences are said in. */
    language,

    // ---- The "Membership" part of Hosting.
    title: W.title,
    /** Memberships were never opened for this host: this, and nothing else. */
    notOpenYet: W.notOpenYet,
    /** The founder's switch is off while she has a membership or members. */
    notOpenNow: W.notOpenNow,

    // ---- How her offer stands.
    /** `of`: the money her offer is written in. (Her regular price is beside it only while it is in the same money: host-page.ts.) */
    offerOn: (monthlyCents: number, minutes: number, pricePer15Cents: number, regularMonthCents: number | null, of?: string): Part[] =>
      regularMonthCents === null
        ? parts(T.offerOn, { amount: money(monthlyCents, of), time: length(minutes, T.offerOn, ET.offerOn), price: money(hourOf(pricePer15Cents), of) })
        : parts(T.offerOnRegular, { amount: money(monthlyCents, of), time: length(minutes, T.offerOnRegular, ET.offerOnRegular), price: money(hourOf(pricePer15Cents), of), regular: money(regularMonthCents, of) }),
    offerOff: W.offerOff,
    /** On the closed row: "Not offered", "On" or "Off". */
    rowNotOffered: W.rowNotOffered,
    rowOn: W.rowOn,
    rowOff: W.rowOff,
    switchOff: W.switchOff,
    /** `placesLeft` is said only while her offer is on. */
    room: (hoursMinutes: number, promisedMinutes: number, placesLeft: number | null) =>
      placesLeft === null
        ? say(W.room, { offered: length(hoursMinutes, W.room, EW.room), used: length(promisedMinutes, W.room, EW.room) }, language)
        : say(W.roomPlaces, { offered: length(hoursMinutes, W.roomPlaces, EW.roomPlaces), used: length(promisedMinutes, W.roomPlaces, EW.roomPlaces), places: placesLeft }, language),
    cannotOffer: {
      no_page: W.setUpPage,
      free_calls: set.refusals.callsFree,
      payouts: set.refusals.payoutsNotReady,
    } satisfies Record<CannotOffer, string>,

    // ---- The form that asks what a change would do.
    formOn: W.formOn,
    // (The label says "in US dollars" only of a price that is: a host with another money reads it from her regular price, "A$40.00".)
    formPrice: (regularPricePer15Cents: number | null, of?: string) => {
      const own = (of ?? currency) !== "usd";
      if (!regularPricePer15Cents) return own ? W.formPriceOwn : W.formPrice;
      return say(own ? W.formPriceRegularOwn : W.formPriceRegular, { price: money(hourOf(regularPricePer15Cents), of) }, language);
    },
    formTime: W.formTime,
    /** One time of the form's list, drawn alone: written the reader's way at once. */
    formTimeChoice: (minutes: number) => lengthSaid(set.lengths, minutes, language),
    /** Under the two fields: the way to her calendar, where the box for new hours opens with "Members only" chosen (the founder, 14 December 2026). */
    memberHoursAdd: W.memberHoursAdd,
    memberHoursNow: (weeklyMinutes: number) => say(W.memberHoursNow, { time: length(weeklyMinutes, W.memberHoursNow, EW.memberHoursNow) }, language),
    formCreate: W.formCreate,
    formOffer: W.formOffer,
    /** The same button while her membership is on: a change of its price or its time. ("Save" stands in the area "account".) */
    formSave: set.save,
    memberHoursTitle: W.memberHoursTitle,
    formPriceShort: W.formPriceShort,
    formPer: W.formPer,
    switchOffRow: W.switchOffRow,

    // ---- Her open invitations, counted, and the way to her list of people, where they are seen and taken back.
    invitations: (n: number) => say(W.invitations, { count: n }, language),
    seeInvitations: W.seeInvitations,

    // ---- Her members.
    membersTitle: W.membersTitle,
    noMembers: W.noMembers,
    /** Where a member's account no longer gives a name. */
    aMember: set.fewer.aMemberFirst,
    pausedMark: set.paused,
    /** Drawn as the day alone, without the hour, on the website and in the apps (the founder, 16 December 2026). */
    memberSince: (since: Date): Part[] => parts(W.memberSince, {}, { when: since }),
    /** The member's own time and price, which may be an older one than her offer's. */
    ownTerms: (minutes: number, pricePer15Cents: number, of?: string) => say(T.ownTerms, { time: length(minutes, T.ownTerms, ET.ownTerms), price: money(hourOf(pricePer15Cents), of) }, language),
    /** Paused. With an account: never which of the two, and never why. For every other pause the host is given no reason. */
    memberPaused: (withAccount: boolean) => (withAccount ? T.memberPausedAccount : T.memberPaused),
    atCardStep: W.atCardStep,
    unpaid: T.unpaid,
    beingTaken: T.beingTaken,
    timeLeft: (minutesLeft: number, endsAt: Date, renewal: Renewal): Part[] => parts(W.timeLeft[renewal], { time: length(minutesLeft, W.timeLeft[renewal], EW.timeLeft[renewal]) }, { when: endsAt }),
    theyCancelled: W.theyCancelled,
    offerSwitchedOff: W.offerSwitchedOff,
    saidNo: W.saidNo,
    youPaused: W.youPaused,
    undo: W.undo,
    /** Beside "Undo" while the member's own cancelling, or the stop from her switching the membership off, is there too. */
    undoOtherStop: W.undoOtherStop,
    offered: (offeredMinutes: number) => say(W.offered, { time: length(offeredMinutes, W.offered, EW.offered) }, language),
    takeBackKeep: W.takeBackKeep,
    takeBackPause: W.takeBackPause,
    // ---- An offer of more time to one member (plans/133).
    // Her own "Offer less time", for a member who has more than her membership's time (plans/134).
    lessButton: W.lessButton,
    lessSend: W.lessSend,
    lessWhat: T.lessWhat,
    lessSent: T.lessSent,
    moreButton: W.moreButton,
    moreLabel: W.moreLabel,
    moreChoice: (minutes: number, monthlyCents: number, of?: string) => say(W.moreChoice, { time: length(minutes, W.moreChoice, EW.moreChoice), amount: money(monthlyCents, of) }, language),
    moreSend: W.moreSend,
    moreWhat: T.moreWhat,
    moreNoRoom: W.moreNoRoom,
    moreOffered: (offeredMinutes: number, minutesNow: number) => say(W.moreOffered, { offered: length(offeredMinutes, W.moreOffered, EW.moreOffered), now: length(minutesNow, W.moreOffered, EW.moreOffered) }, language),
    moreTakeBack: W.moreTakeBack,
    pauseAfterMonth: set.fewer.pauseLater,
    /** The same button for a member whose month is still to be paid: the open payment is cancelled, and they are paused at once. */
    pauseNow: set.fewer.pauseNow,
    end: W.end,
    /**
     * The question before "End membership", on the website and in the apps (the founder, 16 December 2026: a pop-up,
     * "Are you sure you want to…", in place of the tick "End it for good"). `name` is the member as the list names
     * them; null where the list says "A member". It names the member, so that the "yes" is for that row and no other.
     */
    endAskTitle: (name: string | null) => (name === null ? W.endAskTitleNoName : say(W.endAskTitle, { name }, language)),
    endAsk: T.endAsk,
    endAskNo: set.notYet,
    /** The hint in that question's box for a few words to the member (plans/196-a-message-when-she-ends-a-membership.md): the invitation's own hint. */
    endAskHint: (name: string | null) => (name === null ? W.messageHintNoName : say(W.inviteMessageHint, { name }, language)),

    // ---- The page that shows a change before it is saved.
    cannotSaveTitle: W.cannotSaveTitle,
    /** What was typed is no price and no time at all. */
    enterPriceAndTime: W.enterPriceAndTime,
    nothingChanged: W.nothingChanged,
    changeTitle: (kind: ChangeKind) => W.changeTitle[kind],
    nothingToSave: W.nothingToSave,
    /** What switching the membership off does, point by point. Each number is of memberships. */
    offPoints: (input: { invitationsTakenBack: number; renewalsStopping: number; pausedAtOnce: number }): Part[][] => [
      parts(T.offNobody, {}),
      ...(input.invitationsTakenBack > 0 ? [[say(T.offInvitations, { count: input.invitationsTakenBack }, language)]] : []),
      ...(input.renewalsStopping > 0 ? [[say(T.offRenewals, { count: input.renewalsStopping }, language)]] : []),
      ...(input.pausedAtOnce > 0 ? [[say(T.offPausedAtOnce, { count: input.pausedAtOnce }, language)]] : []),
      [T.offOnAgain],
    ],
    /**
     * What offering the membership, or changing its price or time, does, point by point.
     * `loweredFromPer15Cents` is the price the members who will pay less pay now, when it is the
     * same for all of them; `paying` is every member who pays, those among them too.
     */
    changePoints: (input: {
      monthlyCents: number;
      minutes: number;
      pricePer15Cents: number;
      regularMonthCents: number | null;
      newInvitations: boolean;
      invitationsTakenBack: number;
      lowered: number;
      loweredFromPer15Cents: number | null;
      lessPerMonthCents: number;
      lessForHostCents: number;
      paying: number;
    }): Part[][] => [
      input.regularMonthCents === null
        ? parts(T.changePay, { amount: money(input.monthlyCents), time: length(input.minutes, T.changePay, ET.changePay), price: money(hourOf(input.pricePer15Cents)) })
        : parts(T.changePayRegular, { amount: money(input.monthlyCents), time: length(input.minutes, T.changePayRegular, ET.changePayRegular), price: money(hourOf(input.pricePer15Cents)), regular: money(input.regularMonthCents) }),
      ...(input.newInvitations ? [[T.changeNewInvitations]] : []),
      ...(input.invitationsTakenBack > 0 ? [[say(T.changeInvitations, { count: input.invitationsTakenBack }, language)]] : []),
      ...(input.lowered > 0
        ? [
            [
              input.loweredFromPer15Cents !== null
                ? say(T.changeLowered, { count: input.lowered, from: money(hourOf(input.loweredFromPer15Cents)), price: money(hourOf(input.pricePer15Cents)), less: money(input.lessPerMonthCents), lessForHost: money(input.lessForHostCents) }, language)
                : say(T.changeLoweredMixed, { count: input.lowered, price: money(hourOf(input.pricePer15Cents)), less: money(input.lessPerMonthCents), lessForHost: money(input.lessForHostCents) }, language),
            ],
          ]
        : []),
      ...(input.paying > input.lowered ? [[input.lowered === 0 ? T.changeNothingForMembers : T.changeNothingForOthers]] : []),
      [T.changeRunningMonth],
    ],
    save: W.save,
    doNotChange: set.fewer.cancel,

    // ---- What a host is told after a step (the website shows it above Hosting).
    savedSwitchedOff: T.savedSwitchedOff,
    saved: W.saved,
    /** Saved as off while it was off already. */
    savedStillOff: set.nowSaved,
    pausedAfterMonth: T.pausedAfterMonth,
    /** The pause is saved, and how it stands could not be read afterwards. */
    pausedNotRead: T.pausedNotRead,
    pausedAtOnce: T.pausedAtOnce,
    undone: T.undone,
    ended: T.ended,
    tookBackKept: T.tookBackKept,
    tookBackPaused: T.tookBackPaused,
    moreSent: T.moreSent,
    moreTookBack: T.moreTookBack,
    wrong: set.wentWrong,

    // ---- Her list of people, and the page about one person (src/lib/people/people-words.ts chooses which of these it is).
    /** An open invitation: "Invited to your membership. The invitation is open until <the moment>." */
    invitedOpen: (expiresAt: Date): Part[] => parts(W.invitedOpen, {}, { when: expiresAt }),
    takeBackInvitation: W.takeBackInvitation,
    /** On the page about one person, in the open: "Member since <the day>". */
    memberSinceDay: (since: Date): Part[] => parts(W.memberSinceDay, {}, { when: since }),
    manage: W.manage,
    /** The app's words for folding the member's row shut again. */
    manageClose: set.close,
    /**
     * "Invite Sam to my membership". `name`: the person's name, or the stand-in for one that cannot be shown, given
     * the language their name stands in: that of this sentence, so that a sentence that waits is English whole.
     */
    invite: (name: (inside: Language) => string) => say(W.invite, { name: name(sentenceLanguage(W.invite, EW.invite, language)) }, language),
    /** "Offer Sam a membership", for a host who has none yet, and the heading of the form it opens (plans/199). `name`: as for "Invite …". */
    offerAfterCall: (name: (inside: Language) => string) => say(W.offerAfterCall, { name: name(sentenceLanguage(W.offerAfterCall, EW.offerAfterCall, language)) }, language),
    myMembership: W.myMembership,
    /**
     * What that button asks before anything is sent (plans/195-invite-with-a-message.md): its heading, what her
     * members pay and get, the hint in the box for a few words, and its two buttons.
     */
    inviteAsk: (name: (inside: Language) => string, monthlyCents: number, minutes: number) => ({
      title: say(W.inviteAsk, { name: name(sentenceLanguage(W.inviteAsk, EW.inviteAsk, language)) }, language),
      what: say(W.inviteAskWhat, { amount: money(monthlyCents), time: length(minutes, W.inviteAskWhat, EW.inviteAskWhat) }, language),
      hint: say(W.inviteMessageHint, { name: name(sentenceLanguage(W.inviteMessageHint, EW.inviteMessageHint, language)) }, language),
      yes: set.invite,
      notNow: set.notNow,
    }),
    /** What the two buttons answer. */
    invited: W.invited,
    invitationTakenBack: W.invitationTakenBack,
    /** "Save and invite Sam" pressed in a browser that is signed in to another account by now. */
    otherAccount: W.otherAccount,

    /**
     * The sentences that are the phone app's alone (plans/45-phone-apps/13b-a-hosts-memberships.md, second piece).
     * Three kinds:
     *
     * - How her offer stands where the apps offer nothing ("on, but nothing is bought in the app" and "off"): that
     *   it is on, off or not there, and no price and no time of it. A member's own terms stay on their row.
     * - The questions the app asks once more. The website asks with a tick, or not at all.
     * - What is said after a step, kept to what the record says at that moment. The website's sentences also say
     *   that calls were cancelled, time was paid back and an email was sent; all of that follows the step and is
     *   not certain when the step answers.
     */
    app: {
      // ---- How her offer stands, where the apps offer nothing.
      offerOn: W.appOfferOn,
      offerOff: W.appOfferOff,
      noOffer: W.noOffer,
      /** The app reads what is stored about her payout account and asks Stripe nothing: said as what was last known. */
      payoutsLastKnown: W.payoutsLastKnown,

      // ---- The questions.
      // (The question before "End membership" is the website's own: `endAskTitle` and `endAsk`.)
      surePauseNowTitle: W.surePauseNowTitle,
      /** After the website's own sentence about a payment that is still open ("Pausing them cancels that payment and pauses them at once."). */
      pauseNowStands: T.pauseNowStands,
      surePauseTitle: W.surePauseTitle,
      pauseAfterMonth: T.appPauseAfterMonth,
      /** Where the member has an offer of less time they have not answered: the pause closes it for good. */
      pauseClosesOffer: T.pauseClosesOffer,
      pauseClosesMore: T.pauseClosesMore,
      /** A question's words: the member's name, stressed, then what the pause does, each a whole sentence. */
      sureAbout: (name: string, what: readonly string[]): Part[] => parts(W.sureAbout, { name, what: what.join(" ") }),

      // ---- What a host is told after a step.
      pausedNow: T.appPausedNow,
      pausedAfterMonth: T.appPausedAfterMonth,
      /** The pause is saved, and how it stands could not be read afterwards. */
      renewalStopped: T.appRenewalStopped,
      undone: T.appUndone,
      ended: T.appEnded,
      tookBackKept: T.appTookBackKept,
      tookBackPaused: T.appTookBackPaused,

      // ---- The page that shows a change before it is saved.
      /** What was typed is not a price in whole cents: what it was taken as, said before anything is saved. */
      priceTakenAs: (pricePer15Cents: number) => say(T.priceTakenAs, { price: money(hourOf(pricePer15Cents)) }, language),
    },
  };
}
export type HostSaid = ReturnType<typeof hostSaid>;

const ENGLISH_SAID = hostSaid(ENGLISH_HOST, ENGLISH);

/**
 * The same sentences in English under their old name, each built on the areas' own English: for whoever still
 * reads them (the check scripts, and the tests that hold the English word for word). A page and the door read
 * `hostSaidIn(language)` instead.
 *
 * `confirmFirst` is what "End membership" is refused with when it did not come from the "yes" of its question:
 * a refusal of her own step (the area "host-membership-refusals").
 */
export const HOST_WORDS = {
  ...ENGLISH_SAID,
  confirmFirst: HOST_MEMBERSHIP_REFUSALS.confirmFirst,
} as const;

/**
 * The phone app's own sentences in English under their old name, with the three refusals of the app's own
 * addresses, each of which says that nothing was changed: `movedOn` is the money functions' own (the area
 * "membership-refusals"), the other two are the area "host-membership-refusals".
 */
export const HOST_APP_WORDS = {
  ...ENGLISH_SAID.app,
  /** The month, or what pausing would do to it, is no longer what the host was shown. */
  movedOn: MEMBERSHIP_REFUSALS.movedOn,
  /** Taking an offer back without saying which way, or without the offer it is about. */
  chooseHow: HOST_MEMBERSHIP_REFUSALS.chooseHow,
  /** "Save this change" without the values the page before it showed. */
  lookAtChangeAgain: HOST_MEMBERSHIP_REFUSALS.lookAtChangeAgain,
} as const;
