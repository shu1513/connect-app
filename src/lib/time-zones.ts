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
 * can choose one under "Your account".
 */
export function zoneAtSignUp(saved: string | null, sent: string): string | null {
  return saved ?? (isTimeZone(sent) ? sent : null);
}

/** One line of a list of time zones: the zone that is saved when it is chosen, and the words shown for it. */
export type ZoneChoice = { zone: string; name: string };

type ZoneLine = { zone: string; name: string; also?: readonly string[] };

/**
 * The short list a person chooses a time zone from (plans/96-short-time-zone-list.md): the clocks
 * of the countries a host can be based in, under plain names, in place of every zone in the world.
 *
 * `zone` is what is saved when the line is chosen. `also` are the main zones of those countries
 * that keep exactly the same clock, all year: Jonas in Vienna sees "Central Europe" as chosen, and
 * his own "Europe/Vienna" stays what is saved (`zoneChoices`). A place that does not change its
 * clocks in summer while its neighbours do has a line of its own (Arizona, four provinces of Canada,
 * Brisbane, Darwin). Which zones Connect accepts is not decided here: `timeZones` above.
 */
export const ZONE_GROUPS: readonly { title: string; lines: readonly ZoneLine[] }[] = [
  {
    title: "United States and Canada",
    lines: [
      { zone: "America/New_York", name: "Eastern Time (New York, Toronto)", also: ["America/Toronto", "America/Detroit", "America/Indiana/Indianapolis", "America/Indianapolis"] },
      { zone: "America/Chicago", name: "Central Time (Chicago)" },
      { zone: "America/Denver", name: "Mountain Time (Denver)", also: ["America/Boise"] },
      { zone: "America/Phoenix", name: "Arizona (Phoenix)" },
      { zone: "America/Los_Angeles", name: "Pacific Time (Los Angeles)" },
      { zone: "America/Anchorage", name: "Alaska (Anchorage)", also: ["America/Juneau"] },
      { zone: "Pacific/Honolulu", name: "Hawaii (Honolulu)" },
      { zone: "America/Halifax", name: "Atlantic Time (Halifax)", also: ["America/Moncton"] },
      { zone: "America/St_Johns", name: "Newfoundland (St. John's)" },
      // Manitoba, Alberta and British Columbia stopped changing their clocks in 2026 (zone data 2026f), so they no
      // longer keep a United States clock all year. Each has its own line, and none stands under another: a
      // machine with older zone data still gives them their old clocks.
      { zone: "America/Winnipeg", name: "Manitoba (Winnipeg)" },
      { zone: "America/Regina", name: "Saskatchewan (Regina)" },
      { zone: "America/Edmonton", name: "Alberta (Edmonton)" },
      { zone: "America/Vancouver", name: "British Columbia (Vancouver)" },
    ],
  },
  {
    title: "Europe",
    lines: [
      { zone: "Europe/London", name: "Western Europe (London, Dublin, Lisbon)", also: ["Europe/Dublin", "Europe/Lisbon", "Atlantic/Madeira", "Atlantic/Canary"] },
      {
        zone: "Europe/Paris",
        name: "Central Europe (Paris, Berlin, Madrid, Rome)",
        // The own zones of the other twenty host countries on this clock.
        also: ["Europe/Amsterdam", "Europe/Berlin", "Europe/Bratislava", "Europe/Brussels", "Europe/Budapest", "Europe/Copenhagen", "Europe/Gibraltar", "Europe/Ljubljana", "Europe/Luxembourg", "Europe/Madrid", "Europe/Malta", "Europe/Oslo", "Europe/Prague", "Europe/Rome", "Europe/Stockholm", "Europe/Vaduz", "Europe/Vienna", "Europe/Warsaw", "Europe/Zagreb", "Europe/Zurich"],
      },
      { zone: "Europe/Athens", name: "Eastern Europe (Athens, Helsinki, Bucharest)", also: ["Asia/Nicosia", "Europe/Bucharest", "Europe/Helsinki", "Europe/Riga", "Europe/Sofia", "Europe/Tallinn", "Europe/Vilnius"] },
    ],
  },
  {
    title: "Asia and Pacific",
    lines: [
      { zone: "Asia/Singapore", name: "Singapore, Hong Kong", also: ["Asia/Hong_Kong"] },
      { zone: "Asia/Tokyo", name: "Japan (Tokyo)" },
      { zone: "Australia/Sydney", name: "Australia (Sydney, Melbourne)", also: ["Australia/Melbourne", "Australia/Hobart"] },
      { zone: "Australia/Brisbane", name: "Australia (Brisbane)" },
      { zone: "Australia/Adelaide", name: "Australia (Adelaide)" },
      { zone: "Australia/Darwin", name: "Australia (Darwin)" },
      { zone: "Australia/Perth", name: "Australia (Perth)" },
      { zone: "Pacific/Auckland", name: "New Zealand (Auckland)" },
    ],
  },
];

/** A zone by its city, for one that has no line of its own: "Asia/Kolkata" is "Kolkata". */
export const zoneCity = (zone: string): string => zone.slice(zone.lastIndexOf("/") + 1).replace(/_/g, " ");

/**
 * The short list for one person. `own` is the zone they have (saved, or reported by their browser),
 * or null. A line that stands for their zone carries their zone, so saving changes nothing for
 * them. `first` is their zone by its city when no line stands for it (Priya in Mumbai: "Kolkata"),
 * otherwise null.
 */
export function zoneChoices(own: string | null): { first: ZoneChoice | null; groups: { title: string; choices: ZoneChoice[] }[] } {
  let found = false;
  const groups = ZONE_GROUPS.map(({ title, lines }) => ({
    title,
    choices: lines.map(({ zone, name, also }) => {
      const theirs = own !== null && (zone === own || Boolean(also?.includes(own)));
      found ||= theirs;
      return { zone: theirs ? own : zone, name };
    }),
  }));
  return { first: own !== null && !found ? { zone: own, name: zoneCity(own) } : null, groups };
}

/** The same short list as one list from top to bottom, as the phone apps are sent it. */
export function zoneList(own: string | null): ZoneChoice[] {
  const { first, groups } = zoneChoices(own);
  return [...(first ? [first] : []), ...groups.flatMap((group) => group.choices)];
}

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
