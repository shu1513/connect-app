import { viewerLanguage } from "@/lib/language";
import { invitationToShow } from "@/lib/membership/after-call";
import { memberSaidIn } from "@/lib/membership/member-said";
import { getUser } from "@/lib/session";

/**
 * What the website's box is sent: the invitation's own id (so it is shown once), and its words. `message`: the few
 * words the host sent with it, and the name they are signed with (plans/195-invite-with-a-message.md); null when she
 * wrote nothing. `accept` leads to the page with the terms and "Join"; `decline` is the word of the button that ends
 * the invitation.
 */
export type InvitationPop = { inviteId: string; title: string; message: { words: string; from: string } | null; words: Array<string | { time: string } | { bold: string }>; accept: { label: string; href: string }; decline: string };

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
          message: open.message ? { words: open.message, from: open.hostName } : null,
          words: said.popWhat(open.monthlyCents, open.minutes, open.until, open.percentOff),
          accept: { label: said.acceptInvitation, href: `/@${open.handle}/membership?invite=${open.inviteId}` },
          decline: said.declineInvitation,
        }
      : null;
  return Response.json({ invitation }, { headers });
}
