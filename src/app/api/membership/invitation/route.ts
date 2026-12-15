import { invitationToShow } from "@/lib/membership/after-call";
import { MEMBER_WORDS } from "@/lib/membership/member-words";
import { getUser } from "@/lib/session";

/** What the website's box is sent: the invitation's own id (so it is shown once), and its words. */
export type InvitationPop = { inviteId: string; title: string; words: Array<string | { time: string } | { bold: string }>; see: { label: string; href: string }; notNow: string };

/**
 * GET /api/membership/invitation: the newest open invitation to a membership of the person who is
 * signed in, for the box that shows it once in the middle of the screen
 * (plans/124-invite-after-a-call.md). Every page of a signed-in person asks, and asks again every
 * few seconds while it is in view: a host who invites right after a call is seen while the call is
 * still fresh. It only reads.
 *
 * `x-connect-for`: whom the page is showing. A tab left open while someone else signed in in
 * another tab is answered "nothing": it shows nobody else's invitation.
 */
export async function GET(request: Request) {
  const headers = { "cache-control": "private, no-store" };
  const user = await getUser();
  const meant = request.headers.get("x-connect-for");
  if (!user || (meant !== null && meant !== user.id)) return Response.json({ invitation: null }, { headers });
  const open = await invitationToShow(user.id, new Date());
  const invitation: InvitationPop | null = open
    ? {
        inviteId: open.inviteId,
        title: MEMBER_WORDS.inviteTitle(open.hostName),
        words: MEMBER_WORDS.popWhat(open.hostName, open.monthlyCents, open.minutes, open.until),
        see: { label: MEMBER_WORDS.seeInvitation, href: `/h/${open.handle}/membership?invite=${open.inviteId}` },
        notNow: MEMBER_WORDS.popNotNow,
      }
    : null;
  return Response.json({ invitation }, { headers });
}
