/**
 * The emails about bookings, requests and reminders as one RECEIVER gets them
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5b): the areas "booking-email" and
 * "booking-email-terms" in that person's language, with the frame every email shares, handed to `bookingEmailTo`
 * (./email-text.ts), which fills a sentence.
 *
 *   const languages = receiverLanguages(tx);                              // src/lib/receiver-language.ts
 *   const C = bookingEmailFor(customer, await languages.of(customer));    // `customer` was read with its `language`
 *
 * Never the language of whoever pressed the button: the customer's email is in the customer's language and the
 * host's in the host's. The always-on helper has no viewer at all.
 *
 * A file of its own, so that ./email-text.ts stays free of the list of areas: that list reads the disk.
 *
 * For the server only; the always-on helper reads it too.
 */
import { emailFrame } from "@/lib/email-frame";
import type { Language } from "@/lib/home/languages";
import type { NameIn } from "@/lib/home/person-words";
import { shownName } from "@/lib/people/people-words";
import { words } from "@/words/areas";
import { bookingEmailTo } from "./email-text";

/** Everything one receiver's email is written with, in `language`: theirs. `receiver`: for their time zone. */
export function bookingEmailFor(receiver: { timeZone: string | null }, language: Language) {
  return { ...bookingEmailTo(receiver, { words: words(language, "booking-email"), terms: words(language, "booking-email-terms"), two: words(language, "member-time").two, language }), frame: emailFrame(language) };
}

export type BookingEmailFor = ReturnType<typeof bookingEmailFor>;

/**
 * A host with no name to write, inside a sentence: "your host", which stands once, in the area "membership". A
 * stand-in follows the sentence it stands in (`NameIn`): it is asked for in that sentence's language.
 */
export const YOUR_HOST: NameIn = (inside) => words(inside, "membership").yourHost;
/** A customer with no name to write, inside a sentence: "your customer", which stands once, in the area "delete-account". */
export const YOUR_CUSTOMER: NameIn = (inside) => words(inside, "delete-account").yourCustomer;

/**
 * The other person of a call as an email names them where a name that holds an email address must not be written
 * (the two short emails that carry a calendar file): their name, or the stand-in. A person can save their address
 * as their name, and nobody is handed another person's address that way (`shownName`). In English this is
 * `otherPersonNamed` (src/lib/calendar/ics.ts) to the letter. `other`: which of the two the other person is.
 */
export const otherNamedInside = (name: string | null, other: "host" | "customer"): NameIn => shownName(name) ?? (other === "host" ? YOUR_HOST : YOUR_CUSTOMER);
