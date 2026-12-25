import { answer, appRequest, refuse, refuseWith } from "@/lib/app-door/gate";
import { contactKey, named } from "@/lib/app-door/people";
import type { AppReminderDone, AppReminderPeople } from "@/lib/app-door/types";
import { checkInToday } from "@/lib/home/check-in";
import { addReminder, peopleToRemind, ReminderError, removeCheckIn } from "@/lib/people/check-ins";
import { words } from "@/words/areas";

/**
 * A host's reminders on her calendar, from the phone app (plans/159-reminders-on-the-calendar.md, part 3), on the
 * very functions the website's calendar uses:
 *
 *   GET  /api/app/reminders/people                              "Add a person": whom a reminder of hers can be about
 *   POST /api/app/reminders/add     { day, text, people }       "Save": `people` are marks from that list
 *   POST /api/app/reminders/remove  { id }                      "Remove" and "Done": that one reminder of hers, whole
 *
 * The host is whoever is signed in, never something that was sent. Who may have a reminder, about whom, for which
 * day and how many is decided in `addReminder`; a person is named by the mark the list sent, and a mark that is not
 * on her list is refused before anything is asked about anyone. A reminder that is hidden from her, or not hers, is
 * "not there" for "remove", as on the website.
 *
 * What a step is refused with is the area "reminder-refusals", in the asker's language (plans/171, part 3, piece 3r).
 */
export async function GET(request: Request, context: { params: Promise<{ step: string }> }) {
  const { step } = await context.params;
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  if (step !== "people") return refuse("not_found");
  const me = asked.person!;
  const body: AppReminderPeople = { people: (await peopleToRemind(me.id, new Date())).map((one) => ({ key: contactKey(me.id, one.id), name: named(one.name, "customer", asked.language).name })) };
  return answer(body);
}

export async function POST(request: Request, context: { params: Promise<{ step: string }> }) {
  const { step } = await context.params;
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  if (step !== "add" && step !== "remove") return refuse("not_found");
  const me = asked.person!;
  const sent: unknown = await request.json().catch(() => null);
  const given = (sent !== null && typeof sent === "object" ? sent : {}) as { id?: unknown; day?: unknown; text?: unknown; people?: unknown };
  const done: AppReminderDone = { done: true };
  const now = new Date();
  try {
    if (step === "remove") {
      if (typeof given.id !== "string") return refuse("not_valid");
      // Gone already, hidden or not hers: nothing is removed, and nothing is said about which.
      await removeCheckIn({ hostId: me.id, id: given.id });
      return answer(done);
    }
    if (!Array.isArray(given.people) || !given.people.every((mark) => typeof mark === "string")) return refuse("not_valid");
    const marks = given.people as string[];
    // The marks stand for people on her own list of who a reminder can be about; any other mark is nobody's.
    const byMark = new Map((marks.length > 0 ? await peopleToRemind(me.id, now) : []).map((one) => [contactKey(me.id, one.id), one.id]));
    if (!marks.every((mark) => byMark.has(mark))) return refuse("not_valid", words(asked.language, "reminder-refusals").notAllowed, undefined, asked.language);
    await addReminder({ hostId: me.id, day: given.day, text: given.text, customerIds: marks.map((mark) => byMark.get(mark)!), today: checkInToday(me.timeZone, now), now });
    return answer(done);
  } catch (error) {
    if (error instanceof ReminderError) return refuseWith("not_valid", error, asked.language);
    // Never the error itself: a database error carries the statement's values, which here are her words.
    console.error(`[reminders] a reminder step failed for the app (${error instanceof Error ? error.name : "unknown error"})`);
    return refuse("not_valid", words(asked.language, "reminder-refusals").wentWrong, undefined, asked.language);
  }
}
