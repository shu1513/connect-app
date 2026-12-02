/** How many identity checks a person may start. In a file of its own so that sentences can name it without reading the database. */
export const IDENTITY_TRIES = 3;

const HOUR = 3_600_000;

/**
 * Whether a person born on this day is 18 at this moment, wherever on Earth they are. True only once their 18th
 * birthday has begun everywhere (the last place is 12 hours behind UTC); false only while it has begun nowhere
 * (the first place is 14 hours ahead of UTC); null in the hours between, when it depends on where the person is:
 * not decided, and the check is read again later.
 */
export function adultAt(born: { year: number; month: number; day: number }, now: number): boolean | null {
  const eighteenth = Date.UTC(born.year + 18, born.month - 1, born.day);
  if (now >= eighteenth + 12 * HOUR) return true;
  if (now < eighteenth - 14 * HOUR) return false;
  return null;
}
