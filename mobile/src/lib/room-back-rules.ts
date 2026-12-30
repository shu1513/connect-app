/**
 * The home row "Maya Chen has room for your membership again" (plans/191-members-when-dates-are-taken-off.md,
 * rule 3), as the server sends it: read as something that may be anything. A row that cannot be read is left out;
 * a server from before the row sends none.
 */
export type RoomBackRow = { membershipId: string; /** The sentence in parts: plain words, and the host's name in bold. */ said: (string | { bold: string })[]; resume: string; away: string };

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string" && value !== "";
const isPart = (value: unknown): value is string | { bold: string } => typeof value === "string" || (isThing(value) && typeof value.bold === "string");

export function roomBackOf(value: unknown): RoomBackRow[] {
  if (!Array.isArray(value)) return [];
  return value.filter((one): one is RoomBackRow => isThing(one) && isText(one.membershipId) && Array.isArray(one.said) && one.said.length > 0 && one.said.every(isPart) && isText(one.resume) && isText(one.away));
}
