import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { Marked } from "@/components/marked";
import { RefreshEvery } from "@/components/refresh-every";
import { Sentence } from "@/components/sentence";
import { SitePage } from "@/components/site-page";
import { warm } from "@/components/warm-ui";
import { AvailableNowLink, WeekBars } from "@/components/week-bars";
import { followEmailsOf } from "@/lib/follows/emails";
import { followedHosts } from "@/lib/follows/follows";
import { weeksOf } from "@/lib/follows/week";
import { EMAILS, FOLLOW, followEmailsOn } from "@/lib/follows/rules";
import { emailsAboutSaid, hourNames, hoursRow, ownZoneSaid } from "@/lib/home/following-words";
import { say } from "@/lib/home/say";
import { sentenceParts } from "@/lib/home/sentence-parts";
import { viewerLanguage } from "@/lib/language";
import { languageToldBy } from "@/lib/language-kept";
import { readNotice } from "@/lib/notice";
import { projectsCover, switches } from "@/lib/safety/switches";
import { requireUser } from "@/lib/session";
import { saveChoicesAction, unfollowAction } from "./actions";
import { stopWaitAction } from "@/app/h/[handle]/wait-actions";
import { waitsOf } from "@/lib/waits/waits";
import { words } from "@/words/areas";

export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "following").title };
}

// Who is available changes by the minute: always built fresh.
export const dynamic = "force-dynamic";

/** The hosts this person follows: who is available now, the week of the others, and their next call with each. Only they ever see it. */
export default async function FollowingPage(props: PageProps<"/following">) {
  const user = await requireUser("/following");
  // The list in the reader's language (plans/171, piece 2f): its own sentences, what only the website's page says (the
  // diary tick, the sentence about each kind of email), and "Notify me"'s short list. A notice arrives in that language
  // already (./actions.ts). The week bars' letters and their name for a screen reader are the home page's (piece 2c).
  const language = await viewerLanguage();
  const said = words(language, "following");
  const web = words(language, "following-web");
  const notify = words(language, "notify");
  // The hours of the two lists, as the reader's browser would write them where its own language is the page's.
  const hours = hourNames(language, languageToldBy(await headers()).tags[0] ?? null);
  const row = hoursRow(said);
  const notice = readNotice("/following", await props.searchParams);
  const now = new Date();
  const hosts = await followedHosts(user.id, now);
  // The week bars of the hosts who are not available now (plans/154), as on the home page. A hint: without them the page is still drawn.
  const weeks = await weeksOf(user.id, hosts.filter((host) => host.handle && !host.available).map((host) => host.hostId), user.timeZone || "UTC", now, language).catch(() => new Map<string, never>());
  // The hosts he asked to be told about when a time opens (plans/149): here he can always stop, also for a page he can no longer open.
  const waiting = await waitsOf(user.id);
  // The emails of plans/31, only while they are switched on for the whole site (there is a postal address for them).
  const emails = followEmailsOn() ? { accountOn: await followEmailsOf(user.id) } : null;
  // The diary tick is only shown for a host whose project can be seen (plans/69, decision 6). The switch is read once for the whole list.
  const projects = emails ? await switches() : null;

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6 sm:py-12">
      <RefreshEvery seconds={FOLLOW.refreshSeconds} />
      <h1 className={warm.title}>{said.title}</h1>

      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      {emails && hosts.length > 0 && (
        <p className="mt-4 text-sm opacity-70" data-email-note>
          {say(web.emailNote, { hours: EMAILS.perHostHours, perDay: EMAILS.perDay }, language)} {ownZoneSaid(said, user.timeZone, language)}
          {!emails.accountOn && (
            <>
              {" "}
              <Marked sentence={said.accountOff} marks={{ b: (stressed) => <strong>{stressed}</strong> }} />{" "}
              <Link href="/account" className="underline underline-offset-2">
                {said.switchOn}
              </Link>
            </>
          )}
        </p>
      )}

      {hosts.length === 0 ? (
        <p className="mt-6 text-sm">
          {said.none}{" "}
          <Link href="/search" className="inline-flex min-h-11 items-center underline underline-offset-2">
            {said.findHost}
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
                  <AvailableNowLink handle={host.handle} label={said.available} />
                ) : host.handle && weeks.get(host.hostId) ? (
                  <span className="shrink-0">
                    <WeekBars handle={host.handle} week={weeks.get(host.hostId)!} language={language} />
                  </span>
                ) : null}
              </div>
              {!host.handle && <p className="mt-1 opacity-70">{said.notTaking}</p>}
              {host.nextCall && (
                <p className="mt-2">
                  <Sentence parts={sentenceParts(said.nextCall, {}, { when: host.nextCall.startsAt.toISOString() }, language)} />{" "}
                  <Link href={`/calls/${host.nextCall.id}`} className="underline underline-offset-2">
                    {said.goToCall}
                  </Link>
                </p>
              )}
              {emails && (
                <form action={saveChoicesAction} className="mt-4 border-t border-neutral-300/60 pt-3" data-email-choices>
                  <input type="hidden" name="hostId" value={host.hostId} />
                  <fieldset>
                    <legend className="font-semibold">{emailsAboutSaid(said, host.name, language)}</legend>
                    <label className="mt-2 flex min-h-11 items-center gap-2">
                      <input type="checkbox" name="online" defaultChecked={host.tellOnline} /> {said.whenAvailable}
                    </label>
                    <p className="flex flex-wrap items-center gap-2 pl-6">
                      {/* One sentence, "only between [hour] and [hour]": each list stands where the sentence has its mark, with the words before it as its label. */}
                      {row.lists.map(({ list, words: before }) => {
                        const saved = list === "from" ? host.hoursFrom : host.hoursTo;
                        return (
                          <label key={list} className="flex items-center gap-2">
                            {before !== "" && <span className="whitespace-nowrap">{before}</span>}
                            {/* A language that puts a list before its words leaves that list no words of its own: the whole sentence's words name it then. English is as it was. */}
                            <select name={list} defaultValue={saved === null ? "" : String(saved / 60)} aria-label={before === "" ? [...row.lists.map((each) => each.words), row.after].filter(Boolean).join(" ") || undefined : undefined} className={`${warm.input} w-auto`}>
                              <option value="">{said.anyTime}</option>
                              {hours.map(({ hour, label }) => (
                                <option key={hour} value={hour}>
                                  {label}
                                </option>
                              ))}
                            </select>
                          </label>
                        );
                      })}
                      {row.after !== "" && <span className="whitespace-nowrap">{row.after}</span>}
                    </p>
                    {projects && projectsCover(projects, host.hostId) && (
                      <>
                        {/* Says that the box below was on this form: without it, a missing "posts" is not read as "unticked". */}
                        <input type="hidden" name="postsShown" value="1" />
                        <label className="mt-1 flex min-h-11 items-center gap-2">
                          <input type="checkbox" name="posts" defaultChecked={host.tellPosts} /> {web.whenDiary}
                        </label>
                      </>
                    )}
                  </fieldset>
                  <button type="submit" className={`${warm.secondary} mt-2`}>
                    {said.save}
                  </button>
                </form>
              )}
              {/* "Unfollow" is on her page, where he followed her (the founder, 20 December 2026). Only a host whose page cannot be opened keeps it here: there is no other place to stop following her. */}
              {!host.handle && (
                <form action={unfollowAction} className="mt-3">
                  <input type="hidden" name="hostId" value={host.hostId} />
                  <input type="hidden" name="back" value="/following" />
                  <button type="submit" className="inline-flex min-h-11 items-center underline underline-offset-2 opacity-70" title={say(said.unfollowHint, { name: host.name }, language)}>
                    {said.unfollow}
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}

      {waiting.length > 0 && (
        <section className="mt-8 text-sm" data-waiting>
          <h2 className="text-lg font-semibold">{notify.listTitle}</h2>
          <ul className="mt-2">
            {waiting.map((wait) => (
              <li key={wait.hostId} className="flex flex-wrap items-center gap-x-4">
                <span className="font-semibold">{wait.displayName}</span>
                <form action={stopWaitAction}>
                  <input type="hidden" name="hostId" value={wait.hostId} />
                  <input type="hidden" name="back" value="/following" />
                  <button type="submit" className="inline-flex min-h-11 items-center underline underline-offset-2 opacity-70">
                    {notify.stop}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="mt-8 text-sm">
        <Link href="/contacts" className="inline-flex min-h-11 items-center underline underline-offset-2">
          {said.toContacts}
        </Link>
      </p>
    </SitePage>
  );
}
