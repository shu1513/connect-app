import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { LocalTime } from "@/components/local-time";
import { notesOf, type NoteRow } from "@/lib/admin/notes";
import { NOTE_MAX, NOTES_OPEN } from "@/lib/admin/notes-rules";
import { personFacts, personLists, type PersonLists } from "@/lib/admin/person";
import { isAccountNumber, PERSON_LIST_PAGE, PERSON_LISTS, personAddress, readList, readPage, type PersonList } from "@/lib/admin/search-rules";
import { CALL_STATE_WORDS, emailStateWords, LIST_TITLES, MEMBERSHIP_WORDS, PROFILE_WORDS, signInWords, STAGE_WORDS, standingWords, SUPPORT_KIND_WORDS, SUPPORT_STATE_WORDS } from "@/lib/admin/words";
import { MISSED_CALLS_WORDS } from "@/lib/missed-calls/words";
import { readNotice } from "@/lib/notice";
import { formatMoney } from "@/lib/payments/access";
import { hostCountryName } from "@/lib/profiles/countries";
import { isNetwork, NETWORKS } from "@/lib/profiles/social";
import { REPORT_REASONS } from "@/lib/safety/reports";
import { switches } from "@/lib/safety/switches";
import { requireAdmin } from "@/lib/session";
import { RULES } from "@/lib/terms";
import { AdminFrame } from "../../admin-frame";
import { liftPauseAction, pauseAction, warnAction } from "../../reports/actions";
import { addNoteAction, closeAccountAction, decideProfileAction, removePhotoAction, reopenAccountAction, sendLoginEmailAction, takeCallsAgainAsAdminAction } from "../actions";

export const metadata: Metadata = { title: "A person" };
export const dynamic = "force-dynamic";

const field = "mt-1 block w-full max-w-sm rounded border border-neutral-400 bg-transparent px-2 py-1";
const button = "rounded border border-neutral-500 px-3 py-1.5";
/** A button that folds a small form out under itself, on the page (never a box over the page). */
const fold = "inline-block cursor-pointer rounded border border-neutral-500 px-3 py-1.5";

/**
 * One person, for staff (plans/178-admin-for-a-support-team.md, part 1): who they are, where their account stands,
 * the steps staff can take on it, and their lists. The buttons are the steps that stood on "Reports and safety" and
 * "Hosts and accounts" before; pressed here, each answers here. The page is addressed by the account's number only.
 */
export default async function AdminPersonPage(props: PageProps<"/admin/people/[id]">) {
  const admin = await requireAdmin();
  const { id } = await props.params;
  if (!isAccountNumber(id)) notFound();
  const now = new Date();
  const person = await personFacts(id, now);
  if (!person) notFound();
  const here = `/admin/people/${person.id}`;
  const query = await props.searchParams;
  const notice = readNotice(here, query);
  const whole = readList(query.list);
  const page = readPage(query.page);
  const lists = await personLists(person, { whole, page, now });
  // Staff's notes about this person (part 4). Never on one's own page: the person never sees the notes about them.
  // And none about a person whose details were removed: their notes went with their name.
  const notes = whole || admin.id === person.id || person.detailsRemoved ? null : await notesOf(person.id);
  const host = person.host;
  /** A hold is not in effect while staff have the face check switched off (safety/hold.ts). */
  const holdsCount = !(await switches()).faceCheckOff;
  const open = person.closedAt === null;
  const ruleOptions = RULES.map((rule) => (
    <option key={rule.key} value={rule.key}>
      {rule.title}
    </option>
  ));
  const from = <input type="hidden" name="from" value={here} />;

  return (
    <AdminFrame>
      <p className="text-sm">
        <Link href="/admin/people" className="inline-flex min-h-11 items-center underline underline-offset-2">
          ← People
        </Link>
      </p>
      <div className="mt-2 flex flex-wrap items-baseline gap-x-3" data-person={person.id}>
        <h1 className="text-2xl font-semibold">{person.name}</h1>
        {person.signedUpAs ? (
          <p className="text-sm" data-person-signed-up-as>
            Signed up as {person.signedUpAs}
          </p>
        ) : null}
        <p className="text-sm opacity-80" data-person-standing>
          {standingWords({ handle: host?.handle ?? null, paused: person.pausedAt !== null, closed: !open })}
          {person.admin ? " · Admin" : ""}
        </p>
      </div>
      <p className="mt-1 text-sm">
        {person.email} · {person.emailConfirmed ? "confirmed" : "not confirmed"} · joined <LocalTime iso={person.joinedAt.toISOString()} dateOnly year />
      </p>
      <p className="mt-1 text-sm" data-person-sign-in>
        Signs in with {signInWords(person.signInWays)}
      </p>
      {open && !whole && (
        <div className="mt-2 flex flex-wrap gap-3 text-sm" data-person-login-help>
          {!person.emailConfirmed && (
            <form action={sendLoginEmailAction} data-login-email>
              {from}
              <input type="hidden" name="userId" value={person.id} />
              <input type="hidden" name="kind" value="confirm" />
              <button type="submit" className={button}>
                Send the confirmation email again
              </button>
            </form>
          )}
          <form action={sendLoginEmailAction} data-login-email>
            {from}
            <input type="hidden" name="userId" value={person.id} />
            <input type="hidden" name="kind" value="reset" />
            <button type="submit" className={button}>
              Send a password reset email
            </button>
          </form>
        </div>
      )}
      <p className="mt-1 text-sm opacity-70">Account {person.id}</p>
      {person.pausedAt && (
        <p className="mt-2 text-sm" data-person-paused>
          Paused <LocalTime iso={person.pausedAt.toISOString()} />: {person.pausedReason}
        </p>
      )}
      {person.closedAt && (
        <p className="mt-2 text-sm" data-person-closed>
          {person.deletedByOwner ? "Deleted by its owner" : "Closed"} <LocalTime iso={person.closedAt.toISOString()} />
          {person.closedReason && !person.deletedByOwner ? `: ${person.closedReason}` : ""}
        </p>
      )}

      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      {whole ? (
        <WholeList person={person} list={whole} page={page} lists={lists} />
      ) : (
        <>
          {notes && (
            <section className="mt-6 text-sm" data-person-notes>
              <h2 className="text-lg font-semibold">Notes ({notes.total})</h2>
              <form action={addNoteAction} className="mt-2" data-note-add>
                {from}
                <input type="hidden" name="userId" value={person.id} />
                <input type="hidden" name="noteId" value={randomUUID()} />
                <textarea name="text" required maxLength={NOTE_MAX} rows={2} aria-label="Add a note" className="block w-full max-w-xl rounded border border-neutral-400 bg-transparent px-2 py-1" />
                <button type="submit" className={`mt-2 ${button}`}>
                  Add a note
                </button>
              </form>
              <NoteLines notes={notes.rows.slice(0, NOTES_OPEN)} />
              {notes.rows.length > NOTES_OPEN && (
                <details className="mt-3" data-notes-older>
                  <summary className={fold}>Older notes ({notes.rows.length - NOTES_OPEN})</summary>
                  <NoteLines notes={notes.rows.slice(NOTES_OPEN)} />
                </details>
              )}
            </section>
          )}
          {!person.admin && (
            <div className="mt-5 flex flex-wrap items-start gap-3 text-sm" data-person-steps>
              {open && (
                <details>
                  <summary className={fold}>Warn</summary>
                  <form action={warnAction} className="mt-2 space-y-2">
                    {from}
                    <input type="hidden" name="userId" value={person.id} />
                    <input type="hidden" name="requestId" value={randomUUID()} />
                    <select name="rule" required aria-label="The rule" className={field}>
                      {ruleOptions}
                    </select>
                    <input name="note" placeholder="A sentence for them (optional)" maxLength={500} className={field} />
                    <button type="submit" className={button}>
                      Send warning
                    </button>
                  </form>
                </details>
              )}
              {open && !person.pausedAt && (
                <details data-person-pause>
                  <summary className={fold}>Pause</summary>
                  <form action={pauseAction} className="mt-2 space-y-2">
                    {from}
                    <input type="hidden" name="userId" value={person.id} />
                    <input type="hidden" name="requestId" value={randomUUID()} />
                    <select name="rule" required aria-label="The rule" className={field}>
                      {ruleOptions}
                    </select>
                    <input name="note" placeholder="A sentence for them (optional)" maxLength={500} className={field} />
                    <button type="submit" className={button}>
                      Pause the account
                    </button>
                  </form>
                </details>
              )}
              {person.pausedAt && (
                <form action={liftPauseAction} data-person-lift>
                  {from}
                  <input type="hidden" name="userId" value={person.id} />
                  <input type="hidden" name="since" value={person.pausedAt.toISOString()} />
                  <button type="submit" className={button}>
                    Lift the pause
                  </button>
                </form>
              )}
              {open && (
                <details data-person-close>
                  <summary className={fold}>Close account</summary>
                  <form action={closeAccountAction} className="mt-2 space-y-2">
                    {from}
                    <input type="hidden" name="userId" value={person.id} />
                    {host && <p className="opacity-80">UK or Europe host: 30 days&apos; notice first (Host Agreement 17.5)</p>}
                    <select name="ruleKey" defaultValue="" aria-label="The rule" className={field}>
                      <option value="">Choose a rule</option>
                      <option value="own_request">At the person&apos;s own request (no rule)</option>
                      {ruleOptions}
                    </select>
                    <input name="reasonNote" placeholder="What happened (they are told this)" maxLength={500} className={field} />
                    <button type="submit" className={`${button} border-red-600 text-red-600`}>
                      Close this account
                    </button>
                  </form>
                </details>
              )}
              {!open && !person.deletedByOwner && (
                <form action={reopenAccountAction} data-person-reopen>
                  {from}
                  <input type="hidden" name="userId" value={person.id} />
                  <button type="submit" className={button}>
                    Open again
                  </button>
                </form>
              )}
            </div>
          )}

          {host && (
            <section className="mt-6 rounded border border-neutral-400 p-4 text-sm" data-person-host={host.handle}>
              <p className="font-medium">
                <Link href={`/@${host.handle}`} className="underline underline-offset-2">
                  @{host.handle}
                </Link>{" "}
                · <span data-person-host-status>{PROFILE_WORDS[host.status] ?? host.status}</span>
                {host.hidden ? " · hidden by the host" : host.unlisted ? " · unlisted by the host" : ""} · {hostCountryName(host.country)}
              </p>
              <p className="mt-1 opacity-80">
                ID check: {host.identity.passed ? "passed" : "not done"} · Last active: {host.lastActiveAt ? <LocalTime iso={host.lastActiveAt.toISOString()} /> : "not recorded"} · Not collected:{" "}
                {host.notCollected}
              </p>
              {host.accounts.length > 0 && (
                <p className="mt-1">
                  {host.accounts.map((account, index) => (
                    <span key={account.id}>
                      {index > 0 && " · "}
                      <a href={account.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                        {isNetwork(account.network) ? NETWORKS[account.network].label : account.network} @{account.nameKey}
                      </a>
                    </span>
                  ))}
                </p>
              )}
              {host.callsPausedAt && (
                <p className="mt-1" data-person-calls-paused>
                  {MISSED_CALLS_WORDS.adminLine(host.callsPauseLift, host.callsPauseReason)}
                </p>
              )}
              {/* On hold after a second report "Someone else took my call" (plans/179, part 3): nothing for staff to press. */}
              {host.onHoldAt && holdsCount && (
                <p className="mt-1" data-person-on-hold>
                  On hold
                </p>
              )}
              <div className="mt-3 flex flex-wrap items-start gap-3">
                {(host.status === "approved" || host.status === "pending") && (
                  <details data-person-suspend>
                    <summary className={fold}>Suspend her page</summary>
                    <form action={decideProfileAction} className="mt-2 space-y-2">
                      {from}
                      <input type="hidden" name="userId" value={person.id} />
                      <input type="hidden" name="decision" value="suspended" />
                      <select name="ruleKey" defaultValue="" aria-label="The rule" className={field}>
                        <option value="">Choose a rule</option>
                        {ruleOptions}
                      </select>
                      <input name="reasonNote" placeholder="What happened (she is told this)" maxLength={500} className={field} />
                      <button type="submit" className={button}>
                        Suspend
                      </button>
                    </form>
                  </details>
                )}
                {(host.status === "declined" || host.status === "suspended") && (
                  <form action={decideProfileAction} className="space-y-1" data-person-approve>
                    {from}
                    <input type="hidden" name="userId" value={person.id} />
                    <input type="hidden" name="decision" value="approved" />
                    {/* What staff had on screen when approving, and whose ID the approval stands on (plans/62, decision 22). */}
                    <input type="hidden" name="seenName" value={host.displayName} />
                    <input type="hidden" name="seenAbout" value={host.about} />
                    <input type="hidden" name="seenIdentity" value={host.identity.checkId ?? ""} />
                    <p>
                      &ldquo;{host.displayName}&rdquo;{host.about ? `: ${host.about}` : ""}
                    </p>
                    <p>{host.identity.passed ? `Name on the ID: ${host.identity.verifiedName ?? "(not given)"}` : "Identity not confirmed: cannot be approved yet"}</p>
                    {host.identity.passed && (
                      <button type="submit" className={button}>
                        Approve her page
                      </button>
                    )}
                  </form>
                )}
                {host.callsPausedAt && (
                  <form action={takeCallsAgainAsAdminAction}>
                    {from}
                    <input type="hidden" name="userId" value={person.id} />
                    <button type="submit" className={button} data-person-take-calls-again>
                      {MISSED_CALLS_WORDS.adminButton}
                    </button>
                  </form>
                )}
                {host.photoId && (
                  <form action={removePhotoAction} className="flex items-center gap-2" data-person-photo>
                    {from}
                    <input type="hidden" name="photoId" value={host.photoId} />
                    {/* eslint-disable-next-line @next/next/no-img-element -- the framework's picture component would make and keep copies of its own */}
                    <img src={`/host-photos/${host.photoId}`} width={44} height={44} alt="" className="size-11 rounded object-cover" />
                    <button type="submit" className={button}>
                      Remove photo
                    </button>
                  </form>
                )}
              </div>
            </section>
          )}

          {PERSON_LISTS.map((list) => (
            <section key={list} className="mt-6 text-sm" data-person-list={list}>
              <h2 className="text-lg font-semibold">
                {LIST_TITLES[list]} ({lists[list].total})
              </h2>
              <Rows list={list} lists={lists} />
              {lists[list].total > lists[list].rows.length && (
                <p className="mt-1">
                  <Link href={`${here}?list=${list}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
                    All {lists[list].total}
                  </Link>
                </p>
              )}
            </section>
          ))}
        </>
      )}
    </AdminFrame>
  );
}

/** Staff's notes, newest first: when, who wrote it, and the note with its line breaks. */
function NoteLines({ notes }: { notes: NoteRow[] }) {
  return notes.length === 0 ? null : (
    <ul className="mt-2 divide-y divide-neutral-300/40">
      {notes.map((note) => (
        <li key={note.id} className="py-2" data-note>
          <p className="opacity-80">
            <LocalTime iso={note.createdAt.toISOString()} year /> <span aria-hidden>·</span> {note.adminName}
          </p>
          <p className="mt-1 whitespace-pre-wrap break-words">{note.text}</p>
        </li>
      ))}
    </ul>
  );
}

/** One list alone, a page of it at a time. */
function WholeList({ person, list, page, lists }: { person: { id: string; email: string }; list: PersonList; page: number; lists: PersonLists }) {
  const here = `/admin/people/${person.id}`;
  const pages = Math.max(1, Math.ceil(lists[list].total / PERSON_LIST_PAGE));
  return (
    <section className="mt-6 text-sm" data-person-list={list} data-person-list-whole>
      <p>
        <Link href={here} className="inline-flex min-h-11 items-center underline underline-offset-2">
          ← Everything
        </Link>
      </p>
      <h2 className="text-lg font-semibold">
        {LIST_TITLES[list]} ({lists[list].total})
      </h2>
      <Rows list={list} lists={lists} />
      <p className="mt-2 flex flex-wrap gap-4">
        {page > 1 && (
          <Link href={`${here}?list=${list}&page=${page - 1}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
            Newer
          </Link>
        )}
        {page < pages && (
          <Link href={`${here}?list=${list}&page=${page + 1}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
            Older
          </Link>
        )}
      </p>
    </section>
  );
}

/** The other person of a line, as a link to their page. */
function Other({ id, name }: { id: string; name: string }) {
  const address = personAddress(id);
  return address ? (
    <Link href={address} className="underline underline-offset-2">
      {name}
    </Link>
  ) : (
    <>{name}</>
  );
}

function Rows({ list, lists }: { list: PersonList; lists: PersonLists }) {
  const row = "flex flex-wrap gap-x-2 py-1";
  const dot = <span aria-hidden>·</span>;
  let rows: ReactNode[];
  if (list === "calls") {
    rows = lists.calls.rows.map((call) => (
      <li key={call.id} className={row}>
        <Link href={`/calls/${call.id}/results`} className="underline underline-offset-2">
          <LocalTime iso={call.startsAt.toISOString()} year />
        </Link>
        {dot}
        <span>
          {call.role === "host" ? "host of " : "with "}
          <Other id={call.otherId} name={call.otherName} />
        </span>
        {dot}
        <span>{call.minutes} minutes</span>
        {dot}
        <span>{CALL_STATE_WORDS[call.state]}</span>
        {call.heldCents > 0 && (
          <>
            {dot}
            <span>{formatMoney(call.heldCents, call.currency)} held</span>
          </>
        )}
        {call.chargedCents > 0 && (
          <>
            {dot}
            <span>{formatMoney(call.chargedCents, call.currency)} charged</span>
          </>
        )}
        {call.refundedCents > 0 && (
          <>
            {dot}
            <span>{formatMoney(call.refundedCents, call.currency)} refunded</span>
          </>
        )}
        {call.memberTime && (
          <>
            {dot}
            <span>{call.memberTimeBack ? "member time (some given back)" : "member time"}</span>
          </>
        )}
        {(call.chargedCents > call.refundedCents || call.memberTime) && (
          <>
            {dot}
            <Link href={`/admin/refund?call=${call.id}`} className="underline underline-offset-2" data-person-refund>
              Refund
            </Link>
          </>
        )}
      </li>
    ));
  } else if (list === "requests") {
    rows = lists.requests.rows.map((request) => (
      <li key={request.id} className={row}>
        <Link href={`/admin/requests/${request.id}`} className="underline underline-offset-2">
          <LocalTime iso={request.startsAt.toISOString()} year />
        </Link>
        {dot}
        <span>
          {request.role === "host" ? "from " : "to "}
          <Other id={request.otherId} name={request.otherName} />
        </span>
        {dot}
        <span>{request.payAfter ? `${formatMoney(request.pricePer15Cents, request.currency)} per 15 minutes` : formatMoney(request.totalCents, request.currency)}</span>
        {dot}
        <span>{STAGE_WORDS[request.stage] ?? request.stage}</span>
      </li>
    ));
  } else if (list === "memberships") {
    rows = lists.memberships.rows.map((membership) => (
      <li key={membership.id} className={row}>
        <span>
          {membership.role === "host" ? "host of " : "member of "}
          <Other id={membership.otherId} name={membership.otherName} />
        </span>
        {dot}
        <span>{MEMBERSHIP_WORDS[membership.status] ?? membership.status}</span>
        {dot}
        <Link href="/admin/memberships" className="underline underline-offset-2">
          Memberships
        </Link>
      </li>
    ));
  } else if (list === "support") {
    rows = lists.support.rows.map((one) => (
      <li key={one.id} className={row}>
        <LocalTime iso={one.createdAt.toISOString()} dateOnly year />
        {dot}
        <span>
          {SUPPORT_KIND_WORDS[one.kind] ?? one.kind} of {formatMoney(one.amountCents, one.currency)} {one.role === "host" ? "from " : "to "}
          <Other id={one.otherId} name={one.otherName} />
        </span>
        {dot}
        <span>{SUPPORT_STATE_WORDS[one.status] ?? one.status}</span>
      </li>
    ));
  } else if (list === "reports") {
    rows = lists.reports.rows.map((report) => (
      <li key={report.reference} className={row}>
        <Link href={`/admin/reports?find=${report.reference}#find-a-report`} className="underline underline-offset-2">
          R-{report.reference}
        </Link>
        {dot}
        <span>{report.side === "about" ? "about them" : "by them"}</span>
        {dot}
        <span>{REPORT_REASONS.find((reason) => reason.key === report.reason)?.label ?? report.reason}</span>
        {dot}
        <span>{report.status}</span>
        {dot}
        <LocalTime iso={report.createdAt.toISOString()} dateOnly year />
      </li>
    ));
  } else if (list === "emails") {
    rows = lists.emails.rows.map((email) => (
      <li key={email.id} className={row}>
        <LocalTime iso={email.createdAt.toISOString()} year />
        {dot}
        <span>&ldquo;{email.subject}&rdquo;</span>
        {dot}
        <span>
          {emailStateWords(email.status, email.bounced)}
          {(email.status === "failed" || email.bounced) && email.lastError ? `: ${email.lastError}` : ""}
        </span>
      </li>
    ));
  } else {
    rows = lists.history.rows.map((action) => (
      <li key={action.id} className={row}>
        <LocalTime iso={action.createdAt.toISOString()} year />
        {dot}
        <span>{action.adminName}</span>
        {dot}
        <span>
          {action.action}
          {action.detail ? ` (${action.detail})` : ""}
        </span>
      </li>
    ));
  }
  return rows.length === 0 ? null : <ul className="mt-1 divide-y divide-neutral-300/40">{rows}</ul>;
}
