import type { Metadata } from "next";
import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import { RefreshEvery } from "@/components/refresh-every";
import { SitePage } from "@/components/site-page";
import { warm } from "@/components/warm-ui";
import { AvailableNowLink, WeekBars } from "@/components/week-bars";
import { followEmailsOf } from "@/lib/follows/emails";
import { followedHosts } from "@/lib/follows/follows";
import { weeksOf } from "@/lib/follows/week";
import { EMAILS, FOLLOW, followEmailsOn } from "@/lib/follows/rules";
import { FOLLOWING_WORDS, HOUR_NAMES } from "@/lib/people/people-words";
import { readNotice } from "@/lib/notice";
import { projectsCover, switches } from "@/lib/safety/switches";
import { requireUser } from "@/lib/session";
import { saveChoicesAction, unfollowAction } from "./actions";
import { stopWaitAction } from "@/app/h/[handle]/wait-actions";
import { WAIT_WORDS } from "@/lib/home/wait-hours";
import { waitsOf } from "@/lib/waits/waits";

// plans/171, part 2: this screen is moved by a later piece. (Then: `hourNames(language)`.)
const HOURS = HOUR_NAMES;

export const metadata: Metadata = { title: FOLLOWING_WORDS.title };

// Who is available changes by the minute: always built fresh.
export const dynamic = "force-dynamic";

/** The hosts this person follows: who is available now, the week of the others, and their next call with each. Only they ever see it. */
export default async function FollowingPage(props: PageProps<"/following">) {
  const user = await requireUser("/following");
  const notice = readNotice("/following", await props.searchParams);
  const now = new Date();
  const hosts = await followedHosts(user.id, now);
  // The week bars of the hosts who are not available now (plans/154), as on the home page. A hint: without them the page is still drawn.
  const weeks = await weeksOf(user.id, hosts.filter((host) => host.handle && !host.available).map((host) => host.hostId), user.timeZone || "UTC", now).catch(() => new Map<string, never>());
  // The hosts he asked to be told about when a time opens (plans/149): here he can always stop, also for a page he can no longer open.
  const waiting = await waitsOf(user.id);
  // The emails of plans/31, only while they are switched on for the whole site (there is a postal address for them).
  const emails = followEmailsOn() ? { accountOn: await followEmailsOf(user.id) } : null;
  // The diary tick is only shown for a host whose project can be seen (plans/69, decision 6). The switch is read once for the whole list.
  const projects = emails ? await switches() : null;

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6 sm:py-12">
      <RefreshEvery seconds={FOLLOW.refreshSeconds} />
      <h1 className={warm.title}>{FOLLOWING_WORDS.title}</h1>

      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      {emails && hosts.length > 0 && (
        <p className="mt-4 text-sm opacity-70" data-email-note>
          You can get an email about a host, if you tick it below: no more than one of each kind per host every {EMAILS.perHostHours} hours, and {EMAILS.perDay} a day in all. The hours are in
          your own time zone{user.timeZone ? ` (${user.timeZone.replace(/_/g, " ")})` : ""}.
          {!emails.accountOn && (
            <>
              {" "}
              <strong>{FOLLOWING_WORDS.accountOff}</strong>
              {FOLLOWING_WORDS.accountOffAfter}{" "}
              <Link href="/account" className="underline underline-offset-2">
                {FOLLOWING_WORDS.switchOn}
              </Link>
            </>
          )}
        </p>
      )}

      {hosts.length === 0 ? (
        <p className="mt-6 text-sm">
          {FOLLOWING_WORDS.none}{" "}
          <Link href="/search" className="inline-flex min-h-11 items-center underline underline-offset-2">
            {FOLLOWING_WORDS.findHost}
          </Link>
        </p>
      ) : (
        <ul className="mt-6 space-y-4">
          {hosts.map((host) => (
            // Every host has the same plain box: "Available now" at the right says it, with no colour of its own for the box (the founder, 20 December 2026).
            <li key={host.hostId} className={`${warm.card} text-sm`} data-followed={host.available ? "available" : "not"}>
              {/* Her name, and at the right what the home page has there: "Available now", or her week bars (plans/154). */}
              <div className="flex items-center justify-between gap-3">
                <p className="min-w-0 text-lg font-bold">
                  {host.handle ? (
                    <Link href={`/h/${host.handle}`} className="inline-flex min-h-11 items-center underline decoration-[#c2410c] underline-offset-4">
                      {host.name}
                    </Link>
                  ) : (
                    host.name
                  )}
                </p>
                {host.available && host.handle ? (
                  <AvailableNowLink handle={host.handle} />
                ) : host.handle && weeks.get(host.hostId) ? (
                  <span className="shrink-0">
                    <WeekBars handle={host.handle} week={weeks.get(host.hostId)!} />
                  </span>
                ) : null}
              </div>
              {!host.handle && <p className="mt-1 opacity-70">{FOLLOWING_WORDS.notTaking}</p>}
              {host.nextCall && (
                <p className="mt-2">
                  {FOLLOWING_WORDS.nextCall} <LocalTime iso={host.nextCall.startsAt.toISOString()} />.{" "}
                  <Link href={`/calls/${host.nextCall.id}`} className="underline underline-offset-2">
                    {FOLLOWING_WORDS.goToCall}
                  </Link>
                </p>
              )}
              {emails && (
                <form action={saveChoicesAction} className="mt-4 border-t border-neutral-300/60 pt-3" data-email-choices>
                  <input type="hidden" name="hostId" value={host.hostId} />
                  <fieldset>
                    <legend className="font-semibold">{FOLLOWING_WORDS.emailsAbout(host.name)}</legend>
                    <label className="mt-2 flex min-h-11 items-center gap-2">
                      <input type="checkbox" name="online" defaultChecked={host.tellOnline} /> {FOLLOWING_WORDS.whenAvailable}
                    </label>
                    <p className="flex flex-wrap items-center gap-2 pl-6">
                      <label className="flex items-center gap-2">
                        <span className="whitespace-nowrap">{FOLLOWING_WORDS.onlyBetween}</span>
                        <select name="from" defaultValue={host.hoursFrom === null ? "" : String(host.hoursFrom / 60)} className={`${warm.input} w-auto`}>
                          <option value="">{FOLLOWING_WORDS.anyTime}</option>
                          {HOURS.map(({ hour, label }) => (
                            <option key={hour} value={hour}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="flex items-center gap-2">
                        <span className="whitespace-nowrap">{FOLLOWING_WORDS.and}</span>
                        <select name="to" defaultValue={host.hoursTo === null ? "" : String(host.hoursTo / 60)} className={`${warm.input} w-auto`}>
                          <option value="">{FOLLOWING_WORDS.anyTime}</option>
                          {HOURS.map(({ hour, label }) => (
                            <option key={hour} value={hour}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </p>
                    {projects && projectsCover(projects, host.hostId) && (
                      <>
                        {/* Says that the box below was on this form: without it, a missing "posts" is not read as "unticked". */}
                        <input type="hidden" name="postsShown" value="1" />
                        <label className="mt-1 flex min-h-11 items-center gap-2">
                          <input type="checkbox" name="posts" defaultChecked={host.tellPosts} /> When they write in their diary
                        </label>
                      </>
                    )}
                  </fieldset>
                  <button type="submit" className={`${warm.secondary} mt-2`}>
                    {FOLLOWING_WORDS.save}
                  </button>
                </form>
              )}
              {/* "Unfollow" is on her page, where he followed her (the founder, 20 December 2026). Only a host whose page cannot be opened keeps it here: there is no other place to stop following her. */}
              {!host.handle && (
                <form action={unfollowAction} className="mt-3">
                  <input type="hidden" name="hostId" value={host.hostId} />
                  <input type="hidden" name="back" value="/following" />
                  <button type="submit" className="inline-flex min-h-11 items-center underline underline-offset-2 opacity-70" title={`Stop following ${host.name}`}>
                    {FOLLOWING_WORDS.unfollow}
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}

      {waiting.length > 0 && (
        <section className="mt-8 text-sm" data-waiting>
          <h2 className="text-lg font-semibold">{WAIT_WORDS.listTitle}</h2>
          <ul className="mt-2">
            {waiting.map((wait) => (
              <li key={wait.hostId} className="flex flex-wrap items-center gap-x-4">
                <span className="font-semibold">{wait.displayName}</span>
                <form action={stopWaitAction}>
                  <input type="hidden" name="hostId" value={wait.hostId} />
                  <input type="hidden" name="back" value="/following" />
                  <button type="submit" className="inline-flex min-h-11 items-center underline underline-offset-2 opacity-70">
                    {WAIT_WORDS.stop}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="mt-8 text-sm">
        <Link href="/contacts" className="inline-flex min-h-11 items-center underline underline-offset-2">
          {FOLLOWING_WORDS.toContacts}
        </Link>
      </p>
    </SitePage>
  );
}
