import { viewerLanguage } from "@/lib/language";
import { invitationToShow } from "@/lib/membership/after-call";
import { memberSaidIn } from "@/lib/membership/member-said";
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
 *
 * The box draws what it is sent, so its words are said here, in the reader's language (plans/171, part 4,
 * piece 4b2).
 */
export async function GET(request: Request) {
  const headers = { "cache-control": "private, no-store" };
  const user = await getUser();
  const meant = request.headers.get("x-connect-for");
  if (!user || (meant !== null && meant !== user.id)) return Response.json({ invitation: null }, { headers });
  const open = await invitationToShow(user.id, new Date());
  const said = open ? memberSaidIn(await viewerLanguage(), open.currency) : null;
  const invitation: InvitationPop | null =
    open && said
      ? {
          inviteId: open.inviteId,
          title: said.inviteTitle(open.hostName),
          words: said.popWhat(open.hostName, open.monthlyCents, open.minutes, open.until),
          see: { label: said.seeInvitation, href: `/h/${open.handle}/membership?invite=${open.inviteId}` },
          notNow: said.popNotNow,
        }
      : null;
  return Response.json({ invitation }, { headers });
}
