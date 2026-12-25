/**
 * The messages about a kept time, proposed times and a moved call, written for one RECEIVER
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5c): each message's subject and words, in
 * the receiver's language, with every moment in their time zone and in the language of the sentence it stands in.
 * The sentences and the functions that fill them are in ./times-email-words.ts.
 *
 *   const language = await receiverLanguages(tx).of(to);        // `to` was read with its `language`
 *   const written = timesEmailFor(to, language).kept({ host, startsAt, minutes });
 *   await tell(tx, { to, key, ...written, path, language });
 *
 * In English every message is to the letter what it was before there were languages.
 *
 * For the server only (it reads the words through src/words/areas.ts); the always-on helper reads it too.
 */
import type { Inside } from "@/lib/home/day-names";
import type { Language } from "@/lib/home/languages";
import { MEMBERSHIP_WORDS } from "@/lib/membership/member-sentences";
import { momentWritten } from "@/lib/moment-written";
import { DELETE_ACCOUNT_WORDS } from "@/lib/profiles/delete-words";
import { words } from "@/words/areas";
import { timesEmailIn, type TimesEmailSet, type WhenIn } from "./times-email-words";

/** A message's subject and its words, as `tell` takes them. */
export type TimesMessage = { subject: string; text: string };

/** Everything these messages say, in one receiver's language: the two areas of this piece, and the sentences that stand in another. */
export function timesEmailSet(language: Language): TimesEmailSet {
  return {
    language,
    words: words(language, "times-email"),
    terms: words(language, "times-email-terms"),
    hostPage: words(language, "host-page"),
    lengths: words(language, "lengths"),
    moveTerms: words(language, "move-terms"),
  };
}

/**
 * The other person of a call whose name cannot be read, as a sentence names them: "your host" or "your customer",
 * in the receiver's words and in English (which of the two is written depends on the sentence around it). Each
 * stands once, in the area that first needed it.
 */
export function namelessOther(other: "host" | "customer", language: Language): Inside {
  return other === "host" ? { said: words(language, "membership").yourHost, english: MEMBERSHIP_WORDS.yourHost } : { said: words(language, "delete-account").yourCustomer, english: DELETE_ACCOUNT_WORDS.yourCustomer };
}

/**
 * The messages for one receiver, from that receiver's words. `to`: only the time zone saved on their account is
 * read. (`timesEmailFor` asks with the receiver's language; a test hands in a made-up translation here.)
 */
export function timesEmailWith(to: { timeZone: string | null }, set: TimesEmailSet) {
  const said = timesEmailIn(set);
  /** A moment in the receiver's time zone, written in the language of the sentence it goes into. */
  const at = (moment: Date): WhenIn => (inside) => momentWritten(to, inside, moment);
  return {
    /** A host keeps a time for this person. */
    kept: (given: { host: string; startsAt: Date; minutes: number }): TimesMessage => ({ subject: said.keptSubject(given.host), text: said.keptText(given.host, at(given.startsAt), given.minutes) }),
    /**
     * She proposes one other time in place of this person's waiting request. `oldStartsAt`: the time that was asked
     * for; `until`: until when the new time is kept; `cardStays`: the old request's card is one they keep in their account.
     */
    proposed: (given: { host: string; oldStartsAt: Date; startsAt: Date; minutes: number; until: Date; cardStays: boolean }): TimesMessage => ({
      subject: said.proposedSubject(given.host),
      text: said.proposedText(given.host, at(given.oldStartsAt), at(given.startsAt), given.minutes, at(given.until), given.cardStays),
    }),
    /** She no longer keeps the time. */
    removed: (given: { host: string; startsAt: Date; minutes: number }): TimesMessage => ({ subject: said.removedSubject(given.host), text: said.removedText(given.host, at(given.startsAt), given.minutes) }),
    /** She answers a request with every time that works, or invites this person after a request that ended. `until`: until when they can choose. */
    sent: (given: { host: string; minutes: number; until: Date; invitation: boolean }): TimesMessage => ({
      subject: given.invitation ? said.inviteSubject(given.host, given.minutes) : said.sentSubject(given.host, given.minutes),
      text: said.chooseBy(at(given.until)),
    }),
    /**
     * One of a booked call's two people proposes other times. `from`: the one who proposes, as this person knows
     * them (nothing where the name cannot be read); `role`: what the one who proposes is in the call.
     */
    sentForCall: (given: { from: string | null | undefined; role: "host" | "customer"; minutes: number; until: Date; callStartsAt: Date }): TimesMessage => ({
      subject: said.sentSubject(given.from ?? said.proposerNameless(given.role), given.minutes),
      text: said.chooseByCall(at(given.until), at(given.callStartsAt)),
    }),
    /** A proposal ended without a time: "None of these work" (told to the one who proposed) or taken back (told to the one who would have chosen). */
    ended: (given: { other: string; how: "none" | "taken_back"; about: "request" | "call" }): TimesMessage =>
      given.how === "none"
        ? { subject: said.noneSubject(given.other), text: given.about === "call" ? said.noneCallText(given.other) : said.noneText(given.other) }
        : { subject: said.takenBackSubject(given.other), text: given.about === "call" ? said.takenBackCallText(given.other) : said.takenBackText(given.other) },
    /** The call moved. `other`: the other person of the call, or their stand-in (`namelessOther`); `heldAmount`: for the customer, when the card hold of the old time is let go. */
    moved: (given: { other: Inside; movedTo: Date; movedFrom: Date; heldAmount: string | null }): TimesMessage => ({ subject: said.movedSubject(given.other, at(given.movedTo)), text: said.movedText(at(given.movedFrom), given.heldAmount) }),
    /** Nobody chose from this person's proposal for a booked call in time. */
    ranOut: (given: { other: string; callStartsAt: Date }): TimesMessage => ({ subject: said.ranOutSubject(given.other), text: said.ranOutText(given.other, at(given.callStartsAt)) }),
  };
}

/** The messages for one receiver, in `language`: the receiver's (src/lib/receiver-language.ts), never the language of whoever caused the message. */
export function timesEmailFor(to: { timeZone: string | null }, language: Language) {
  return timesEmailWith(to, timesEmailSet(language));
}
