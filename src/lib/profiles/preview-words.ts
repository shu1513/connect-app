/**
 * The card a chat app makes when a host's link is posted (plans/71-link-preview.md): its title, its
 * description, the lines drawn into its picture, and the short code in the picture's address. Plain
 * rules with nothing of the server in them.
 */
import { createHash } from "node:crypto";
import { headingInOneLine, hostHeading } from "./heading";
import { priceWords } from "./host-page-words";
import { APP_NAME } from "@/lib/home/app-name";

/** The picture's size: the one every app accepts as a large card (choice E). */
export const PREVIEW_SIZE = { width: 1200, height: 630 } as const;

/** What the card is made from: only what anyone may see of the host. */
type Shown = { displayName: string; pricePer15Cents: number; socials: Array<{ label: string; name: string }> };

/** "YouTube @mayacooks (Maya)", or "Maya" for a host with no confirmed account to show (choice A). */
export function previewTitle(profile: Shown): string {
  return headingInOneLine(hostHeading(profile.displayName, profile.socials[0]));
}

/** "Book a video call with Maya. $20.00 per 15 minutes." The price part is the page's own words (choice B). */
export function previewDescription(profile: Shown): string {
  return `Book a video call with ${profile.displayName}. ${priceWords(profile.pricePer15Cents)}.`;
}

/**
 * The letters the picture's one built-in font (Geist Regular) has, as ranges of character numbers (choice H):
 * English, the accented letters of the western and central European languages, Vietnamese, and the Cyrillic
 * alphabet. For any character outside them the drawing tool would send the text to Google's font service, or
 * fetch an emoji from a public file server, so such a text is never handed to it.
 *
 * Settled against the font itself with the network blocked: every character here was drawn one by one and
 * nothing was asked for. The gaps (U+0114, U+012C, U+0138 and so on) are letters the font lacks. A test draws
 * the whole list again (preview-picture.test.ts), so a newer framework with another font cannot pass unseen.
 */
export const DRAWN: ReadonlyArray<readonly [number, number]> = [
  [0x20, 0x7e],
  [0xa1, 0xac],
  [0xae, 0xff],
  [0x100, 0x113],
  [0x116, 0x12b],
  [0x12e, 0x137],
  [0x139, 0x13e],
  [0x141, 0x148],
  [0x14a, 0x14d],
  [0x150, 0x17e],
  [0x1a0, 0x1a1],
  [0x1af, 0x1b0],
  [0x218, 0x21b],
  [0x400, 0x45f],
  [0x1ea0, 0x1ef9],
  [0x2018, 0x2019],
];

/** Whether the picture can show this text without anyone outside being asked. */
export function canBeDrawn(text: string): boolean {
  return Array.from(text).every((character) => {
    const number = character.codePointAt(0) ?? 0;
    return DRAWN.some(([from, to]) => number >= from && number <= to);
  });
}

/** The picture's lines, top to bottom (choice D). A line that cannot be drawn is null and left out. */
export type PreviewLines = {
  /** The first letter of her name, for the circle of a host with no photo. Null: the circle is plain. */
  letter: string | null;
  /** The confirmed account ("YouTube @mayacooks"), or her typed name when no account may be shown. */
  main: string | null;
  /** Her typed name below the account. */
  below: string | null;
  price: string;
  /** "Book a video call with Maya.", or without the name when it cannot be drawn. */
  call: string;
};

export function previewLines(profile: Shown): PreviewLines {
  // An accent typed as a letter and a separate mark ("e" + "´") becomes the one letter the font has.
  const name = profile.displayName.normalize("NFC");
  const heading = hostHeading(name, profile.socials[0]);
  const drawn = (text: string | null) => (text !== null && canBeDrawn(text) ? text : null);
  return {
    letter: drawn((Array.from(name)[0] ?? "").toUpperCase()),
    main: drawn(heading.main),
    below: drawn(heading.below),
    price: priceWords(profile.pricePer15Cents),
    call: canBeDrawn(name) ? `Book a video call with ${name}.` : "Book a video call.",
  };
}

/**
 * The short code in the picture's address (choice J), made from everything the picture shows: the photo, the
 * price and the names, the app's own among them. When one of them changes the address changes, so an app that reads her page again
 * fetches the new picture instead of reusing its old copy. It keeps nothing secret and is never checked.
 */
export function previewCode(profile: Shown & { photoId: string | null }): string {
  const first = profile.socials[0];
  return createHash("sha256")
    .update(JSON.stringify([profile.photoId, profile.pricePer15Cents, profile.displayName, first?.label ?? null, first?.name ?? null, APP_NAME]))
    .digest("hex")
    .slice(0, 12);
}
