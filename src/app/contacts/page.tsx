import type { Metadata } from "next";
import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import { DatedNotes } from "@/components/dated-notes";
import { NoteForm } from "@/components/note-form";
import type { Membership as MembershipRow } from "@/db/schema";
import { invitingFor } from "@/lib/membership/access";
import { readNotice } from "@/lib/notice";
import { contactsOf, NOTE_MAX } from "@/lib/people/contacts";
import { comingDatedNotes } from "@/lib/people/dated-notes";
import { DATED_NOTE } from "@/lib/people/note-rules";
import { CONTACTS_WORDS, membershipStanding } from "@/lib/people/people-words";
import { requireUser } from "@/lib/session";
import { conversationsOn } from "@/lib/safety/switches";
import { SitePage } from "@/components/site-page";
import { WriteTo } from "@/components/write-to";
import { inviteAction, takeBackInviteAction } from "./actions";

export const metadata: Metadata = { title: CONTACTS_WORDS.title };

export const dynamic = "force-dynamic";

/** The people this person has had calls with. A host can keep a private note about each customer. */
export default async function ContactsPage(props: PageProps<"/contacts">) {
  const user = await requireUser("/contacts");
  const notice = readNotice("/contacts", await props.searchParams);
  const now = new Date();
  const contacts = await contactsOf(user.id, now);
  // For a host: who she can invite to her membership, and where each invitation or membership stands. Only her own.
  const inviting = contacts.some((contact) => contact.wasMyCustomer) ? await invitingFor(user.id) : { canInvite: false, byCustomer: new Map<string, MembershipRow>() };
  // A host's notes with a date about each customer (plans/69, decision 3): the ones that are not yet past.
  const datedNotes = await comingDatedNotes(
    user.id,
    contacts.filter((contact) => contact.wasMyCustomer).map((contact) => contact.userId),
    now,
  );
  // A host can write to someone who was her customer (plans/49), while messages are switched on.
  const canWrite = contacts.some((contact) => contact.wasMyCustomer) && (await conversationsOn());

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-semibold">{CONTACTS_WORDS.title}</h1>
      <p className="mt-2 text-sm opacity-70">{CONTACTS_WORDS.intro}</p>

      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      {contacts.length === 0 ? (
        <p className="mt-6 text-sm opacity-70">{CONTACTS_WORDS.none}</p>
      ) : (
        <ul className="mt-6 space-y-4">
          {contacts.map((contact) => (
            <li key={contact.userId} className="rounded border border-neutral-400 p-4 text-sm">
              <p className="text-base font-medium">{contact.name}</p>
              <p className="mt-1 opacity-70">
                {CONTACTS_WORDS.calls(contact.calls)} <LocalTime iso={contact.lastCallAt.toISOString()} />
              </p>
              {contact.hostHandle && (
                <p className="mt-2">
                  <Link href={`/h/${contact.hostHandle}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
                    {CONTACTS_WORDS.theirPage}
                  </Link>
                </p>
              )}
              {canWrite && contact.wasMyCustomer && (
                <div className="mt-3">
                  <WriteTo customerId={contact.userId} name={contact.name} back="/contacts" />
                </div>
              )}
              {contact.wasMyCustomer && <Membership link={inviting.byCustomer.get(contact.userId) ?? null} canInvite={inviting.canInvite} customerId={contact.userId} name={contact.name} now={now} />}
              {contact.wasMyCustomer && <NoteForm customerId={contact.userId} name={contact.name} text={contact.note} max={NOTE_MAX} />}
              {contact.wasMyCustomer && <DatedNotes customerId={contact.userId} name={contact.name} notes={datedNotes.get(contact.userId) ?? []} back="/contacts" max={DATED_NOTE.max} />}
            </li>
          ))}
        </ul>
      )}
    </SitePage>
  );
}

/**
 * For a host, about one person she was the host for: an open invitation with the moment it runs
 * out and "Take back"; that the person is a member already; or the button to invite them. Nothing
 * is shown when she cannot invite (her membership is off, or memberships are not open for her)
 * and there is nothing between the two.
 */
function Membership(props: { link: MembershipRow | null; canInvite: boolean; customerId: string; name: string; now: Date }) {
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
  if (standing.kind === "joining") return <p className="mt-3">{CONTACTS_WORDS.joining}</p>;
  if (standing.kind === "member") return <p className="mt-3">{CONTACTS_WORDS.member}</p>;
  if (standing.kind === "paused") return <p className="mt-3">{CONTACTS_WORDS.pausedMember}</p>;
  return (
    <form action={inviteAction} className="mt-3">
      <input type="hidden" name="customerId" value={props.customerId} />
      <button type="submit" className={button}>
        {CONTACTS_WORDS.invite(props.name)}
      </button>
    </form>
  );
}
