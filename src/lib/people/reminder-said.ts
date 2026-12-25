/**
 * Everything a host's reminders are said from, for one reader (plans/171, part 3, piece 3r): the area "reminders"
 * with the sentences it shares with other areas, in the reader's language. For a page and for the phone
 * apps' door; a screen of the apps asks its own carried words (mobile/src/home/reminder-said.ts).
 */
import type { Language } from "@/lib/home/languages";
import { commaList, type ReminderSaid } from "@/lib/home/reminder-words";
import { words } from "@/words/areas";

export function reminderSaidIn(language: Language): ReminderSaid {
  const lists = words(language, "lists");
  const grid = words(language, "hours-grid");
  return { words: words(language, "reminders"), wentWrong: words(language, "sign-in").wentWrong, done: grid.done, lists, commas: commaList(grid, lists), language };
}
