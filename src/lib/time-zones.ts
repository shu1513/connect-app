/**
 * Today's names of zones that a runtime may still list only under an older name ("Asia/Calcutta" for
 * "Asia/Kolkata"). Phones and some browsers report today's name, so it has to be in the list as well:
 * otherwise the person's own zone is not found, and not accepted when it is sent.
 */
const TODAYS_NAMES = [
  "Africa/Asmara",
  "America/Argentina/Buenos_Aires",
  "America/Argentina/Catamarca",
  "America/Argentina/Cordoba",
  "America/Argentina/Jujuy",
  "America/Argentina/Mendoza",
  "America/Atikokan",
  "America/Indiana/Indianapolis",
  "America/Kentucky/Louisville",
  "America/Nuuk",
  "Asia/Ho_Chi_Minh",
  "Asia/Kathmandu",
  "Asia/Kolkata",
  "Asia/Yangon",
  "Atlantic/Faroe",
  "Europe/Kyiv",
  "Pacific/Chuuk",
  "Pacific/Kanton",
  "Pacific/Pohnpei",
];

/** Whether the runtime can work with this name at all (an old runtime may not know a new one). */
function known(zone: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

/** Every time zone name we accept, for example "America/New_York". */
export function timeZones(): string[] {
  const listed = Intl.supportedValuesOf("timeZone");
  const zones = [...listed, ...TODAYS_NAMES.filter((zone) => !listed.includes(zone) && known(zone))].sort();
  return zones.includes("UTC") ? zones : ["UTC", ...zones];
}

export function isTimeZone(value: string): boolean {
  return timeZones().includes(value);
}

/**
 * The time zone to keep when the last step of signing up is finished. Nobody is asked for one there:
 * the browser or the phone sends its own. A zone the person has saved already stays (someone who
 * comes back to accept new terms keeps theirs). Otherwise the sent zone is kept if it is one we
 * accept. Otherwise none: emails then use the zone they use for anyone without one, and the person
 * can choose one under "My account".
 */
export function zoneAtSignUp(saved: string | null, sent: string): string | null {
  return saved ?? (isTimeZone(sent) ? sent : null);
}

// The short list itself is in `src/lib/home/zone-list.ts`, where the phone apps can read it too.
export { ZONE_GROUPS, ZONE_WORDS, zoneCity, zoneChoices, zoneGroups, zoneList, zoneName, zoneSaid, type ZoneChoice } from "./home/zone-list";

/**
 * Does this machine know the clocks of 2026? (plans/96-short-time-zone-list.md, second part.)
 *
 * Connect works out every time in a zone from the zone data of the program that runs it (Node). In 2026
 * Manitoba, Alberta and British Columbia stopped changing their clocks. A machine with older data does not
 * know it, and shows people there every time one hour off for the winter half of the year, with nothing
 * else going wrong. So the three are asked directly: the hour on their clocks at 18:00 UTC on 15 January 2027.
 * The three changes came into the zone data one after another, so a machine can know one and not the others.
 */
const CLOCKS_SINCE_2026: readonly { place: string; zone: string; hour: number }[] = [
  { place: "Manitoba", zone: "America/Winnipeg", hour: 13 },
  { place: "Alberta", zone: "America/Edmonton", hour: 12 },
  { place: "British Columbia", zone: "America/Vancouver", hour: 11 },
];
const ASKED_AT = new Date(Date.UTC(2027, 0, 15, 18));

/** The hour of the day (0 to 23) on a zone's clocks at one moment, by this machine's zone data. */
export function hourInZone(zone: string, at: Date): number {
  return Number(new Intl.DateTimeFormat("en-US", { timeZone: zone, hour: "numeric", hourCycle: "h23" }).format(at));
}

/**
 * The provinces whose clocks this machine still changes, by name. Empty on a machine that knows the clocks of
 * 2026. `hour` is only handed in by a test.
 */
export function placesWithOldClocks(hour: (zone: string, at: Date) => number = hourInZone): string[] {
  return CLOCKS_SINCE_2026.filter((one) => hour(one.zone, ASKED_AT) !== one.hour).map((one) => one.place);
}

/** "Manitoba", "Manitoba and Alberta", "Manitoba, Alberta and British Columbia". */
const named = (places: string[]) => (places.length < 2 ? places.join("") : `${places.slice(0, -1).join(", ")} and ${places[places.length - 1]}`);

/** What the founder is told on the Admin page, and what our own log says, about the provinces this machine gets wrong. */
export const OLD_ZONE_DATA_WORDS = {
  title: "This server's time zone data is out of date",
  words: (places: string[]) =>
    `Since 2026 the clocks in ${named(places)} no longer change twice a year, and this server does not know it. Hosts and customers there see every time one hour off during the winter half of the year. Nothing else is affected. The fix is to update Node, the program that runs the website, to its newest version on the server, and to start the website again.`,
  log: (places: string[]) => `the server's time zone data is out of date: it still changes the clocks in ${named(places)}, so times there are one hour off in winter. Update Node to a version with current zone data`,
};
