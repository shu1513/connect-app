import { saveZoneAction } from "@/app/host/calendar/actions";
import { APP_NAME } from "@/lib/home/app-name";
import { say } from "@/lib/home/say";
import { hoursGridSaid } from "@/lib/hours-grid-said";
import { viewerLanguage } from "@/lib/language";
import { hoursGridOf } from "@/lib/membership/add-time-invite";
import { hostSaidIn } from "@/lib/membership/host-said";
import { timeZones } from "@/lib/time-zones";
import { words } from "@/words/areas";
import { CalendarZone } from "./calendar-zone";
import { HoursGrid } from "./hours-grid";
import { InviteHoursBox } from "./invite-hours-box";

/**
 * The box "Members-only hours": her calendar over the page, where what she paints is for members only (plans/193;
 * the founder, 30 December 2026). Opened by "Add members-only hours" in the form of her membership, in the
 * Membership row of Hosting and in the box on the page after a call (plans/199). Closing it, and a save that went
 * through, lead to `backTo`: the page it stood over, with what she typed still in the form's fields.
 */
export async function MemberHoursBox({ user, now, backTo }: { user: { id: string; timeZone: string | null }; now: Date; backTo: string }) {
  const language = await viewerLanguage();
  const said = hostSaidIn(language);
  const grid = await hoursGridOf(user, now);
  return (
    <InviteHoursBox title={said.memberHoursTitle} close={words(language, "home-calendar").close} closeTo={backTo}>
      <CalendarZone zones={timeZones()} saved={grid.timeZone} owner={user.id} words={words(language, "zones")} label={words(language, "hours").zoneLabel} save={said.formSave} notSent={say(words(language, "app").unreachable, { app: APP_NAME }, language)} action={saveZoneAction} />
      <HoursGrid {...grid} forMembers boxed said={await hoursGridSaid()} startMembers then={backTo} />
    </InviteHoursBox>
  );
}
