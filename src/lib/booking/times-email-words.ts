/**
 * What the app WRITES to a person about a time a host keeps for them, about times that were proposed, and about a
 * call that moved (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5c): a message under
 * "Messages" and an email with the same words (`tell`, src/lib/messages/messages.ts).
 *
 * Each is written once, for the person who RECEIVES it, in their language and their time zone, and kept as
 * written. Never in the language of whoever pressed: a host keeps a time and her customer is told; one of a call's
 * two people chooses a time and both are told; the always-on helper closes a proposal nobody answered.
 *
 * Two areas, for the server only (an email is never bundled into the phone apps):
 *
 *   "times-email"        the ordinary sentences (`TIMES_EMAIL`)
 *   "times-email-terms"  what tells a person about money, a deadline or a rule (`TIMES_EMAIL_TERMS`), so that a
 *                        round of translating can leave it out until a lawyer has read it
 *
 * Sentences only. `{host}`, `{other}`, `{name}`: a person's name. `{when}`, `{oldWhen}`, `{was}`, `{until}`,
 * `{now}`: a moment, written out in the receiver's time zone in the language of the sentence it stands in.
 * `{length}`: a call's length in words ("45 minutes"). `{amount}`: money, as it is written everywhere ("$50.00").
 * A paragraph of a message is one or more of these whole sentences; where a paragraph has two readings (a card that
 * stays, a hold that is let go), each reading is a sentence of its own.
 *
 * Not here, because each stands once: the subject "Maya has kept a time for you" (the title of the box on her
 * page: the area "host-page"), "Everything else stays the same." (the area "move-terms"), a call's length (the
 * area "lengths"), and "your host" / "your customer" for a name that cannot be read (the areas "membership" and
 * "delete-account").
 *
 * The functions that pick and fill a sentence are below (`timesEmailIn`); the server fills them with real moments
 * in ./times-email.ts. The same in English under the old names, for the check scripts, is in ./kept-words.ts and
 * ./proposal-words.ts.
 *
 * A plain file with nothing of the server in it.
 */
import { insideSaid, sentenceLanguage, type Inside } from "@/lib/home/day-names";
import type { HOST_WORDS } from "@/lib/home/host-words";
import type { Language } from "@/lib/home/languages";
import { LENGTH_WORDS, lengthSaid } from "@/lib/home/length-words";
import { nameIn, type NameIn } from "@/lib/home/person-words";
import { say } from "@/lib/home/say";
import type { MOVE_TERMS_WORDS } from "./proposal-words";

export const TIMES_EMAIL = {
  // --- A time a host keeps for one person (plans/56). The subject is the title of the box on her page.
  /** The first paragraph. */
  kept: "{host} has kept a time for a call with you: {when}, for {length}.",
  /** The last sentence of a kept time's and of a proposed time's message: the message's link leads to the booking page. */
  openLink: "Open the link to see the details and book it.",
  removedSubject: "{host} is no longer keeping a time for you",
  removed: "{host} is no longer keeping {when} ({length}) for you. Nothing was booked.",

  // --- One other time, proposed in place of a waiting request (plans/69, decision 4)
  proposedSubject: "{host} has proposed another time",
  /** {oldWhen}: the time that was asked for; {when}: the time she keeps instead. */
  proposed: "{host} cannot do {oldWhen}, and has kept another time for you instead: {when}, for {length}.",
  askDifferent: "If the new time does not suit you, you can ask {host} for a different one.",

  // --- Every time that works, proposed for a request or for a booked call (plans/131), and an invitation (plans/155)
  /** {name}: who proposes: a host for a request, either of the two for a booked call. */
  sentSubject: "{name} proposes another time for your {minutes, plural, one {#-minute} other {#-minute}} call",
  inviteSubject: "{host} invites you to a {minutes, plural, one {#-minute} other {#-minute}} call",
  /** To the one who proposed: the other one answered "None of these work". */
  noneSubject: "{other}: none of the proposed times work",
  none: "{other} answered that none of the times you proposed work. Nothing was booked.",
  /** The same about a booked call, which stays as it is. */
  noneCall: "{other} answered that none of the times you proposed work. Your call stays as it is.",
  /** To the one who would have chosen: the other one took the times back. */
  takenBackSubject: "{other} took back the proposed times",
  takenBack: "{other} took back the times proposed for your call. Nothing was booked. You can ask for another time on their page.",
  takenBackCall: "{other} took back the times proposed for your call. Your call stays as it is.",

  // --- A booked call moved, or nobody chose in time
  movedSubject: "Your call with {other} moved to {when}",
  /** {was}: the time the call had before. */
  movedWas: "It was at {was}.",
  ranOutSubject: "{other} did not choose another time",
  ranOut: "{other} did not choose one of the times you proposed. Your call stays at {when}.",

  // --- Who proposes, at the start of the subject, where a name cannot be read
  yourHostFirst: "Your host",
  yourCustomerFirst: "Your customer",
} as const;

export const TIMES_EMAIL_TERMS = {
  /** Under a kept time: nobody else gets it, booking it needs no second yes, and what it costs. */
  keptRule: "Nobody else can ask {host} for this time. When you book it, the call is fixed at once, without waiting for an answer, at {host}'s usual price.",
  /** Until when a proposed time is kept. */
  proposedUntil: "It is kept for you until {until}.",
  /** What became of the request the time was proposed in place of, and of its card: one that was saved for that request alone is removed. */
  requestEnded: "Your request for {oldWhen} has ended. Nothing was held or charged for it, and any card details saved for it are removed.",
  /** The same where the card is one the person keeps in their account (plans/121): nothing is said to be removed. */
  requestEndedCardStays: "Your request for {oldWhen} has ended. Nothing was held or charged for it.",
  proposedRule: "When you book the new time, the call is fixed at once, without waiting for an answer, at {host}'s usual price.",
  /** Until when the person can choose one of the proposed times. */
  chooseBy: "Choose by {until}.",
  /** After it, for a booked call: what holds until then. {now}: the call's time as it is. */
  staysMeanwhile: "Until you choose, the call stays at {now}.",
  /** To the customer of a moved call whose card hold could not serve the new time (plans/131, part 2). {amount}: what was held. */
  heldAgain: "Your bank may show the earlier {amount} as pending for a few days. It will not be charged. {amount} is held again 2 days before the new time.",
} as const;

export type TimesEmailWords = typeof TIMES_EMAIL;
export type TimesEmailTerms = typeof TIMES_EMAIL_TERMS;

/**
 * A moment as it goes into the blank of ONE sentence: a finished text (the English names of the check scripts
 * hand one), or a function that writes it out in the language it is asked for. The sentence decides that language:
 * while it still waits in English for its translation, the moment inside it is English too.
 */
export type WhenIn = NameIn;

/**
 * Everything these messages say, as one receiver gets it: the two areas of this piece in the receiver's language,
 * and the few sentences that stand in another area. The server makes it (`timesEmailSet`, ./times-email.ts); a test
 * makes one from a made-up translation.
 */
export type TimesEmailSet = {
  language: Language;
  words: TimesEmailWords;
  terms: TimesEmailTerms;
  /** "Maya has kept a time for you": the title of the box on her page, and the subject of the message. */
  hostPage: Pick<typeof HOST_WORDS, "keptTitle">;
  /** A call's length in words. */
  lengths: typeof LENGTH_WORDS;
  /** "Everything else stays the same." */
  moveTerms: Pick<typeof MOVE_TERMS_WORDS, "same">;
};

/**
 * The functions that pick and fill a sentence, for one receiver's words. Each gives a finished subject or text.
 * The blanks are in the order the English names always had them.
 */
export function timesEmailIn(set: TimesEmailSet) {
  const { language, words: W, terms: T } = set;
  /** A moment for a blank of `said`, in that sentence's language. */
  const at = (moment: WhenIn, said: string, english: string): string => nameIn(moment, said, english, language);
  /** A call's length for a blank of `said`: in English while that sentence still waits for its translation. */
  const lengthIn = (minutes: number, said: string, english: string): string => {
    const inside = sentenceLanguage(said, english, language);
    return lengthSaid(inside === language ? set.lengths : LENGTH_WORDS, minutes, inside);
  };

  /** "Choose by …." */
  const chooseBy = (until: WhenIn): string => say(T.chooseBy, { until: at(until, T.chooseBy, TIMES_EMAIL_TERMS.chooseBy) }, language);

  return {
    // --- A time a host keeps for one person
    keptSubject: (host: string): string => say(set.hostPage.keptTitle, { host }, language),
    keptText: (host: string, when: WhenIn, minutes: number): string =>
      `${say(W.kept, { host, when: at(when, W.kept, TIMES_EMAIL.kept), length: lengthIn(minutes, W.kept, TIMES_EMAIL.kept) }, language)}\n\n${say(T.keptRule, { host }, language)} ${W.openLink}`,
    removedSubject: (host: string): string => say(W.removedSubject, { host }, language),
    removedText: (host: string, when: WhenIn, minutes: number): string =>
      say(W.removed, { host, when: at(when, W.removed, TIMES_EMAIL.removed), length: lengthIn(minutes, W.removed, TIMES_EMAIL.removed) }, language),

    // --- One other time, proposed in place of a waiting request
    proposedSubject: (host: string): string => say(W.proposedSubject, { host }, language),
    /** `cardStays`: the old request's card is one the person keeps in their account (plans/121-saved-cards.md), so nothing is said to be removed. */
    proposedText: (host: string, oldWhen: WhenIn, when: WhenIn, minutes: number, until: WhenIn, cardStays = false): string => {
      const first = say(W.proposed, { host, oldWhen: at(oldWhen, W.proposed, TIMES_EMAIL.proposed), when: at(when, W.proposed, TIMES_EMAIL.proposed), length: lengthIn(minutes, W.proposed, TIMES_EMAIL.proposed) }, language);
      const kept = say(T.proposedUntil, { until: at(until, T.proposedUntil, TIMES_EMAIL_TERMS.proposedUntil) }, language);
      const ended = cardStays
        ? say(T.requestEndedCardStays, { oldWhen: at(oldWhen, T.requestEndedCardStays, TIMES_EMAIL_TERMS.requestEndedCardStays) }, language)
        : say(T.requestEnded, { oldWhen: at(oldWhen, T.requestEnded, TIMES_EMAIL_TERMS.requestEnded) }, language);
      return `${first} ${kept}\n\n${ended} ${say(T.proposedRule, { host }, language)} ${W.openLink} ${say(W.askDifferent, { host }, language)}`;
    },

    // --- Every time that works, and an invitation
    /** `name`: who proposes, or the stand-in where their name cannot be read (`proposerNameless`). */
    sentSubject: (name: Inside, minutes: number): string => say(W.sentSubject, { name: insideSaid(name, W.sentSubject, TIMES_EMAIL.sentSubject, language), minutes }, language),
    inviteSubject: (host: string, minutes: number): string => say(W.inviteSubject, { host, minutes }, language),
    chooseBy,
    /** For a booked call: until when, and that the call stays where it is until then. */
    chooseByCall: (until: WhenIn, now: WhenIn): string => `${chooseBy(until)} ${say(T.staysMeanwhile, { now: at(now, T.staysMeanwhile, TIMES_EMAIL_TERMS.staysMeanwhile) }, language)}`,
    noneSubject: (other: string): string => say(W.noneSubject, { other }, language),
    noneText: (other: string): string => say(W.none, { other }, language),
    noneCallText: (other: string): string => say(W.noneCall, { other }, language),
    takenBackSubject: (other: string): string => say(W.takenBackSubject, { other }, language),
    takenBackText: (other: string): string => say(W.takenBack, { other }, language),
    takenBackCallText: (other: string): string => say(W.takenBackCall, { other }, language),

    // --- A booked call moved, or nobody chose in time
    /** `other`: the other person of the call, or the stand-in where their name cannot be read. */
    movedSubject: (other: Inside, when: WhenIn): string => say(W.movedSubject, { other: insideSaid(other, W.movedSubject, TIMES_EMAIL.movedSubject, language), when: at(when, W.movedSubject, TIMES_EMAIL.movedSubject) }, language),
    /** `heldAmount`: for the customer, when the card hold of the old time is let go. */
    movedText: (was: WhenIn, heldAmount: string | null): string =>
      `${say(W.movedWas, { was: at(was, W.movedWas, TIMES_EMAIL.movedWas) }, language)} ${set.moveTerms.same}${heldAmount ? ` ${say(T.heldAgain, { amount: heldAmount }, language)}` : ""}`,
    ranOutSubject: (other: string): string => say(W.ranOutSubject, { other }, language),
    ranOutText: (other: string, when: WhenIn): string => say(W.ranOut, { other, when: at(when, W.ranOut, TIMES_EMAIL.ranOut) }, language),

    /** Who proposes, where their name cannot be read: "Your host" or "Your customer", at the start of the subject. */
    proposerNameless: (role: "host" | "customer"): Inside => (role === "host" ? { said: W.yourHostFirst, english: TIMES_EMAIL.yourHostFirst } : { said: W.yourCustomerFirst, english: TIMES_EMAIL.yourCustomerFirst }),
  };
}

export type TimesEmailSaid = ReturnType<typeof timesEmailIn>;
