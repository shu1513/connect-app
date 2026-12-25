import { inviteWithHoursAction } from "@/app/contacts/actions";
import { inviteTitleSaid } from "@/lib/home/invite-words";
import { hoursGridSaid } from "@/lib/hours-grid-said";
import { viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";
import { hoursGridOf } from "@/lib/membership/add-time-invite";
import { HoursGrid } from "./hours-grid";
import { InviteHoursBox } from "./invite-hours-box";

/**
 * The box "Invite Sam" with the calendar of her hours in it (plans/163-add-time-then-invite.md), for the page after a
 * call and for her list of people. Drawn only when the page's address names it, for a host whose hours have no room
 * for one more member: `week` is what her usual week must hold in all, in minutes, before one fits.
 *
 * What she paints starts as "Members only": she adds the time for a member (she can change a block to "Everyone").
 * `target`: who "Save and invite" invites, as the action reads it.
 *
 * The box's own lines are said in the language of the host who looks (plans/171, part 3, piece 3o; the area
 * "invite"). The calendar's own words are the calendar's (piece 3m), handed to it as on "Available hours".
 */
export async function InviteHours({ user, name, week, target, closeTo }: { user: { id: string; timeZone: string | null }; name: string; week: number; target: { customerId: string } | { callId: string }; closeTo: string }) {
  const grid = await hoursGridOf(user, new Date());
  const language = await viewerLanguage();
  const invite = words(language, "invite");
  const { moreMinutes, moreHours, moreHoursMinutes } = words(language, "time");
  return (
    <InviteHoursBox title={inviteTitleSaid(invite, name, language)} close={words(language, "home-calendar").close} closeTo={closeTo}>
      <HoursGrid {...grid} said={await hoursGridSaid(grid.timeZone)} startMembers invite={{ name, week, said: { words: { hoursLine: invite.hoursLine, hoursSend: invite.hoursSend }, time: { moreMinutes, moreHours, moreHoursMinutes }, language } }} save={inviteWithHoursAction.bind(null, target)} />
    </InviteHoursBox>
  );
}
