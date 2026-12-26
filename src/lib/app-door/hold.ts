/**
 * The box of a host who is on hold, for the phone apps (plans/179-someone-else-took-my-call-without-staff.md, part
 * 3): the website's own sentence and button, and the website's page of the face check that lifts the hold (Amazon's
 * screen has no version for the app, so the app opens that page). Null for everyone it is not for, and for a paused
 * account, as on the website.
 */
import { db } from "@/db";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { HOLD_CHECK_PAGE } from "@/lib/safety/face-words";
import { isOnHold } from "@/lib/safety/hold";
import { faceSaidIn } from "@/lib/safety/said";
import type { AppHold } from "./types";

export async function holdBoxFor(person: { id: string; paused: boolean }, language: Language = ENGLISH): Promise<AppHold | null> {
  if (person.paused || !(await isOnHold(db, person.id))) return null;
  const said = faceSaidIn(language);
  return { sentence: said.own.holdNotice, button: said.shared.button, page: HOLD_CHECK_PAGE };
}
