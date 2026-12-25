/**
 * The short list of time zones, under plain names (plans/96-short-time-zone-list.md). It stands here, with the
 * rules the phone apps read as they are, since a host's page lets a visitor look at her times in another zone
 * (plans/148-time-zone-on-a-host-page.md) and the app builds the same list on the phone. This file imports
 * nothing. `src/lib/time-zones.ts` hands it on to the rest of the website.
 */

/** One line of a list of time zones: the zone that is saved when it is chosen, and the words shown for it. */
export type ZoneChoice = { zone: string; name: string };

/**
 * The names the short list shows, and the few words of the list itself: sentences only, so that they can be said
 * in a person's language (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2a). Which zone a name
 * stands for is in `ZONE_GROUPS` below; a zone's own key ("America/New_York") is what is saved, and is never said.
 */
export const ZONE_WORDS = {
  groups: {
    northAmerica: "United States and Canada",
    europe: "Europe",
    asiaPacific: "Asia and Pacific",
  },
  names: {
    newYork: "Eastern Time (New York, Toronto)",
    chicago: "Central Time (Chicago)",
    denver: "Mountain Time (Denver)",
    phoenix: "Arizona (Phoenix)",
    losAngeles: "Pacific Time (Los Angeles)",
    anchorage: "Alaska (Anchorage)",
    honolulu: "Hawaii (Honolulu)",
    halifax: "Atlantic Time (Halifax)",
    stJohns: "Newfoundland (St. John's)",
    winnipeg: "Manitoba (Winnipeg)",
    regina: "Saskatchewan (Regina)",
    edmonton: "Alberta (Edmonton)",
    vancouver: "British Columbia (Vancouver)",
    london: "Western Europe (London, Dublin, Lisbon)",
    paris: "Central Europe (Paris, Berlin, Madrid, Rome)",
    athens: "Eastern Europe (Athens, Helsinki, Bucharest)",
    singapore: "Singapore, Hong Kong",
    tokyo: "Japan (Tokyo)",
    sydney: "Australia (Sydney, Melbourne)",
    brisbane: "Australia (Brisbane)",
    adelaide: "Australia (Adelaide)",
    darwin: "Australia (Darwin)",
    perth: "Australia (Perth)",
    auckland: "New Zealand (Auckland)",
  },
  /** The last line of the website's short list: it opens the list of every zone. */
  more: "More time zones…",
  /** The first line of that long list, until a zone is picked from it. */
  choose: "Choose a time zone…",
  backToShort: "Back to the short list",
  /** The same way to every zone in the phone apps, where it opens a search. */
  moreInApp: "More time zones",
  closeSearch: "Close the search",
  find: "Find my time zone",
  findExample: "A city, for example London",
  noneFound: "No time zone with that name. Try the nearest large city.",
} as const;

type ZoneLine = { zone: string; name: keyof typeof ZONE_WORDS.names; also?: readonly string[] };

/**
 * The short list a person chooses a time zone from (plans/96-short-time-zone-list.md): the clocks
 * of the countries a host can be based in, under plain names, in place of every zone in the world.
 *
 * `zone` is what is saved when the line is chosen. `name` is which of the names above the line shows, and `title`
 * which of the three headings its group has. `also` are the main zones of those countries
 * that keep exactly the same clock, all year: Jonas in Vienna sees "Central Europe" as chosen, and
 * his own "Europe/Vienna" stays what is saved (`zoneChoices`). A place that does not change its
 * clocks in summer while its neighbours do has a line of its own (Arizona, four provinces of Canada,
 * Brisbane, Darwin). Which zones Connect accepts is not decided here: `timeZones` above.
 */
export const ZONE_GROUPS: readonly { title: keyof typeof ZONE_WORDS.groups; lines: readonly ZoneLine[] }[] = [
  {
    title: "northAmerica",
    lines: [
      { zone: "America/New_York", name: "newYork", also: ["America/Toronto", "America/Detroit", "America/Indiana/Indianapolis", "America/Indianapolis"] },
      { zone: "America/Chicago", name: "chicago" },
      { zone: "America/Denver", name: "denver", also: ["America/Boise"] },
      { zone: "America/Phoenix", name: "phoenix" },
      { zone: "America/Los_Angeles", name: "losAngeles" },
      { zone: "America/Anchorage", name: "anchorage", also: ["America/Juneau"] },
      { zone: "Pacific/Honolulu", name: "honolulu" },
      { zone: "America/Halifax", name: "halifax", also: ["America/Moncton"] },
      { zone: "America/St_Johns", name: "stJohns" },
      // Manitoba, Alberta and British Columbia stopped changing their clocks in 2026 (zone data 2026f), so they no
      // longer keep a United States clock all year. Each has its own line, and none stands under another: a
      // machine with older zone data still gives them their old clocks.
      { zone: "America/Winnipeg", name: "winnipeg" },
      { zone: "America/Regina", name: "regina" },
      { zone: "America/Edmonton", name: "edmonton" },
      { zone: "America/Vancouver", name: "vancouver" },
    ],
  },
  {
    title: "europe",
    lines: [
      { zone: "Europe/London", name: "london", also: ["Europe/Dublin", "Europe/Lisbon", "Atlantic/Madeira", "Atlantic/Canary"] },
      {
        zone: "Europe/Paris",
        name: "paris",
        // The own zones of the other twenty host countries on this clock.
        also: ["Europe/Amsterdam", "Europe/Berlin", "Europe/Bratislava", "Europe/Brussels", "Europe/Budapest", "Europe/Copenhagen", "Europe/Gibraltar", "Europe/Ljubljana", "Europe/Luxembourg", "Europe/Madrid", "Europe/Malta", "Europe/Oslo", "Europe/Prague", "Europe/Rome", "Europe/Stockholm", "Europe/Vaduz", "Europe/Vienna", "Europe/Warsaw", "Europe/Zagreb", "Europe/Zurich"],
      },
      { zone: "Europe/Athens", name: "athens", also: ["Asia/Nicosia", "Europe/Bucharest", "Europe/Helsinki", "Europe/Riga", "Europe/Sofia", "Europe/Tallinn", "Europe/Vilnius"] },
    ],
  },
  {
    title: "asiaPacific",
    lines: [
      { zone: "Asia/Singapore", name: "singapore", also: ["Asia/Hong_Kong"] },
      { zone: "Asia/Tokyo", name: "tokyo" },
      { zone: "Australia/Sydney", name: "sydney", also: ["Australia/Melbourne", "Australia/Hobart"] },
      { zone: "Australia/Brisbane", name: "brisbane" },
      { zone: "Australia/Adelaide", name: "adelaide" },
      { zone: "Australia/Darwin", name: "darwin" },
      { zone: "Australia/Perth", name: "perth" },
      { zone: "Pacific/Auckland", name: "auckland" },
    ],
  },
];

/** The three groups with their headings and names as said to one reader (`words` is the area "zones" in their language). */
export function zoneGroups(words: typeof ZONE_WORDS): { title: string; lines: { zone: string; name: string; also?: readonly string[] }[] }[] {
  return ZONE_GROUPS.map(({ title, lines }) => ({ title: words.groups[title], lines: lines.map((line) => ({ ...line, name: words.names[line.name] })) }));
}

/** A zone by its city, for one that has no line of its own: "Asia/Kolkata" is "Kolkata". */
export const zoneCity = (zone: string): string => zone.slice(zone.lastIndexOf("/") + 1).replace(/_/g, " ");

/**
 * The short list for one person. `own` is the zone they have (saved, or reported by their browser),
 * or null. A line that stands for their zone carries their zone, so saving changes nothing for
 * them. `first` is their zone by its city when no line stands for it (Priya in Mumbai: "Kolkata"),
 * otherwise null.
 */
export function zoneChoices(words: typeof ZONE_WORDS, own: string | null): { first: ZoneChoice | null; groups: { title: string; choices: ZoneChoice[] }[] } {
  let found = false;
  const groups = zoneGroups(words).map(({ title, lines }) => ({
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
export function zoneList(words: typeof ZONE_WORDS, own: string | null): ZoneChoice[] {
  const { first, groups } = zoneChoices(words, own);
  return [...(first ? [first] : []), ...groups.flatMap((group) => group.choices)];
}

/** The plain name of a zone for one person: its line's name, or its city where no line stands for it. */
export function zoneName(words: typeof ZONE_WORDS, zone: string, own: string | null): string {
  return zoneList(words, own).find((one) => one.zone === zone)?.name ?? zoneList(words, zone).find((one) => one.zone === zone)?.name ?? zoneCity(zone);
}

/**
 * A time zone's plain name for a sentence that names one zone: "Pacific Time (Los Angeles)" for
 * "America/Los_Angeles", "Central Europe (Paris, Berlin, Madrid, Rome)" for "Europe/Vienna", and the city
 * ("Kolkata") for a zone the short list has no line for. Never the key itself: a key is what is saved, not what is
 * said. `words` is the area "zones" in the reader's language (plans/171, part 3, piece 3a).
 */
export const zoneSaid = (words: typeof ZONE_WORDS, zone: string): string => zoneName(words, zone, zone);
