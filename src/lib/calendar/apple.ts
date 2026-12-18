/**
 * "Subscribe in Apple Calendar" (plans/145-calls-in-your-own-calendar/05-icloud.md): what is plain about it. The
 * switch, the web address a person subscribes to, and its fingerprint.
 *
 * Apple gives a service like ours no sign-in for iCloud's calendar. So this way runs the other way round: the
 * person's own Calendar app fetches their list of booked calls from a private web address of ours, from time to
 * time. We hold no key and no password of Apple's. The web address is the secret: it is long, made for one
 * person, shown to that person only, and ended by "Unlink". It is never logged, and only its fingerprint is kept.
 */
import { createHash } from "node:crypto";
import { siteOrigin, switchedOnFor } from "./outside";

/** Where a person's list is fetched from; the secret follows. No sign-in: Apple's Calendar cannot sign in. */
export const APPLE_FEED_PATH = "/api/calendar/feed";
/** How long Apple's Calendar has to fetch the list for the first time after the button was pressed. */
export const SUBSCRIBE_HOURS = 24;
/**
 * After that first fetch, how long the next one may take. The first fetch is only Apple's preview, shown before
 * the person says yes (tried on an iPhone, iOS 27.2); the subscription counts from the next fetch on. An iPhone
 * fetches again the moment the person says yes. A calendar that looks only once a week still gets there.
 */
export const CONFIRM_DAYS = 30;
/**
 * A subscription counts while Apple's Calendar has fetched the list within this many days. We cannot see that a
 * person removed the subscription at Apple; the fetches simply stop. After this long, their emails carry the
 * calendar file again and the Account page says so. A fetch that comes later makes it count again.
 */
export const APPLE_FRESH_DAYS = 14;

/** Is subscribing open for this person? `APPLE_CALENDAR=on` for everybody, or named in `APPLE_CALENDAR_TESTERS`. */
export function appleCalendarOpenFor(email: string): boolean {
  return siteOrigin() !== null && switchedOnFor(email, process.env.APPLE_CALENDAR, process.env.APPLE_CALENDAR_TESTERS);
}

/**
 * Whether a browser says it runs on an iPhone, an iPad or a Mac. The website shows the button only there: on any
 * other device nothing opens the address. (An iPad's browser calls itself a Mac.) Not known counts as "no".
 */
export const onAppleDevice = (userAgent: string | null): boolean => /\b(iPhone|iPad|iPod|Macintosh)\b/.test(userAgent ?? "");

/** What the secret looks like: 43 letters of a random number. Anything else is not looked up at all. */
export const isFeedSecret = (value: string): boolean => /^[A-Za-z0-9_-]{43}$/.test(value);

/** The fingerprint the secret is found by. The secret itself is kept nowhere. */
export const feedPrint = (secret: string): string => createHash("sha256").update(`apple:${secret}`).digest("hex");

/**
 * The address a person's Calendar app subscribes to. "webcal" is what makes an iPhone or a Mac hand it to the
 * Calendar app. Tried on an iPhone (iOS 27.2): the Calendar then fetches the same address over the safe web
 * ("https") and over nothing else. The kind "webcals" is of no use: neither an iPhone nor a Mac knows it (tried).
 * Null without the site's own address.
 */
export function subscribeUrl(secret: string): string | null {
  const site = siteOrigin();
  return site ? `webcal://${new URL(site).host}${APPLE_FEED_PATH}/${secret}` : null;
}

/** Whether a connection of this service, last fetched then, still counts (see `APPLE_FRESH_DAYS`). */
export const appleStillFetches = (lastFetched: Date | null, now: Date): boolean => lastFetched !== null && now.getTime() - lastFetched.getTime() < APPLE_FRESH_DAYS * 24 * 60 * 60_000;
