import { inviteWithHoursAction } from "@/app/contacts/actions";
import { INVITE_HOURS_WORDS } from "@/lib/home/invite-hours";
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
 */
export async function InviteHours({ user, name, week, target, closeTo }: { user: { id: string; timeZone: string | null }; name: string; week: number; target: { customerId: string } | { callId: string }; closeTo: string }) {
  const grid = await hoursGridOf(user, new Date());
  return (
    <InviteHoursBox title={INVITE_HOURS_WORDS.title(name)} close={INVITE_HOURS_WORDS.close} closeTo={closeTo}>
      <HoursGrid {...grid} startMembers invite={{ name, week }} save={inviteWithHoursAction.bind(null, target)} />
    </InviteHoursBox>
  );
}
