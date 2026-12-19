/**
 * The short list of time zones, under plain names (plans/96-short-time-zone-list.md). It stands here, with the
 * rules the phone apps read as they are, since a host's page lets a visitor look at her times in another zone
 * (plans/148-time-zone-on-a-host-page.md) and the app builds the same list on the phone. This file imports
 * nothing. `src/lib/time-zones.ts` hands it on to the rest of the website.
 */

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

/** The plain name of a zone for one person: its line's name, or its city where no line stands for it. */
export function zoneName(zone: string, own: string | null): string {
  return zoneList(own).find((one) => one.zone === zone)?.name ?? zoneList(zone).find((one) => one.zone === zone)?.name ?? zoneCity(zone);
}
