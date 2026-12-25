import Link from "next/link";
import { AboutCustomer } from "@/components/about-customer";
import { AddNote, LatestNote } from "@/components/latest-note";
import { WeTalkedLines } from "@/components/we-talked";
import { HOST_REQUESTS_WORDS, type HostRequestsWords } from "@/lib/home/host-requests-words";
import { type CustomerDetails } from "@/lib/home/rules";
import { ENGLISH } from "@/lib/home/languages";
import { pageWords, personPage, photosTogether, WE_TALKED_WORDS } from "@/lib/home/we-talked";

/**
 * What a host sees about the customer of a call she hosts, on the home page (plans/38): what they
 * want to talk about, "ID confirmed", "My member", how often the two have talked, and her own
 * note, folded. Each only when there is something to show.
 *
 * How often they have talked reads "We talked 7 times · Since March" and "Last time Dec 2"
 * (plans/164-we-talked.md; the founder, 22 December 2026). `photoId` is the customer's photo as the row beside
 * these lines shows it: when it stands there together with her own (`CallPhoto`), the sentence says "We";
 * without the two photos it names him, "Sam and I talked 7 times". Before a first call: "First call with me".
 *
 * `page`: with the link "Sam's page" to the page about this customer (plans/164, rule 19), where she looks at
 * one call: the box a press on her calendar opens, and the card of the next call. Not in the rows of a list.
 *
 * `noteOpen`: in the box of one call, which opens only on her press, her latest note stands open, at most four
 * lines (rules 6 and 8); with none yet, "Add a note…" leads to the page about the customer. Where details show
 * without a press, the note stays folded: she may be sharing her screen (rule 7).
 *
 * It draws what it is given and decides nothing: the server makes these details for the host of
 * the call only (src/lib/home/customer-details.ts), and a call without them draws nothing here.
 *
 * `said`: "ID confirmed", "My member" and "First call with me" as the page says them to its reader (the area
 * "host-requests", which wrote them first; plans/171, part 3, piece 3o).
 */
// plans/171, part 3: the pages that draw this (the home page and the box of one call on her calendar) hand `said` in with their own pieces (3r and 3s); until then it is English.
export function CustomerDetailsLines({ callId, name, about, photoId = null, short = false, page = false, noteOpen = false, said = HOST_REQUESTS_WORDS }: { callId: string; name: string; about: CustomerDetails; photoId?: string | null; short?: boolean; page?: boolean; noteOpen?: boolean; said?: Pick<HostRequestsWords, "idConfirmed" | "myMember" | "firstCall"> }) {
  const first = about.callsBefore <= 0;
  const together = photosTogether(about.callsBefore, about.ownPhotoId, photoId);
  return (
    <div data-customer-details={callId}>
      {about.words && (
        // In a list, two lines of it; on the card of the next call, all of it.
        <p className={`mt-1 break-words text-[#44403c] ${short ? "line-clamp-2" : "whitespace-pre-line"}`} data-customer-words>
          &ldquo;{about.words}&rdquo;
        </p>
      )}
      {(about.idConfirmed || about.member || first) && (
        <p className="mt-1 text-[#57534e]">
          {about.idConfirmed && (
            <span className="text-green-700" data-customer-id>
              {said.idConfirmed}
            </span>
          )}
          {about.idConfirmed && (about.member || first) && " · "}
          {about.member && <span data-customer-member>{said.myMember}</span>}
          {about.member && first && " · "}
          {first && <span data-customer-before={0}>{said.firstCall}</span>}
        </p>
      )}
      {!first && (
        <div className="mt-1" data-customer-before={about.callsBefore}>
          {/* plans/171, part 3: a host's screen, moved later. */}
          <WeTalkedLines talked={{ times: about.callsBefore, firstAt: about.firstCallAt, lastAt: about.lastCallAt }} name={together ? null : name} said={WE_TALKED_WORDS} language={ENGLISH} />
        </div>
      )}
      {/* The key: when this place comes to hold another call, a note that was open is closed again. */}
      {about.latestNote && (noteOpen ? <LatestNote key={callId} name={name} note={about.latestNote} /> : <AboutCustomer key={callId} name={name} text={about.latestNote.text} callAt={about.latestNote.callAt} folded />)}
      {noteOpen && !about.latestNote && about.personId && <AddNote personId={about.personId} />}
      {page && about.personId && (
        <p>
          <Link href={personPage(about.personId)} className="inline-flex min-h-11 items-center underline underline-offset-2" data-person-page={about.personId}>
            {pageWords(name)}
          </Link>
        </p>
      )}
    </div>
  );
}
