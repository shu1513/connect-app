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
