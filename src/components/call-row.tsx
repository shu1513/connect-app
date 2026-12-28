import { RowLink } from "@/components/row-link";
import { warm } from "@/components/warm-ui";
import { CustomerDetailsLines } from "@/components/customer-details";
import { CustomerVideos } from "@/components/customer-videos";
import { CustomerAccounts } from "@/components/customer-accounts";
import { HostPhoto } from "@/components/host-photo";
import { LocalTime } from "@/components/local-time";
import { useDateLocale } from "@/components/page-language";
import { TwoPhotos } from "@/components/we-talked";
import type { HomeCalendarSaid } from "@/lib/home/home-calendar-words";
import { minutesSaid } from "@/lib/home/home-words";
import type { CustomerDetails } from "@/lib/home/rules";
import { say } from "@/lib/home/say";
import { photosTogether } from "@/lib/home/we-talked";

/**
 * One call as the home page lists it. Made on the server for the person looking, and holding only
 * what is drawn: never a payment's or a request's whole record (plans/43, decision 18).
 */
export type ListedCall = {
  id: string;
  startsAt: string;
  endsAt: string;
  minutes: number;
  /** A call now that is running and paid for afterwards (plans/85, plans/152): the words in place of its minutes, "No fixed length". Its `endsAt` is only where its present part ends. */
  noLength?: string;
  /** The other person, as this person knows them: a host by the name on their page. */
  name: string;
  /** The other person's photo: a host's, or a customer's when this person hosts the call and is handed one (plans/38). */
  photoId: string | null;
  /** The accounts the customer has connected, for a call this person hosts that is not over, when she is handed them (plans/132). */
  accounts?: Array<{ label: string; name: string; url: string }>;
  /** This person hosts the call. */
  hosting: boolean;
  /** False: the row does not say "I host this call" (said only in a list of both kinds: the founder, 21 December 2026). */
  sayHosting?: boolean;
  /** "Open now", or nothing while the room is not open yet. */
  open: boolean;
  /** The call is over: its booked end has passed, or it was ended with a report. */
  finished: boolean;
  /** What the list says about the call's money. */
  payment: string;
  /**
   * What the call earned its host, for a finished call this person hosted, once something of it
   * is charged (plans/43, decision 8). Worked out on the server and sent with hosted calls only.
   * `line`: the row's sentence about it, whole, in her language: "You earned $38.04" (plans/171, piece 3s).
   * `currency`: the money the cents are in, named only where it is not US dollars (plans/182, part 12): the line
   * over the calendar adds each money by itself.
   */
  earned?: { text: string; cents: number; soFar: boolean; line: string; currency?: string };
  /** For a finished call this person hosted: part of its money is not settled yet, charged or not (for the total over the calendar). */
  moneyOpen?: boolean;
  /**
   * For a call this person hosts: her share of what is held or booked for it and not charged yet, "scheduled" in the
   * line over the calendar (plans/95-calendar-week-line.md). Only there while it is more than nothing.
   * `currency`: as for `earned`.
   */
  scheduled?: { cents: number; currency?: string };
  /**
   * About the customer, for the host of the call only (plans/38). The server attaches it to the
   * calls this person hosts and to no others; `hosting` above is only how the row reads.
   */
  about?: CustomerDetails;
};

/**
 * The photo beside a call: the other person's. For a call she hosts with someone she has talked with before, her own
 * photo and his together, side by side (plans/164-we-talked.md, rule 3: the founder, 22 December 2026), when both
 * have one. `big`: on the card of the next call.
 */
export function CallPhoto({ call, big = false }: { call: Pick<ListedCall, "photoId" | "name" | "about">; big?: boolean }) {
  const own = call.about?.ownPhotoId;
  if (call.about && call.photoId && own && photosTogether(call.about.callsBefore, own, call.photoId)) return <TwoPhotos ownPhotoId={own} photoId={call.photoId} name={call.name} big={big} />;
  return <HostPhoto photoId={call.photoId} name={call.name} small={!big} />;
}

/**
 * What a call's row says: when, with whom, how long, its money, how it stands, what it earned, and what a host is
 * told about the customer. In the row of a list, and in the box the calendar opens for a call (plans/93-calendar-pop-up.md).
 *
 * `said`: the calendar's words as the page says them to its reader (plans/171, piece 2d). What the call earned its
 * host is the server's own sentence, in her language (piece 3s). What a host is told about her customer is said in
 * her language too (`CustomerDetailsLines`).
 */
export function CallWords({ call, timeOnly, page = false, said }: { said: HomeCalendarSaid; call: ListedCall; timeOnly: boolean; /** In the box of one call: with the link to the page about the customer, and her latest note open (plans/164, rules 6 and 19). */ page?: boolean }) {
  // The clock time follows the language of the page (plans/171, part 2, rule 7). Only the calendar draws this row, and the calendar runs in the browser.
  const locale = useDateLocale();
  return (
    <div className="min-w-0 flex-1 text-sm">
      <p className="text-base font-bold">
        {timeOnly ? (
          <time dateTime={call.startsAt}>{new Date(call.startsAt).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit", timeZoneName: "short" })}</time>
        ) : (
          <LocalTime iso={call.startsAt} />
        )}{" "}
        · {call.name}
      </p>
      <CustomerAccounts accounts={call.accounts} />
      <p className="text-[#57534e]">
        {call.noLength ?? minutesSaid(said.row, call.minutes, said.language)} · {call.payment}
        {call.hosting && call.sayHosting !== false && (
          <>
            {" "}
            · <span data-hosting>{said.row.hosting}</span>
          </>
        )}
        {call.open && !call.finished && (
          <>
            {" "}
            · <strong>{said.calendar.openNow}</strong>
          </>
        )}
        {call.finished && (
          <>
            {" "}
            · <span data-finished>{said.calendar.finished}</span>
          </>
        )}
      </p>
      {/* What a call earned is said to its host alone: the server's own sentence, whole (plans/171, piece 3s). */}
      {call.earned && (
        <p className="font-semibold text-[#44403c]" data-earned>
          {call.earned.line}
        </p>
      )}
      {/* What a host is told about her customer, in her language: the words of "Requests for calls" and of her notes (see `CustomerDetailsLines`). */}
      {call.about && <CustomerDetailsLines callId={call.id} name={call.name} about={call.about} photoId={call.photoId} short page={page} noteOpen={page} />}
      {/* "Sam's newest videos" (plans/166): only in the box of one call, which she opened herself, and only for the host of the call. */}
      {call.about && page && <CustomerVideos key={call.id} call={call.id} name={call.name} />}
    </div>
  );
}

/** Where a call leads: its own page (paying, cancelling, the room), or its results once it is over. */
export const callAddress = (call: ListedCall) => (call.finished ? `/calls/${call.id}/results` : `/calls/${call.id}`);

/**
 * A call's row, in a list by day. A call
 * that is over says so, says what it earned, and leads to its results instead of its room.
 */
export function CallRow({ call, timeOnly, said }: { said: HomeCalendarSaid; call: ListedCall; timeOnly: boolean }) {
  return (
    <li className={`${warm.row} flex ${call.about ? "items-start" : "items-center"} gap-3 border-t border-[#e7e5e4] py-3 first:border-t-0`} data-call={call.id}>
      <CallPhoto call={call} />
      <CallWords call={call} timeOnly={timeOnly} said={said} />
      {/* The whole row is pressed (the founder, 23 December 2026): no "Open" and no "Details" on every row. */}
      <RowLink href={callAddress(call)} label={say(call.finished ? said.calendar.detailsNamed : said.row.openNamed, { name: call.name }, said.language)} />
    </li>
  );
}
