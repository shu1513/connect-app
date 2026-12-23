import type { Metadata } from "next";
import Link from "next/link";
import { CustomerAccounts } from "@/components/customer-accounts";
import { HostPhoto } from "@/components/host-photo";
import { LocalTime } from "@/components/local-time";
import { NoteBehindPencil } from "@/components/note-page";
import type { Membership as MembershipRow } from "@/db/schema";
import { MemberDetails } from "@/app/host/membership";
import { lengthWords } from "@/lib/booking/rules";
import { InviteHours } from "@/components/invite-hours";
import { invitingFor } from "@/lib/membership/access";
import { weekNeededToInvite } from "@/lib/membership/after-call";
import { hostMembersByPerson, type HostMember } from "@/lib/membership/host-page";
import { readNotice } from "@/lib/notice";
import { checkInsAbout } from "@/lib/people/check-ins";
import { contactsOf, NOTE_MAX } from "@/lib/people/contacts";
import { CONTACTS_WORDS, membershipStanding, personPlace } from "@/lib/people/people-words";
import { accountsForHost, openPhotosOf, photosForHost } from "@/lib/profiles/photo";
import { requireUser } from "@/lib/session";
import { conversationsOn } from "@/lib/safety/switches";
import { SitePage } from "@/components/site-page";
import { WriteTo } from "@/components/write-to";
import { inviteAction, takeBackInviteAction } from "./actions";

export const metadata: Metadata = { title: CONTACTS_WORDS.title };

export const dynamic = "force-dynamic";

/**
 * The people this person has had calls with. Each box: the person's photo, name and connected accounts as on a
 * host's page, "Message", where they stand with her membership, her private note, and their past calls
 * (plans/139-a-persons-box-and-notes.md).
 */
export default async function ContactsPage(props: PageProps<"/contacts">) {
  const user = await requireUser("/contacts");
  const params = await props.searchParams;
  const topNotice = readNotice("/contacts", params);
  const now = new Date();
  const contacts = await contactsOf(user.id, now);
  // For a host: who she can invite to her membership, and where each invitation or membership stands. Only her own.
  const inviting = contacts.some((contact) => contact.wasMyCustomer) ? await invitingFor(user.id) : { canInvite: false, byCustomer: new Map<string, MembershipRow>() };
  // Whether one more member fits her hours now (null), or what her week must hold before one does: then "Invite"
  // opens the calendar of her hours first (plans/163-add-time-then-invite.md).
  const week = inviting.canInvite && !user.paused ? await weekNeededToInvite(user.id, now) : null;
  // Whose box "Invite Sam" the address asks for. It only names the person: drawn only for someone she can invite now.
  const hoursFor = week === null || typeof params.hours !== "string" ? null : (contacts.find((contact) => contact.userId === params.hours && contact.wasMyCustomer && membershipStanding(inviting.byCustomer.get(contact.userId) ?? null, inviting.canInvite, now)?.kind === "invite") ?? null);
  // Her members' rows, as "Your members" on Hosting has them, for "Manage membership" (plans/138). Read only when she has someone beyond an invitation.
  const memberRows = [...inviting.byCustomer.values()].some((link) => link.status !== "invited") ? await hostMembersByPerson(user.id, now) : new Map<string, HostMember>();
  // After a press in "Manage membership": whose box the sentence belongs in, and whose part is open (plans/138, rule 4).
  // The address only names the person; anyone who was not her customer is ignored. The sentence is shown there only if
  // it was signed for that very box: one made for the top, or for another person, is not shown in it.
  const at = typeof params.at === "string" && contacts.some((contact) => contact.userId === params.at && contact.wasMyCustomer) ? params.at : null;
  const boxNotice = at === null ? null : readNotice(`/contacts${personPlace(at)}`, params);
  const here = boxNotice === null ? null : at;
  const notice = boxNotice ?? topNotice;
  // Whose photo and connected accounts she is handed (plans/139, rule 1). A customer's: by the rule of the photo's own
  // address, asked afresh here. Someone who was her host: the photo of their page while it is open to everyone.
  const customerIds = contacts.filter((contact) => contact.wasMyCustomer).map((contact) => contact.userId);
  const [customerPhotos, accounts, hostPhotos, checkIns] = await Promise.all([
    photosForHost(user.id, customerIds),
    accountsForHost(user.id, customerIds),
    openPhotosOf(contacts.filter((contact) => contact.hostHandle !== null).map((contact) => contact.userId)),
    // Her reminders to check in (plans/158-check-in.md): the line and the dot on the bell in each box.
    checkInsAbout(user.id, customerIds),
  ]);
  // From "Check in with Sam" on her home page: his box comes with her notes open (plans/158). The address only names
  // the person; anyone who was not her customer is ignored.
  const noteOpenFor = typeof params.note === "string" && customerIds.includes(params.note) ? params.note : null;
  // A host can write to someone who was her customer (plans/49), while messages are switched on.
  const canWrite = contacts.some((contact) => contact.wasMyCustomer) && (await conversationsOn());

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-semibold">{CONTACTS_WORDS.title}</h1>

      {notice && here === null && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      {contacts.length === 0 ? (
        <p className="mt-6 text-sm opacity-70">{CONTACTS_WORDS.none}</p>
      ) : (
        <ul className="mt-6 space-y-4">
          {contacts.map((contact) => (
            <li key={contact.userId} id={`person-${contact.userId}`} className="scroll-mt-4 rounded border border-neutral-400 p-4 text-sm">
              {/* The photo, the name and the connected accounts, as a host's own page shows hers (the founder, 16 December 2026). */}
              <div className="flex items-center gap-4">
                <HostPhoto photoId={hostPhotos.get(contact.userId) ?? customerPhotos.get(contact.userId) ?? null} name={contact.name} />
                <div className="min-w-0">
                  <p className="text-lg font-semibold break-words" data-person-name>
                    {contact.name}
                  </p>
                  <CustomerAccounts accounts={accounts.get(contact.userId)} className="mt-0.5" />
                </div>
              </div>
              {contact.hostHandle && (
                <p className="mt-2">
                  <Link href={`/h/${contact.hostHandle}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
                    {CONTACTS_WORDS.theirPage}
                  </Link>
                </p>
              )}
              {/* "Message", the pencil that opens her notes about this person inside the box (plans/139, part 2), and the bell of "Remind me to check in" (plans/158). */}
              {contact.wasMyCustomer && (
                <NoteBehindPencil key={user.id} hostId={user.id} customerId={contact.userId} name={contact.name} text={contact.note} max={NOTE_MAX} checkIn={checkIns.get(contact.userId) ?? null} startOpen={noteOpenFor === contact.userId}>
                  {canWrite && <WriteTo customerId={contact.userId} name={contact.name} back="/contacts" short />}
                </NoteBehindPencil>
              )}
              {notice && here === contact.userId && (
                <p role="status" className="mt-3 rounded border border-neutral-400 p-3">
                  {notice}
                </p>
              )}
              {contact.wasMyCustomer && (
                <Membership link={inviting.byCustomer.get(contact.userId) ?? null} canInvite={inviting.canInvite} customerId={contact.userId} name={contact.name} now={now} member={memberRows.get(contact.userId) ?? null} open={here === contact.userId} week={week} />
              )}
              {/* Their calls, folded shut: the day and the length of each, the newest first (plans/139, rule 4). */}
              <details className="mt-3" data-past-calls={contact.calls}>
                <summary className="cursor-pointer underline underline-offset-2">{CONTACTS_WORDS.pastCalls(contact.calls)}</summary>
                <ul>
                  {contact.pastCalls.map((call) => (
                    <li key={call.startsAt.toISOString()} className="mt-2">
                      <LocalTime iso={call.startsAt.toISOString()} dateOnly /> · {lengthWords(call.minutes)}
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          ))}
        </ul>
      )}
      {hoursFor && week !== null && <InviteHours user={user} name={hoursFor.name} week={week} target={{ customerId: hoursFor.userId }} closeTo="/contacts" />}
    </SitePage>
  );
}

/**
 * For a host, about one person she was the host for: an open invitation with the moment it runs
 * out and "Take back"; that the person is a member already, with "Manage membership", which opens their row as on
 * Hosting inside this box (plans/138-manage-membership-on-the-people-list.md); or the button to invite them. Nothing
 * is shown when she cannot invite (her membership is off, or memberships are not open for her)
 * and there is nothing between the two.
 */
function Membership(props: { link: MembershipRow | null; canInvite: boolean; customerId: string; name: string; now: Date; member: HostMember | null; open: boolean; week: number | null }) {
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
          <button type="submit" className={button}>
            {CONTACTS_WORDS.takeBack}
          </button>
        </form>
      </div>
    );
  }
  if (standing.kind !== "invite") {
    return (
      <div className="mt-3">
        <p>{standing.kind === "joining" ? CONTACTS_WORDS.joining : standing.kind === "member" ? CONTACTS_WORDS.member : CONTACTS_WORDS.pausedMember}</p>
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
        <Link href={`/contacts?hours=${props.customerId}`} scroll={false} className={`inline-flex min-h-11 items-center ${button}`} data-invite-hours-open={props.customerId}>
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
