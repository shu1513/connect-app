import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import type { Membership as MembershipRow } from "@/db/schema";
import { MemberDetails } from "@/app/host/membership";
import type { Part } from "@/lib/booking/book-words";
import type { PEOPLE_WORDS } from "@/lib/home/people-words";
import type { HostMember } from "@/lib/membership/host-page";
import type { HostSaid } from "@/lib/membership/host-words";
import { membershipStanding } from "@/lib/people/people-words";
import { personPage } from "@/lib/home/we-talked";
import { InviteAsk, type InviteAskSaid } from "@/components/invite-ask";
import { INVITE_MESSAGE_MAX } from "@/lib/membership/invite-message";
import { inviteAction, takeBackInviteAction } from "./actions";

/** A sentence given in parts, as the browser draws it: a moment is written in the viewer's own time zone; `dateOnly`: as its day alone. */
function Parts({ parts, dateOnly = false }: { parts: Part[]; dateOnly?: boolean }) {
  return <>{parts.map((part, at) => (typeof part === "string" ? part : "time" in part ? <LocalTime key={at} iso={part.time} dateOnly={dateOnly} /> : <strong key={at}>{part.bold}</strong>))}</>;
}

/**
 * For a host, about one person she was the host for, on the page about that person (plans/164-we-talked.md, rule 17;
 * it stood in the person's box on the list before): an open invitation with the moment it runs out and "Take back";
 * that the person is a member, since when, with "Manage membership", which opens their row as on Hosting
 * (plans/138-manage-membership-on-the-people-list.md); or the button to invite them. Nothing is shown when she cannot
 * invite (her membership is off, or memberships are not open for her) and there is nothing between the two.
 *
 * In the reader's language (plans/171, part 4, piece 4d). `said`: a host's membership sentences (`hostSaidIn`);
 * `people`: the three words for where a person stands, which her list of people says too (the area "people").
 */
export function Membership(props: { /** The question before an invitation starts open: she has just made her first membership here (plans/199). */ askOpen?: boolean; link: MembershipRow | null; canInvite: boolean; customerId: string; name: string; now: Date; member: HostMember | null; open: boolean; week: number | null; /** What the button asks before anything is sent (plans/195-invite-with-a-message.md); null where her offer could not be read: the button then invites at once, as before. */ ask: Omit<InviteAskSaid, "button"> | null; said: HostSaid; people: Pick<typeof PEOPLE_WORDS, "joining" | "member" | "pausedMember"> }) {
  const { said, people } = props;
  const button = "rounded border border-neutral-500 px-3 py-1.5 text-sm";
  // Which of these it is, is chosen in one place, which the phone app asks too.
  const standing = membershipStanding(props.link, props.canInvite, props.now);
  if (!standing) return null;
  if (standing.kind === "invited") {
    return (
      <div className="mt-3">
        <p>
          <Parts parts={said.invitedOpen(standing.expiresAt)} />
        </p>
        <form action={takeBackInviteAction} className="mt-2">
          <input type="hidden" name="membershipId" value={standing.membershipId} />
          <input type="hidden" name="person" value={props.customerId} />
          <button type="submit" className={button}>
            {said.takeBackInvitation}
          </button>
        </form>
      </div>
    );
  }
  if (standing.kind !== "invite") {
    const since = standing.kind === "member" ? (props.member?.membership.since ?? null) : null;
    return (
      <div className="mt-3">
        {/* "Member since Dec 16, 2026", in the open (the founder asked, 22 December 2026: "host can see the customer "Member since" yes?"). */}
        <p data-member-standing={standing.kind}>
          {standing.kind === "joining" ? people.joining : standing.kind === "paused" ? people.pausedMember : since ? <Parts dateOnly parts={said.memberSinceDay(since)} /> : people.member}
        </p>
        {props.member && (
          <details className="mt-2" open={props.open} data-manage-membership>
            <summary className="cursor-pointer underline underline-offset-2">{said.manage}</summary>
            <div className="mt-2 rounded border border-neutral-400 p-3">
              <MemberDetails member={props.member} person={{ id: props.customerId, name: props.name }} said={said} />
            </div>
          </details>
        )}
      </div>
    );
  }
  // Her hours have no room for one more member: the same button opens the calendar of her hours first (plans/163).
  if (props.week !== null) {
    return (
      <p className="mt-3">
        <Link href={`${personPage(props.customerId)}?hours=1`} scroll={false} className={`inline-flex min-h-11 items-center ${button}`} data-invite-hours-open={props.customerId}>
          {said.invite(() => props.name)}
        </Link>
      </p>
    );
  }
  if (props.ask) {
    return (
      <div className="mt-3">
        <InviteAsk startOpen={props.askOpen === true} action={inviteAction} fields={{ customerId: props.customerId }} max={INVITE_MESSAGE_MAX} buttonClass={button} said={{ button: said.invite(() => props.name), ...props.ask }} />
      </div>
    );
  }
  return (
    <form action={inviteAction} className="mt-3">
      <input type="hidden" name="customerId" value={props.customerId} />
      <button type="submit" className={button}>
        {said.invite(() => props.name)}
      </button>
    </form>
  );
}
