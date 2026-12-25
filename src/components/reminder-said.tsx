"use client";

import { createContext, type ReactNode, useContext } from "react";
import { REMINDER_ENGLISH, type ReminderSaid } from "@/lib/home/reminder-words";

const Said = createContext<ReminderSaid>(REMINDER_ENGLISH);

/**
 * A host's reminder words for the parts of a page that run in the browser (plans/171, part 3, piece 3r): the page
 * says them once, in her language (`reminderSaidIn`), and the bell and the box "Reminder" ask with
 * `useReminderSaid`. A part drawn where no page said them reads English.
 */
export function ReminderSaidHere({ said, children }: { said: ReminderSaid; children: ReactNode }) {
  return <Said value={said}>{children}</Said>;
}

export function useReminderSaid(): ReminderSaid {
  return useContext(Said);
}
