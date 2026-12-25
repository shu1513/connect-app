import { useMemo } from "react";
import { commaList, type ReminderSaid } from "../../../src/lib/home/reminder-words";
import { useLanguage, useWords } from "@/lib/language";

/**
 * Everything a host's reminders are said from on a screen, in the language in effect (plans/171, part 3, piece 3r):
 * the area "reminders" with the sentences it shares with other areas ("Something went wrong. …" of "sign-in", the
 * join of several names of "lists", and the comma and "Done" of "hours-grid"). The same on the website
 * (src/lib/people/reminder-said.ts).
 */
export function useReminderSaid(): ReminderSaid {
  const language = useLanguage();
  const words = useWords("reminders");
  const wentWrong = useWords("sign-in").wentWrong;
  const lists = useWords("lists");
  const grid = useWords("hours-grid");
  return useMemo(() => ({ words, wentWrong, done: grid.done, lists, commas: commaList(grid, lists), language }), [words, wentWrong, lists, grid, language]);
}
