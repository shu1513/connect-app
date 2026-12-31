"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import type { AppCalendarCut } from "@/lib/app-door/types";
import { CalendarError, CHANGED_MEANWHILE, calendarOf, LOOK_AGAIN, momentIn, saveCalendarChoices, saveCalendarZone, saveHours, type DateChoices, type HoursSet, type MemberChoice } from "@/lib/booking/calendar";
import { cutAnswerForSet, datesAnswer } from "@/lib/booking/cut-answer";
import { refusedFor } from "@/lib/booking/hours-refused";
import { keepCardFor, keepTime, removeKeptTime, type KeepCard } from "@/lib/booking/kept-times";
import { type Language } from "@/lib/home/languages";
import { isRefusalOf } from "@/lib/home/refusal";
import { viewerLanguage } from "@/lib/language";
import { withNotice } from "@/lib/notice";
import { getUser, requireActiveUser } from "@/lib/session";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

function back(text: string): never {
  redirect(withNotice("/host/calendar", text));
}

// What a step here has to say travels to the page in its address, or back to the page's script, already in the
// reader's language (plans/171, part 3, piece 3l), as the steps of "My cards" and of the Following page do.

/**
 * Why a step was refused, in the reader's language: the refusal's own sentence, with a day or a length in it written
 * the reader's way (`refusedFor`, which hands every other refusal back as it came).
 */
function problem(error: unknown, language: Language): string {
  if (error instanceof CalendarError) return refusalSaid(refusedFor(error, language), language);
  console.error("[calendar] action failed", error);
  return words(language, "hours-refusals").wentWrong;
}

export async function saveChoices(formData: FormData) {
  const user = await requireActiveUser();
  const language = await viewerLanguage();
  let notice: string;
  try {
    const calendar = await calendarOf(user.id, user.timeZone);
    // Her call lengths, one box each (plans/146-three-typed-call-lengths.md). An empty box is no length; anything else is
    // read as a number, and one that is not a length is refused where the choices are saved.
    const lengths = formData.getAll("length").map((typed) => String(typed).trim()).filter((typed) => typed !== "").map(Number);
    await saveCalendarChoices(user.id, {
      // (Her time zone is chosen right over her calendar now, and saved there: this form no longer carries it.)
      timeZone: String(formData.get("timeZone") ?? "") || calendar.timeZone,
      lengths,
      noticeMinutes: Number(formData.get("noticeMinutes")),
      horizonWeeks: Number(formData.get("horizonWeeks")),
      breakMinutes: Number(formData.get("breakMinutes")),
    });
    notice = words(language, "hours-terms").choicesSaved;
  } catch (error) {
    notice = problem(error, language);
  }
  back(notice);
}

// ---------------------------------------------------------------------------
// A time kept for one person (plans/56-a-time-for-one-person.md)
//
// What these steps say travels to the page already in the reader's language (plans/171, part 3, piece 3n): the
// sentences of the area "kept-time", and a refusal said as itself (`refusalSaid`), since one with a name or a
// number in it cannot be said again from its finished English.
// ---------------------------------------------------------------------------

/** The host keeps a time for one person. The typed day and time are read in her calendar's time zone. */
export async function keepTimeAction(formData: FormData) {
  const user = await requireActiveUser();
  const language = await viewerLanguage();
  let notice: string;
  try {
    const calendar = await calendarOf(user.id, user.timeZone);
    const customerId = String(formData.get("person") ?? "");
    await keepTime({ hostId: user.id, customerId, startsAt: momentIn(calendar.timeZone, String(formData.get("start") ?? "")), lengthMinutes: Number(formData.get("length")), now: new Date() });
    notice = words(language, "kept-time").kept;
  } catch (error) {
    notice = problem(error, language);
  }
  back(notice);
}

/**
 * The card of the person she chose in "A time for one person" (plans/97-keep-a-time-on-a-calendar.md). It reads and
 * changes nothing. Asked without sending the browser to the sign-in page; null when there is nothing to show: she is
 * not signed in any more, or the person is not one she can keep a time for (the rule is `keepCardFor`'s).
 *
 * `owner`: whose page asks. A tab left open while someone else signed in in this browser is shown nothing: the card
 * holds a host's private note, and it must never stand on a page that was drawn for another host.
 */
export async function keepCardAction(owner: string, personId: string): Promise<KeepCard | null> {
  const user = await getUser();
  if (!user || user.id !== owner || user.paused || typeof personId !== "string") return null;
  const calendar = await calendarOf(user.id, user.timeZone);
  return keepCardFor(user.id, personId, calendar.timeZone, new Date(), await viewerLanguage());
}

export type KeepAnswer = { kept: string } | { refused: string };

/**
 * "Keep this time" as the page's script sends it (plans/97): the same step as the form's (`keepTime`, with every
 * rule of plans/56), answered on the spot and not with a page loaded anew, so the answer stands beside the button
 * and, after a refusal, what she chose is still there to change. Kept: the page is drawn again in the same answer,
 * with the time among those she keeps. `owner`: whose page sends, as for Save on the calendar of hours.
 */
export async function keepTimeNow(owner: string, chosen: { person: string; start: string; length: number }): Promise<KeepAnswer> {
  const user = await getUser();
  const language = await viewerLanguage();
  const said = words(language, "kept-time");
  if (!user) return { refused: said.signedOut };
  if (user.id !== owner) return { refused: said.otherAccount };
  if (user.paused) redirect("/paused");
  try {
    const calendar = await calendarOf(user.id, user.timeZone);
    await keepTime({ hostId: user.id, customerId: String(chosen?.person ?? ""), startsAt: momentIn(calendar.timeZone, String(chosen?.start ?? "")), lengthMinutes: Number(chosen?.length), now: new Date() });
    refresh();
    return { kept: said.kept };
  } catch (error) {
    return { refused: problem(error, language) };
  }
}

export async function removeKeptAction(formData: FormData) {
  const user = await requireActiveUser();
  const language = await viewerLanguage();
  let notice: string = words(language, "kept-time").removed;
  try {
    await removeKeptTime({ hostId: user.id, keptTimeId: String(formData.get("id") ?? ""), now: new Date() });
  } catch (error) {
    notice = problem(error, language);
  }
  back(notice);
}

// ---------------------------------------------------------------------------
// Her hours, painted on the calendar and saved as one set (plans/94-available-hours-calendar.md)
// ---------------------------------------------------------------------------

/**
 * What Save on the calendar of hours is answered with: a sentence (saved), the step in which she chooses for her
 * members (nothing was saved), or why nothing was saved. `again`: her choices were made on facts that have changed
 * since, so the step she was shown is out of date and she looks at her hours again.
 */
export type HoursAnswer = { saved: string } | { ask: AppCalendarCut } | { refused: string; again?: boolean };

/**
 * Save on the calendar of hours: everything she painted, as one set, and (from the step for her members) her choice
 * for each of them with the mark of what she was shown. Saved together or not at all; every rule is `saveHours`'s,
 * which reads all of what is sent here as something anyone could have sent.
 */
export async function saveHoursAction(owner: string, set: HoursSet, choices?: { mark: string; members: MemberChoice[] }, dateChoices?: DateChoices): Promise<HoursAnswer> {
  // Asked without sending the browser to the sign-in page: someone whose sign-in ran out while painting keeps what she painted.
  const user = await getUser();
  const language = await viewerLanguage();
  if (!user) return { refused: words(language, "hours-refusals").signedOut };
  // The calendar she painted on was someone else's: this browser was signed in to another account meanwhile. Hours she adds name no row, so nothing else would stop them.
  if (user.id !== owner) return { refused: words(language, "hours-refusals").otherAccount };
  if (user.paused) redirect("/paused");
  try {
    await calendarOf(user.id, user.timeZone);
    // (This page knows the step for dates she took off, plans/191, rule 2: `dateChoices` are her choices in it.)
    const answer = await saveHours(user.id, set, choices, new Date(), { knows: true, choices: dateChoices });
    if ("askDates" in answer) return { ask: await datesAnswer(user.id, answer.askDates, language) };
    if ("ask" in answer) {
      // Nothing was saved: she is shown the step first. (The set passed its checks: every id is one.)
      // (The step is said in the reader's language: plans/171, part 3, piece 3n.)
      return { ask: await cutAnswerForSet(user.id, set, answer.ask, language) };
    }
    // The page is drawn again in the same answer, with her hours as they are saved now.
    refresh();
    const done = words(language, "hours-terms");
    // (Her choices for dates she took off are told to nobody yet: only a shorter week's choices are, at once.)
    return { saved: choices ? done.cutSaved : done.hoursSaved };
  } catch (error) {
    const refused = problem(error, language);
    // (Hours changed in the meantime, in another window say: the same choices could never be saved, so the step for her members closes too.)
    // Which refusal it is, is asked of the refusal itself, never of its words: they are in the reader's language.
    return { refused, ...(isRefusalOf(error, [LOOK_AGAIN.members, LOOK_AGAIN.noCut, CHANGED_MEANWHILE]) ? { again: true } : {}) };
  }
}

/**
 * Her time zone, right over her calendar (the founder, 30 December 2026): saved as soon as she picks one. The page is
 * then drawn again where it stands (`refresh`), not opened anew: hours she has painted and not saved yet stay on the
 * calendar, and the box "Members-only hours" stays open. Only a refusal leads somewhere, with its sentence: to where
 * the calendar stands (`backTo`: the Membership row of Hosting, or, for anything else, her hours page).
 * A tab left open while someone else signed in saves nothing to that other account.
 */
export async function saveZoneAction(backTo: string, formData: FormData) {
  const user = await requireActiveUser();
  const language = await viewerLanguage();
  try {
    if (String(formData.get("owner") ?? "") !== user.id) throw new CalendarError(CHANGED_MEANWHILE);
    await calendarOf(user.id, user.timeZone);
    await saveCalendarZone(user.id, String(formData.get("timeZone") ?? ""));
  } catch (error) {
    const said = problem(error, language);
    redirect(backTo.startsWith("/host?at=membership&") ? `${withNotice("/host", said)}&at=membership#membership` : withNotice("/host/calendar", said));
  }
  refresh();
}
