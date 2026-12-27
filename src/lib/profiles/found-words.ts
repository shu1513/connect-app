/**
 * What a search engine and an AI reader are handed about a host's page (plans/165-found-by-google-and-ai.md): the
 * title and the line of a search result, and the block of facts for machines. Plain rules with nothing of the
 * server in them. The card a chat app makes from her link has words of its own (preview-words.ts) and is not
 * changed by anything here (rule 10).
 */
import { lengthWords } from "@/lib/booking/rules";
import { APP_NAME } from "@/lib/home/app-name";
import { bookedTotalCents } from "@/lib/payments/pricing";
import { headingInOneLine, hostHeading } from "./heading";
import { lengthPrice } from "./host-page-words";

/** How long the line under a search result may be (rule 7): a search engine cuts a longer one itself. */
export const FOUND_LINE_MAX = 160;

/** The fewest characters of her "about" text worth beginning: with less room than this the line names none of it. */
const ABOUT_MIN = 20;

/** What Creator Blvd is, in one sentence, for machines (rule 19). */
export const SITE_LINE = "Book a private one-on-one video call with a creator.";

/** One of the accounts her page lists. `lasting`: the account's address that cannot change hands, where we hold one (social.ts). */
type Account = { label: string; name: string; url: string; lasting: string | null };
type Found = { displayName: string; about: string; socials: Account[] };
/** Her first length and her price, when a stranger can ask her for a call (`canBeAsked`); otherwise null. */
type First = { minutes: number; pricePer15Cents: number; /** The money of her price; US dollars when left out. */ currency?: string } | null;

/**
 * Whether her page invites a stranger to book (rule 8): she takes calls, she can be asked (also before Stripe has
 * approved her payout account: plans/176, part 2), requests are not switched
 * off, and she has hours that are not only for her members. `offer` is the page's own answer for the person
 * looking, so someone she has blocked is never told more here than on the page (rule 9). `today` is the day in her
 * own time zone: a date that has passed is no hours. A price of zero (a page from before 19 November 2026) is no
 * invitation either: nothing here ever says "free".
 */
export function canBeAsked(
  offer: {
    takesRequests: boolean;
    pricePer15Cents: number;
    lengths: readonly number[];
    weekly: ReadonlyArray<{ membersOnly: boolean }>;
    dates: ReadonlyArray<{ day: string; hours: ReadonlyArray<{ membersOnly: boolean }> }>;
  } | null,
  requestsOff: boolean,
  today: string,
): boolean {
  if (!offer || requestsOff || !offer.takesRequests || offer.pricePer15Cents <= 0 || offer.lengths.length === 0) return false;
  return offer.weekly.some((hours) => !hours.membersOnly) || offer.dates.some((date) => date.day >= today && date.hours.some((hours) => !hours.membersOnly));
}

/** "Maya (YouTube @mayacooks)": her name first, her first account after it, as everywhere (heading.ts). */
const nameAndAccount = (host: Found) => headingInOneLine(hostHeading(host.displayName, host.socials[0]));

/**
 * The title of a search result and of the browser's tab (rule 6): "Talk with Maya (YouTube @mayacooks)
 * one-on-one", the founder's words (23 December 2026), and the page gives it with nothing after it. When she
 * cannot be asked (rule 8) it is who she is, with no invitation, and the layout adds the site's name as on any page.
 */
export function foundTitle(host: Found, asked: boolean): string {
  return asked ? `Talk with ${nameAndAccount(host)} one-on-one` : nameAndAccount(host);
}

/** Her "about" text as one line: line breaks and runs of spaces become one space. */
const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

/** A text cut at a whole word so that it fits, with "…" where it was cut. */
function cutAtWord(text: string, max: number): string {
  if (Array.from(text).length <= max) return text;
  const kept = Array.from(text).slice(0, max - 1).join("");
  const space = kept.lastIndexOf(" ");
  return `${(space > 0 ? kept.slice(0, space) : kept).replace(/[\s,;:.]+$/, "")}…`;
}

/**
 * The line under a search result (rule 7): the invitation, the price of her first length in the page's own words,
 * then the beginning of her "about" text. When she cannot be asked (rule 8): who she is and what the page is for,
 * then her "about" text. A search engine may still write a line of its own; this is the one we hand it.
 *
 * Only her "about" text is ever cut. The price and its length always stand whole: "$120.00 for 1 hour…" would
 * read as a price for one hour when she offers an hour and a half. With a long name and a long account name the
 * first sentences alone can pass the limit; then her account is left out of them (it stands in the title).
 */
export function foundLine(host: Found, first: First): string {
  const starts = [nameAndAccount(host), host.displayName].map((who) =>
    first ? `Book a private one-on-one video call with ${who} on ${APP_NAME}. ${lengthPrice(first.minutes, first.pricePer15Cents, first.currency)} for ${lengthWords(first.minutes)}.` : `${who} on ${APP_NAME}, for private one-on-one video calls.`,
  );
  const start = starts.find((one) => Array.from(one).length <= FOUND_LINE_MAX) ?? starts[1];
  const about = oneLine(host.about);
  const room = FOUND_LINE_MAX - Array.from(start).length - 1;
  // Too little room for more than a word or two of hers: the line ends after the first sentences.
  return about && room >= ABOUT_MIN ? `${start} ${cutAtWord(about, room)}` : start;
}

/** The names of her accounts, each once, as the "other names" of the person (rule 11): "mayacooks". */
const accountNames = (socials: Account[]) => [...new Set(socials.map((social) => social.name))];

/** A sum in dollars as machines read it: "40.00". */
const dollars = (cents: number) => (cents / 100).toFixed(2);

/**
 * The facts for machines on a host's page (rule 11), in schema.org's words: a profile page about one person; the
 * person, with the names and the addresses of the accounts her page lists; the service, given by that person; and
 * one offer for each length she offers, with the same sum her page shows.
 *
 * Only what the page shows to a person who is not signed in: no rating, no languages, no open times, no member
 * price. `photo` is left out for a host without one. `asked` is her lengths and her price when her page invites to
 * book, from the same answer as the title and the line, and null when there is nothing to book (rule 8).
 * `address` is the page's main address (rule 13).
 */
export function foundFacts(host: Found, page: { address: string; photo: string | null; asked: { lengths: readonly number[]; pricePer15Cents: number; currency?: string } | null }) {
  const person = `${page.address}#person`;
  const names = accountNames(host.socials);
  const about = oneLine(host.about);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ProfilePage",
        "@id": page.address,
        url: page.address,
        name: nameAndAccount(host),
        mainEntity: {
          "@type": "Person",
          "@id": person,
          name: host.displayName,
          ...(names.length > 0 ? { alternateName: names } : {}),
          url: page.address,
          ...(about ? { description: about } : {}),
          ...(page.photo ? { image: page.photo } : {}),
          ...(host.socials.length > 0 ? { sameAs: host.socials.map((social) => social.lasting ?? social.url) } : {}),
        },
      },
      {
        "@type": "Service",
        "@id": `${page.address}#call`,
        name: `One-on-one video call with ${host.displayName}`,
        serviceType: "One-on-one video call",
        provider: { "@id": person },
        url: page.address,
        ...(page.asked && page.asked.lengths.length > 0
          ? {
              offers: [...page.asked.lengths]
                .sort((a, b) => a - b)
                .map((minutes) => ({
                  "@type": "Offer",
                  name: lengthWords(minutes),
                  price: dollars(bookedTotalCents(page.asked!.pricePer15Cents, minutes * 60)),
                  // The money of her price, as machines name it: "USD", "AUD" (plans/182, part 5).
                  priceCurrency: (page.asked!.currency ?? "usd").toUpperCase(),
                  url: page.address,
                })),
            }
          : {}),
      },
    ],
  };
}

/** What Creator Blvd is, for machines, on the home page (rule 19). */
export function siteFacts(address: string) {
  return { "@context": "https://schema.org", "@type": "WebSite", name: APP_NAME, url: address, description: SITE_LINE };
}

/**
 * The facts as the text of a block on the page. Her name and her "about" text are her own words: every "<" is
 * written as its code, so that nothing she typed can end the block and start something else (the framework's own
 * guide, node_modules/next/dist/docs/01-app/02-guides/json-ld.md).
 */
export function factsText(facts: object): string {
  return JSON.stringify(facts).replace(/</g, "\\u003c");
}
