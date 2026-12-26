/**
 * Visits to a host's page: the plain rules (plans/72-page-visits.md). No database here.
 *
 * Anna opens Mia's page three times on Monday: that is 1 visit. She comes back on Tuesday: 1 more.
 * Nothing is stored on Anna's device. The server makes a scrambled mark from the day, Mia, Anna's
 * internet address and her browser's name, and counts only when that mark is new. What is kept is
 * one number per host and day.
 */
import { getIPFromHeader } from "@better-auth/core/utils/ip";
import { markFor } from "@/lib/app-door/mark";
import { sentenceLanguage } from "@/lib/home/day-names";
import { INSIGHTS_ENGLISH, INSIGHTS_WORDS, type InsightsSaid } from "@/lib/home/insights-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { say } from "@/lib/home/say";
import { INSIGHTS_MEMBERS_WORDS, type InsightsMembersWords } from "@/lib/posts/member-words";

const DAY_MS = 24 * 3_600_000;

export const VISITS = {
  /** A period on the line: today so far and the six days before; and the seven days before those (choice C). */
  periodDays: 7,
  /** For this many days after the switch was turned on, only "Last 7 days" is shown (choice L). */
  firstDays: 14,
} as const;

/** The calendar day of a moment by the world clock (UTC), the same for every host, as "2026-12-01" (choice C). */
export const dayOf = (moment: Date): string => moment.toISOString().slice(0, 10);

const startOf = (day: string): Date => new Date(`${day}T00:00:00.000Z`);
const dayBefore = (day: string, days: number): string => dayOf(new Date(startOf(day).getTime() - days * DAY_MS));

/** Some days in a row: their first and last day for the visits, and the moments between which a request or a new member counts. */
export type Period = { firstDay: string; lastDay: string; from: Date; to: Date };

/**
 * The periods of the line at this moment. `last` is today so far and the six days before; `before` is the seven
 * days before those.
 *
 * In the first 14 days after the switch was turned on there is no `before` (it would compare a full week with half
 * a week), and `last` starts at the moment of switching on: a request from the day before never stands beside
 * visits that were not counted yet. `since` is that moment then, for "Counted since December 10."
 */
export function periodsAt(now: Date, onAt: Date): { last: Period; before: Period | null; since: Date | null } {
  const today = dayOf(now);
  const lastFirst = dayBefore(today, VISITS.periodDays - 1);
  const beforeFirst = dayBefore(today, VISITS.firstDays - 1);
  const tomorrow = startOf(dayBefore(today, -1));
  // The day of switching on was only counted in part, so it must lie before the earlier period, not in it.
  if (dayOf(onAt) >= beforeFirst) {
    const late = onAt.getTime() > startOf(lastFirst).getTime();
    return { last: { firstDay: late ? dayOf(onAt) : lastFirst, lastDay: today, from: late ? onAt : startOf(lastFirst), to: tomorrow }, before: null, since: onAt };
  }
  return {
    last: { firstDay: lastFirst, lastDay: today, from: startOf(lastFirst), to: tomorrow },
    before: { firstDay: beforeFirst, lastDay: dayBefore(lastFirst, 1), from: startOf(beforeFirst), to: startOf(lastFirst) },
    since: null,
  };
}

/** The named fetchers that make a link's preview, beside every name with "bot", "crawler", "spider" or "headless". */
const ROBOT = /bot|crawler|spider|headless|facebookexternalhit|whatsapp|skypeuripreview|bingpreview|lighthouse/;

/**
 * Whether a browser's name is a robot's (choice G). An empty name is a robot's too. The built-in browsers of
 * Instagram and TikTok are people: their names hold "Instagram" or "TikTok", and none of the words above.
 */
export function isRobot(browser: string | null | undefined): boolean {
  const name = (browser ?? "").trim().toLowerCase();
  return name === "" || ROBOT.test(name);
}

/** The login tool's own settings for reading an internet address (`advanced.ipAddress` in src/lib/auth.ts). */
export type AddressSettings = { ipAddressHeaders?: string[] | null; trustedProxies?: string[] | null; ipv6Subnet?: number | null };

/**
 * The visitor's internet address, by the login tool's own rule, or null when none can be believed. Never the first
 * entry of "x-forwarded-for": anyone can write a first entry. A header with exactly one valid address is believed;
 * one with several only once the hosting company's own machines are named in the settings, and then read from the
 * right. A long address (IPv6) is cut to its network part, which is what a home or a phone has to itself.
 *
 * Both places that call this hand it the login tool's settings, which name the one header a visitor cannot write
 * (VISITOR_ADDRESS in src/lib/auth-rules.ts). "x-forwarded-for" is read only when no settings are handed in.
 *
 * A wrong address is worse than a missing one (it could fold many visitors into one), so a header that cannot be
 * believed gives null. The local address stands in only where there is no header at all, and never on the real site.
 *
 * The settings' header is missing wherever Cloudflare is not in front: on the builder's computer, where the local
 * address then stands in (under `next dev`; a built copy counts nothing), and on Render's private network, where
 * nothing is counted. Still to be checked before
 * the switch goes on for real visitors: a host's page opened from two different networks must count two (the
 * go-live line in docs/module-record.md).
 *
 * The address is used for the scramble only. It is never written anywhere, also not to a log.
 */
export function visitorAddress(headers: { get(name: string): string | null }, settings: AddressSettings = {}, production = process.env.NODE_ENV === "production"): string | null {
  let sent = false;
  for (const name of settings.ipAddressHeaders ?? ["x-forwarded-for"]) {
    const value = headers.get(name);
    if (value === null) continue;
    sent = true;
    const address = getIPFromHeader(value, { ipv6Subnet: settings.ipv6Subnet ?? undefined, trustedProxies: settings.trustedProxies ?? undefined });
    if (address) return address;
  }
  return sent || production ? null : "127.0.0.1";
}

/**
 * The scrambled mark of one browser opening one host's page on one day (choices 5 and M). The day is part of the
 * scramble, so Monday's and Tuesday's marks of the same browser have nothing in common; so is the host, so the
 * stored mark names her only inside the scramble. Only this server can make it, and nothing can be read back out.
 */
export function visitMark(day: string, hostId: string, address: string, browser: string): string {
  return markFor("page-visit", day, hostId, address, browser);
}

export type VisitNumbers = { visits: number; requests: number; members: number };

/**
 * "December 10", inside the small line. No writer of days among the shared ones (src/lib/home/day-names.ts) writes
 * a month in full without its weekday, so this line has its own small one: English the American way, another
 * language its own way.
 */
function longDay(day: Date, language: Language): string {
  const written = (tag: string) => new Intl.DateTimeFormat(tag, { month: "long", day: "numeric", timeZone: "UTC" }).format(day);
  if (language === ENGLISH) return written("en-US");
  try {
    return written(language);
  } catch {
    return written("en-US");
  }
}

/**
 * The lines a host reads under "Share my link": the last 7 days, the 7 days before, and the small line.
 *
 * The members part is there only while she offers a membership, or when one of the member numbers is above zero
 * (choice K). In the first 14 days there is no second line (`before` is null), and the small line says since when
 * visits are counted (choice L). With `membersNamed` false no members are named at all: that is the phone apps'
 * line while their own memberships switch is off (choice K, part 2).
 *
 * `said`: the area "insights" in the reader's language (English when left out). `withMembers`: the same two lines
 * with her new members at their end, each a whole sentence of its own (the area "insights-members"; plans/171,
 * part 4, piece 4d), in the reader's language too.
 */
export function visitLines(input: { last: VisitNumbers; before: VisitNumbers | null; offersMembership: boolean; since: Date | null; membersNamed?: boolean }, said: InsightsSaid = INSIGHTS_ENGLISH, withMembers: Pick<InsightsMembersWords, "visitsLast" | "visitsBefore"> = INSIGHTS_MEMBERS_WORDS): string[] {
  const { last, before, since } = input;
  const words = said.words.visits;
  const members = input.membersNamed !== false && (input.offersMembership || last.members > 0 || (before?.members ?? 0) > 0);
  const line = (plain: string, named: string, numbers: VisitNumbers) => say(members ? named : plain, { days: VISITS.periodDays, visits: numbers.visits, requests: numbers.requests, members: numbers.members }, said.language);
  const lines = [line(words.last, withMembers.visitsLast, last)];
  if (before) lines.push(line(words.before, withMembers.visitsBefore, before));
  // The day stands inside the sentence, so it follows it: English while the sentence still waits.
  lines.push(since ? say(words.estimateSince, { day: longDay(since, sentenceLanguage(words.estimateSince, INSIGHTS_WORDS.visits.estimateSince, said.language)) }, said.language) : words.estimate);
  return lines;
}
