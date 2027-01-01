import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CustomerAccounts } from "@/components/customer-accounts";
import { CustomerVideos } from "@/components/customer-videos";
import { FirstMembershipBox, FirstMembershipHours, firstMembershipShown } from "@/components/first-membership-box";
import { HostPhoto } from "@/components/host-photo";
import { InviteHours } from "@/components/invite-hours";
import { MessageAndBell } from "@/components/check-in-bell";
import { CallNotes, NotePage } from "@/components/note-page";
import { SitePage } from "@/components/site-page";
import { WeTalkedLines } from "@/components/we-talked";
import { WriteTo } from "@/components/write-to";
import { paidSaid } from "@/lib/home/people-words";
import { notesWithSaid } from "@/lib/home/person-words";
import { personPage, photosTogether } from "@/lib/home/we-talked";
import { viewerLanguage } from "@/lib/language";
import { invitingFor } from "@/lib/membership/access";
import { firstMembershipForPeople, inviteAskFacts, weekNeededToInvite } from "@/lib/membership/after-call";
import { hostMembersByPerson, type HostMember } from "@/lib/membership/host-page";
import { hostSaidIn } from "@/lib/membership/host-said";
import { readNotice, withNotice } from "@/lib/notice";
import { checkInsAbout } from "@/lib/people/check-ins";
import { notesWith } from "@/lib/people/call-notes";
import { contactsOf, NOTE_MAX } from "@/lib/people/contacts";
import { paidTo } from "@/lib/people/paid";
import { membershipStanding } from "@/lib/people/people-words";
import { accountsForHost, openPhotosOf, photosForHost, photosOf } from "@/lib/profiles/photo";
import { conversationsOn } from "@/lib/safety/switches";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";
import { createMembershipForPersonAction, openMemberHoursForPersonAction } from "../actions";
import { Membership } from "../membership";

export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "app").contacts };
}

export const dynamic = "force-dynamic";

/**
 * The page about one person, for the host they were a customer of (plans/164-we-talked.md, rules 16 and 17). From
 * the top: their photo with her own small on its corner, their name and connected accounts; "Message" and the
 * bell; where they stand with her membership; "We talked 7 times" and what they have paid her in all (rule 23); and "My notes with Sam", open: her lasting note
 * about them, then one entry for each of their calls, the newest first, with her note for that call (rules 10 and 11).
 *
 * Only she can open it: the person must be on her own "People I have talked to" as someone she was the host
 * for, by the very reading that list is made from (a closed account and a block either way are left out there).
 * Any other address answers "not found", whoever asks. It is not a profile: the person fills nothing in, and
 * never sees it.
 *
 * In the reader's language (plans/171, part 3, piece 3t): the areas "people", "we-talked" and "person", and her
 * notes' own words (the area "notes"), which the parts that run in the browser were handed by the frame around all
 * pages. A person's name is never translated. The bell says her reminders' words (the area "reminders") and the box
 * "Invite Sam" its own (the area "invite"), each in her language, and "Message" the words of the box "Follow up"
 * (part 4, piece 4e). So are her membership with this person and what its steps answer (part 4, piece 4d: the
 * areas "host-membership" and "host-membership-terms").
 */
export default async function PersonPage(props: PageProps<"/contacts/[id]">) {
  const { id } = await props.params;
  const user = await requireUser(personPage(id));
  const params = await props.searchParams;
  const now = new Date();
  const contact = (await contactsOf(user.id, now)).find((one) => one.userId === id && one.wasMyCustomer);
  if (!contact) {
    // A step of hers was answered with a sentence for this page, and the person has left her list since (a block,
    // or their account closed, while the box "Invite Sam" was open): the sentence is said on the list instead.
    const said = readNotice(personPage(id), params);
    if (said) redirect(withNotice("/contacts", said));
    notFound();
  }
  const here = personPage(contact.userId);
  const language = await viewerLanguage();
  const said = words(language, "people");
  const notesTitle = notesWithSaid(words(language, "person"), contact.name, language);
  // What a step about her membership answered, which arrives said in her language (the actions say it).
  const notice = readNotice(here, params);
  // Where this person stands with her membership, and whether she can invite them. Only her own.
  const inviting = await invitingFor(user.id);
  const link = inviting.byCustomer.get(contact.userId) ?? null;
  // Whether one more member fits her hours now (null), or what her week must hold before one does: then "Invite"
  // opens the calendar of her hours first (plans/163-add-time-then-invite.md).
  const week = inviting.canInvite && !user.paused ? await weekNeededToInvite(user.id, now) : null;
  // What "Invite Sam to my membership" asks first (plans/195-invite-with-a-message.md).
  const askFacts = inviting.canInvite ? await inviteAskFacts(user.id) : null;
  // A host who has no membership at all: the way to her first one, as on the page after a call (plans/199; the
  // founder, 31 December 2026: "Add it"). Asked only where she has nothing to invite to and this person stands nowhere.
  const firstFor = !inviting.canInvite && !link && !user.paused ? await firstMembershipForPeople(user.id, [contact.userId], now) : null;
  const firstMembership = firstFor?.people.has(contact.userId) ? firstFor.form : null;
  const memberShown = firstMembership ? firstMembershipShown(firstMembership, params) : null;
  // The box "Invite Sam": only when the address asks for it, and only for someone she can invite now.
  const hoursOpen = week !== null && params.hours !== undefined && membershipStanding(link, inviting.canInvite, now)?.kind === "invite";
  const [memberRows, customerPhotos, accounts, ownPhotos, hostPhotos, checkIns, canWrite, notes, paid] = await Promise.all([
    // Their row as "My members" on Hosting has it, for "Manage membership" (plans/138). Read only beyond an invitation.
    link && link.status !== "invited" ? hostMembersByPerson(user.id, now) : new Map<string, HostMember>(),
    // Their photo and connected accounts: by the rule of the photo's own address, asked afresh here (plans/139, rule 1).
    photosForHost(user.id, [contact.userId]),
    accountsForHost(user.id, [contact.userId]),
    photosOf([user.id]),
    // Someone who was also her host: the photo of their page while it is open to everyone.
    contact.hostHandle ? openPhotosOf([contact.userId]) : new Map<string, string>(),
    // Her reminder to check in (plans/158-check-in.md): the dot on the bell.
    checkInsAbout(user.id, [contact.userId]),
    // A host can write to someone who was her customer (plans/49), while messages are switched on.
    conversationsOn(),
    // Her notes about this one person: read here, when their page opens, and not for the whole list.
    notesWith(user.id, contact.userId, now),
    // What they have paid her in all: calls, membership and tips (rule 23). In each money by itself (plans/182, part 12).
    paidTo(user.id, contact.userId),
  ]);
  const photoId = hostPhotos.get(contact.userId) ?? customerPhotos.get(contact.userId) ?? null;
  const ownPhotoId = ownPhotos.get(user.id) ?? null;
  const together = photosTogether(contact.calls, ownPhotoId, photoId);
  // The calls are the newest first: the last of them is the first they had.
  const firstAt = contact.pastCalls[contact.pastCalls.length - 1]?.startsAt ?? contact.lastCallAt;

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10">
      <p className="text-sm">
        <Link href="/contacts" className="inline-flex min-h-11 items-center underline underline-offset-2">
          {said.backToList}
        </Link>
      </p>
      <div className="mt-2 text-sm" data-person={contact.userId}>
        {/* Their photo, with her own small on its corner: the two together (plans/164, rule 3). The name and the connected accounts, as a host's own page shows hers. */}
        <div className="flex items-center gap-5">
          <span className="relative inline-flex shrink-0">
            <HostPhoto photoId={photoId} name={contact.name} big />
            {together && ownPhotoId && (
              <span className="absolute -end-2 -bottom-1 inline-flex rounded-full ring-2 ring-white" data-own-photo>
                <HostPhoto photoId={ownPhotoId} name="" small />
              </span>
            )}
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold break-words" data-person-name>
              {contact.name}
            </h1>
            <CustomerAccounts accounts={accounts.get(contact.userId)} className="mt-0.5" />
          </div>
        </div>
        {contact.hostHandle && (
          <p className="mt-2">
            <Link href={`/@${contact.hostHandle}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
              {said.theirPage}
            </Link>
          </p>
        )}
        {/* "Message" and the bell of "Remind me to check in" (plans/158). */}
        {/* The bell says her reminders' words in her language, and so does "Message" (the button asks for the language itself). */}
        <MessageAndBell key={user.id} hostId={user.id} customerId={contact.userId} name={contact.name} checkIn={checkIns.get(contact.userId) ?? null}>
          {canWrite && <WriteTo customerId={contact.userId} name={contact.name} back={here} short />}
        </MessageAndBell>
        {/* (Why a first membership was not saved is said in its own box, below.) */}
        {notice && !memberShown?.step && (
          <p role="status" className="mt-3 rounded border border-neutral-400 p-3">
            {notice}
          </p>
        )}
        {firstMembership && memberShown && (
          <div className="mt-3" data-first-membership>
            <FirstMembershipBox
              language={language}
              first={firstMembership}
              shown={memberShown}
              page={here}
              action={createMembershipForPersonAction}
              hoursAction={openMemberHoursForPersonAction}
              hidden={{ customerId: contact.userId, owner: user.id }}
              button={hostSaidIn(language).offerAfterCall(() => contact.name)}
              buttonClass="inline-flex min-h-11 items-center rounded border border-neutral-500 px-3 py-1.5 text-sm"
              problem={notice}
            />
          </div>
        )}
        {firstMembership && memberShown && <FirstMembershipHours user={user} now={now} first={firstMembership} shown={memberShown} page={here} />}
        <Membership askOpen={params.invite === "1"} link={link} canInvite={inviting.canInvite} customerId={contact.userId} name={contact.name} now={now} member={memberRows.get(contact.userId) ?? null} open={notice !== null} week={week} ask={askFacts ? hostSaidIn(language, askFacts.currency).inviteAsk(() => contact.name, askFacts.monthlyCents, askFacts.minutes) : null} said={hostSaidIn(language)} people={said} />
        <div className="mt-4">
          <WeTalkedLines talked={{ times: contact.calls, firstAt: firstAt.toISOString(), lastAt: contact.lastCallAt.toISOString() }} name={together ? null : contact.name} said={words(language, "we-talked")} language={language} />
          {/* "Sam supported me with $420.00 in total" (rule 23): only here, never beside a call. Nothing while nothing was paid. */}
          {/* (The mark for the checks: the cents alone for US dollars alone, as it always was; otherwise each sum with its money, "30000 usd + 12000 aud".) */}
          {paid.length > 0 && (
            <p className="opacity-70" data-paid={paid.length === 1 && paid[0].currency === "usd" ? paid[0].cents : paid.map((one) => `${one.cents} ${one.currency}`).join(" + ")}>
              {paidSaid(said, contact.name, paid, language)}
            </p>
          )}
        </div>
        {notes && (
          // Her notes, open: the lasting note on top (rule 10), then their calls, the newest first, each with the day,
          // what they wrote when they asked for it, and her note for it (rules 11 and 13). No length of a call (the
          // founder, 22 December 2026).
          <section className="mt-6" aria-label={notesTitle} data-person-notes>
            <h2 className="text-base font-semibold">{notesTitle}</h2>
            <NotePage key={user.id} hostId={user.id} customerId={contact.userId} name={contact.name} text={notes.lasting} max={NOTE_MAX} />
            <CallNotes key={`${user.id} calls`} hostId={user.id} customerId={contact.userId} name={contact.name} max={NOTE_MAX} calls={notes.calls} />
          </section>
        )}
        {/* "Sam's newest videos", when he said yes to it (plans/166): asked for after the page is on the screen. Under
            her notes: "notes first, the post stuff later" (the founder, 23 December 2026). */}
        <div className="mt-3">
          <CustomerVideos person={contact.userId} name={contact.name} />
        </div>
      </div>
      {hoursOpen && week !== null && <InviteHours user={user} name={contact.name} week={week} target={{ customerId: contact.userId }} closeTo={here} />}
    </SitePage>
  );
}
