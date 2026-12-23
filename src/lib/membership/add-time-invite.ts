/**
 * "Add time, then invite" (plans/163-add-time-then-invite.md): a host presses "Invite Sam to your membership", her
 * hours have no room for one more member, and she marks the missing time on the calendar of her hours. One button
 * then saves her hours and invites.
 *
 * Nothing here decides anything new. Her hours are saved by the step that always saves them (the website's, or the
 * apps' with their own rule), and the invitation is `invite` (join.ts), which checks everything again, the room too.
 */
import "server-only";
import { db } from "@/db";
import { CalendarError, calendarOf, hoursAndTimeOff, mayKeepMemberHours } from "@/lib/booking/calendar";
import { ownDaysOf } from "@/lib/booking/own-days";
import { todayIn } from "@/lib/booking/slots";
import { addDays } from "@/lib/home/calendar";
import { INVITE_HOURS_WORDS } from "@/lib/home/invite-hours";
import { invite } from "./join";

/**
 * Her hours are saved, then the customer is invited. Two steps, not one: when the invitation is refused after her
 * hours were saved, the hours stay, and the refusal (a MembershipError) says why nobody was invited.
 *
 * `save` saves what she painted and says whether it was saved. "ask": that step wanted her to choose for her members
 * first, so nothing was saved; that step is on her hours page only, and here it is one sentence (a CalendarError).
 */
export async function addTimeThenInvite(input: { hostId: string; customerId: string; save: () => Promise<"saved" | "ask"> }): Promise<void> {
  if ((await input.save()) === "ask") throw new CalendarError(INVITE_HOURS_WORDS.tooLittle);
  await invite({ hostId: input.hostId, customerId: input.customerId, now: new Date() });
}

/** What the website's calendar of hours is drawn from, as her page "Available hours" hands it over: for the box "Invite Sam". */
export async function hoursGridOf(user: { id: string; timeZone: string | null }, now: Date) {
  const calendar = await calendarOf(user.id, user.timeZone);
  const [{ hours, off }, ownDays, forMembers] = await Promise.all([hoursAndTimeOff(user.id, now), ownDaysOf(db, user.id), mayKeepMemberHours(user.id)]);
  const today = todayIn(calendar.timeZone, now);
  return {
    owner: user.id,
    timeZone: calendar.timeZone,
    today,
    weekly: hours.map((h) => ({ id: h.id, weekday: h.weekday, startMinute: h.startMinute, endMinute: h.endMinute, membersOnly: h.membersOnly })),
    // The days of this week that have passed are drawn too, as on her hours page.
    dates: ownDays.filter((date) => date.day >= addDays(today, -7)),
    off: off.map((t) => ({ startsAt: t.startsAt.toISOString(), endsAt: t.endsAt.toISOString() })),
    forMembers,
  };
}
