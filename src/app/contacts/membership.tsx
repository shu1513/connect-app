import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import type { Membership as MembershipRow } from "@/db/schema";
import { MemberDetails } from "@/app/host/membership";
import type { HostMember } from "@/lib/membership/host-page";
import { CONTACTS_WORDS, membershipStanding } from "@/lib/people/people-words";
import { personPage } from "@/lib/home/we-talked";
import { inviteAction, takeBackInviteAction } from "./actions";

/**
 * For a host, about one person she was the host for, on the page about that person (plans/164-we-talked.md, rule 17;
 * it stood in the person's box on the list before): an open invitation with the moment it runs out and "Take back";
 * that the person is a member, since when, with "Manage membership", which opens their row as on Hosting
 * (plans/138-manage-membership-on-the-people-list.md); or the button to invite them. Nothing is shown when she cannot
 * invite (her membership is off, or memberships are not open for her) and there is nothing between the two.
 */
export function Membership(props: { link: MembershipRow | null; canInvite: boolean; customerId: string; name: string; now: Date; member: HostMember | null; open: boolean; week: number | null }) {
  const button = "rounded border border-neutral-500 px-3 py-1.5 text-sm";
  // Which of these it is, is chosen in one place, which the phone app asks too.
  const standing = membershipStanding(props.link, props.canInvite, props.now);
  if (!standing) return null;
  if (standing.kind === "invited") {
    return (
      <div className="mt-3">
        <p>
          {CONTACTS_WORDS.invitedBefore} <LocalTime iso={standing.expiresAt.toISOString()} />
          {CONTACTS_WORDS.invitedAfter}
        </p>
        <form action={takeBackInviteAction} className="mt-2">
          <input type="hidden" name="membershipId" value={standing.membershipId} />
          <input type="hidden" name="person" value={props.customerId} />
          <button type="submit" className={button}>
            {CONTACTS_WORDS.takeBack}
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
          {standing.kind === "joining" ? (
            CONTACTS_WORDS.joining
          ) : standing.kind === "paused" ? (
            CONTACTS_WORDS.pausedMember
          ) : since ? (
            <>
              {CONTACTS_WORDS.memberSince} <LocalTime iso={since.toISOString()} dateOnly />
            </>
          ) : (
            CONTACTS_WORDS.member
          )}
        </p>
        {props.member && (
          <details className="mt-2" open={props.open} data-manage-membership>
            <summary className="cursor-pointer underline underline-offset-2">{CONTACTS_WORDS.manage}</summary>
            <div className="mt-2 rounded border border-neutral-400 p-3">
              <MemberDetails member={props.member} person={{ id: props.customerId, name: props.name }} />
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
          {CONTACTS_WORDS.invite(props.name)}
        </Link>
      </p>
    );
  }
  return (
    <form action={inviteAction} className="mt-3">
      <input type="hidden" name="customerId" value={props.customerId} />
      <button type="submit" className={button}>
        {CONTACTS_WORDS.invite(props.name)}
      </button>
    </form>
  );
}
