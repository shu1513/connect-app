import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { HostPhoto } from "@/components/host-photo";
import { SitePage } from "@/components/site-page";
import { rowSaid } from "@/lib/home/people-words";
import { personPage } from "@/lib/home/we-talked";
import { viewerLanguage } from "@/lib/language";
import { invitingFor } from "@/lib/membership/access";
import { readNotice } from "@/lib/notice";
import { contactsOf } from "@/lib/people/contacts";
import { membershipStanding, standingWord } from "@/lib/people/people-words";
import { openPhotosOf, photosForHost } from "@/lib/profiles/photo";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";

export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "app").contacts };
}

export const dynamic = "force-dynamic";

/**
 * The people this person has had calls with, one short row each, the newest call first: the photo, the name, and
 * "Talked 7 times · Member" (plans/164-we-talked.md, rule 18). The row of someone who was her customer opens the page
 * about that person (src/app/contacts/[id]/page.tsx), where her notes, "Message", the bell and the membership steps
 * now are. Someone who was her host keeps the link to their host page.
 *
 * In the reader's language (plans/171, part 3, piece 3t): the area "people". A person's name is never translated.
 */
export default async function ContactsPage(props: PageProps<"/contacts">) {
  const params = await props.searchParams;
  // An address from before each person had a page names one: someone who must sign in first comes back to it.
  const oldKey = (["note", "at", "hours"] as const).find((key) => typeof params[key] === "string");
  const user = await requireUser(oldKey ? `/contacts?${oldKey}=${encodeURIComponent(String(params[oldKey]))}` : "/contacts");
  const language = await viewerLanguage();
  const said = words(language, "people");
  // What a step about an invitation answered, said here once the person has left her list. It arrives said in her language (./actions.ts).
  const notice = readNotice("/contacts", params);
  const now = new Date();
  const contacts = await contactsOf(user.id, now);
  const customerIds = contacts.filter((contact) => contact.wasMyCustomer).map((contact) => contact.userId);
  // An address from before each person had a page (a person's box with her notes open, with "Manage membership"
  // open, or with the box "Invite Sam"): on to that person's page. It only names the person; anyone who was not
  // her customer is ignored.
  for (const key of ["note", "at", "hours"] as const) {
    const named = params[key];
    if (typeof named === "string" && customerIds.includes(named)) redirect(key === "hours" ? `${personPage(named)}?hours=1` : personPage(named));
  }
  const [inviting, customerPhotos, hostPhotos] = await Promise.all([
    // Where each stands with her membership, in a word, for the row. Only her own customers, and only for a host.
    customerIds.length > 0 ? invitingFor(user.id) : null,
    // Whose photo she is handed (plans/139, rule 1). A customer's: by the rule of the photo's own address, asked
    // afresh here. Someone who was her host: the photo of their page while it is open to everyone.
    photosForHost(user.id, customerIds),
    openPhotosOf(contacts.filter((contact) => contact.hostHandle !== null).map((contact) => contact.userId)),
  ]);

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-semibold">{words(language, "app").contacts}</h1>

      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      {contacts.length === 0 ? (
        <p className="mt-6 text-sm opacity-70">{said.none}</p>
      ) : (
        <ul className="mt-6 rounded border border-neutral-400 text-sm">
          {contacts.map((contact) => {
            const standing = contact.wasMyCustomer && inviting ? standingWord(membershipStanding(inviting.byCustomer.get(contact.userId) ?? null, false, now), said) : null;
            const who = (
              <>
                <HostPhoto photoId={hostPhotos.get(contact.userId) ?? customerPhotos.get(contact.userId) ?? null} name={contact.name} small />
                <span className="min-w-0">
                  <span className="block font-semibold break-words" data-person-name>
                    {contact.name}
                  </span>
                  <span className="block opacity-70" data-person-talked={contact.calls}>
                    {rowSaid(said, contact.calls, standing, language)}
                  </span>
                </span>
              </>
            );
            return (
              <li key={contact.userId} className="flex items-center gap-3 border-t border-neutral-300 px-4 py-2 first:border-t-0" data-person={contact.userId}>
                {contact.wasMyCustomer ? (
                  <Link href={personPage(contact.userId)} className="flex min-h-11 min-w-0 flex-1 items-center gap-3" data-person-page={contact.userId}>
                    {who}
                  </Link>
                ) : (
                  <div className="flex min-h-11 min-w-0 flex-1 items-center gap-3">{who}</div>
                )}
                {contact.hostHandle && (
                  <Link href={`/h/${contact.hostHandle}`} className="inline-flex min-h-11 shrink-0 items-center underline underline-offset-2">
                    {said.theirPage}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </SitePage>
  );
}
