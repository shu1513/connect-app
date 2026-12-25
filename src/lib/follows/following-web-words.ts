/**
 * What only the website's page "Hosts I follow" says (plans/171-the-app-in-your-language/02-a-customers-way.md,
 * piece 2f): the tick for a host's diary, and the sentence about how many emails of each kind there can be.
 *
 * Kept apart from src/lib/home/following-words.ts on purpose: the phone apps carry that file and their door reads
 * it, and the apps show nothing of a project or a diary (the stores' rules). This file is never read by the
 * door for the phone apps, and its area, "following-web", is not one the apps carry
 * (src/lib/home/following-words.test.ts holds both).
 *
 * Sentences only.
 */
export const FOLLOWING_WEB_WORDS = {
  /** Over the list, while emails about hosts are switched on. The sentence about the time zone follows it (the area "following"). */
  emailNote: "You can get an email about a host, if you tick it below: no more than one of each kind per host every {hours, plural, one {# hour} other {# hours}}, and {perDay} a day in all.",
  /** The second tick of a host's choice, only for a host whose project can be seen. */
  whenDiary: "When they write in their diary",
} as const;
