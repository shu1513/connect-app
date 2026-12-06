import Link from "next/link";
import { SearchBox } from "@/components/search-box";
import { hostsToExplore } from "@/lib/profiles/search";
import { EXPLORE_TITLE, SEARCH } from "@/lib/profiles/search-rules";
import { CallsCalendar } from "@/components/calls-calendar";
import { ShareLink } from "@/components/copy-link";
import { Countdown } from "@/components/countdown";
import { CustomerDetailsLines } from "@/components/customer-details";
import { DiaryPicture } from "@/components/diary-picture";
import { HostCard } from "@/components/host-card";
import { HostIdNeeded } from "@/components/host-id-needed";
import { HostPhoto } from "@/components/host-photo";
import { LocalTime } from "@/components/local-time";
import { RefreshEvery } from "@/components/refresh-every";
import { LEGAL_LINKS, SitePage } from "@/components/site-page";
import { SuggestedHosts } from "@/components/suggested-hosts";
import { MakeSuggestions } from "@/components/suggestions-watch";
import { warm } from "@/components/warm-ui";
import { db } from "@/db";
import { offerOf, payAfterFor } from "@/lib/booking/bookings";
import { liveForHost } from "@/lib/booking/now";
import { NOW_WORDS } from "@/lib/booking/now-words";
import { roomOpensAt, roomState } from "@/lib/calls";
import { FOLLOW } from "@/lib/follows/rules";
import { gatherHome } from "@/lib/home/gather";
import { notPaidYet } from "@/lib/home/payment-line";
import { HOME } from "@/lib/home/rules";
import { noCallWords } from "@/lib/home/words";
import { timeWords } from "@/lib/membership/rules";
import { readNotice } from "@/lib/notice";
import { hostPageAddress } from "@/lib/profiles/host-page";
import { SHARE_LINK_WORDS } from "@/lib/share-link";
import { firstLines } from "@/lib/projects/rules";
import { hostIdStand, identityState } from "@/lib/safety/identity";
import { HOST_ID_WORDS } from "@/lib/safety/identity-words";
import { switches } from "@/lib/safety/switches";
import { getSignedIn, requireUser } from "@/lib/session";
import { visitLinesFor } from "@/lib/visits/line";
import { HomeNowRow, NowPanel } from "./host/now/now-panel";
import { RequestList, timesAskedFor } from "./host/requests/request-list";

/**
 * What a visitor sees at the front address: what Connect is, and the ways in. Under the search box stand up to six
 * hosts to look at (plans/75-easier-to-use.md, part 7): worked out anew each time, and nothing at all, not even the
 * heading, when no host fits.
 */
async function FrontPage() {
  const focus = warm.focus;
  // While the founder has stopped new requests, nobody is put forward as "Available now": a call asked for would be refused.
  const explore = await hostsToExplore(null, new Date(), { availableNow: !(await switches()).requestsOff });
  const footerLink = `inline-flex min-h-11 min-w-11 items-center justify-center underline underline-offset-2 hover:text-[#9a3412] ${focus}`;
  return (
    <div className={warm.root}>
      {/* One line on a phone too, with the longer "Create an account" (plans/75-easier-to-use.md, choice K): closer together under 640 pixels. */}
      <header data-site-header="visitor" className="mx-auto flex max-w-[1040px] flex-wrap items-center justify-between gap-x-3 gap-y-0 px-4 py-3 sm:gap-4 sm:p-6">
        <Link href="/" className={`inline-flex min-h-11 items-center text-[22px] font-extrabold ${focus}`}>
          Connect
        </Link>
        <nav aria-label="Main" className="flex flex-wrap items-center gap-3 text-[15px] sm:gap-5">
          <Link href="/login" className={`inline-flex min-h-11 min-w-11 items-center text-[#44403c] hover:underline ${focus}`}>
            Sign in
          </Link>
          <Link href="/signup" className={`inline-flex min-h-11 items-center rounded-full bg-[#1c1917] px-3.5 py-2.5 font-semibold whitespace-nowrap text-white hover:bg-[#44403c] sm:px-[18px] ${focus}`}>
            Create an account
          </Link>
        </nav>
      </header>

      <main className="mx-auto max-w-[760px] px-6 pt-12 pb-10 text-center sm:pt-[72px]">
        <div aria-hidden="true" className="mb-7 flex justify-center">
          <div className="size-16 rounded-full border-4 border-[#fffbf7] bg-[#fdba74]" />
          <div className="-ml-4 size-16 rounded-full border-4 border-[#fffbf7] bg-[#c2410c]" />
        </div>
        <h1 className="text-[36px] leading-[1.1] font-extrabold tracking-[-0.02em] sm:text-[52px]">Go from following to talking.</h1>
        <p className="mx-auto mt-5 max-w-[560px] text-[19px] leading-[1.6] text-[#57534e]">
          A private video call, just the two of you. You choose who, when and for how long.
        </p>

        <SearchBox
          min={SEARCH.min}
          max={SEARCH.max}
          label="Who would you like to talk to?"
          placeholder="Who would you like to talk to?"
          className="mx-auto mt-9 max-w-[560px]"
          inputClassName={focus}
          describedBy="front-search-hint"
        />
        <p id="front-search-hint" className="mt-3.5 text-sm text-[#78716c]">Type a name or their @handle from Instagram, TikTok or YouTube.</p>
        {explore.length > 0 && (
          <section className="mt-10 text-left" aria-labelledby="hosts-to-explore" data-hosts-to-explore>
            <h2 id="hosts-to-explore" className="text-lg font-bold">
              {EXPLORE_TITLE}
            </h2>
            {/* Two across on a computer, one under the other on a phone (choice Z). */}
            <ul className="mt-3 grid gap-4 sm:grid-cols-2">
              {explore.map((host) => (
                <HostCard key={host.handle} host={host} short available={host.availableNow} />
              ))}
            </ul>
          </section>
        )}
        <p className="mt-10 flex flex-wrap items-center justify-center gap-2 text-[15px] text-[#57534e]">
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#c2410c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6z" />
            <path d="M9 12l2 2 4-4" />
          </svg>
          <span>Every host confirms their ID before a call. Nothing is charged when you ask.</span>
        </p>
      </main>

      <footer className="mx-auto flex max-w-[1040px] flex-wrap justify-center gap-x-5 px-6 pt-6 pb-12 text-sm text-[#57534e]">
        <Link href="/host" className={`${footerLink} font-semibold text-[#9a3412]`}>Become a host</Link>
        {LEGAL_LINKS.map((link) => (
          <Link key={link.href} href={link.href} className={footerLink}>{link.words}</Link>
        ))}
      </footer>
    </div>
  );
}

/**
 * What the slide for "Available now" on the home page is drawn from (plans/88-available-now-on-home.md): the same
 * questions her "Available now" page asks. `locked`: she cannot switch it on yet, because of the identity check
 * ("id", which has its own line and link) or for a reason said in `words`; null when she can.
 */
async function nowSlideFor(userId: string, hidden: boolean) {
  const offer = await offerOf(userId);
  const idStand = hostIdStand(await identityState(userId));
  const payAfter = Boolean(offer && (await payAfterFor(db, offer)));
  // (A page she has hidden herself can take no call either: the way out is another one.)
  if (!offer) return { locked: "words", words: hidden ? NOW_WORDS.pageHidden : NOW_WORDS.notApproved, payAfter } as const;
  if (idStand !== "passed") return { locked: "id", idStand, payAfter } as const;
  if (!offer.canTakePaid) return { locked: "words", words: NOW_WORDS.noPayout("website"), payAfter } as const;
  return { locked: null, payAfter, initial: await liveForHost(userId, new Date()) } as const;
}

/**
 * The home page of someone who is logged in, in one order for everyone (plans/69-home-page-in-order.md,
 * decision 1), from top to bottom: the card of the next call with its countdown, only while that call
 * is urgent (it starts within 15 minutes, or is under way); the requests other people sent to this
 * person as a host, newest first; one calendar with their calls, their own requests and a host's dated
 * notes (plans/43);
 * their member time; the hosts they follow, news from those hosts, and suggested hosts (plans/37).
 * Calls that are over, with what this person rated them, are on /calls.
 *
 * One page for everyone: a person can be a customer and a host with the same account, so the
 * calls they host and the requests waiting for their answer are here too. A host sees more on it
 * (plans/38-host-home-page.md): what she should know about the customer of each call she hosts,
 * the requests themselves with Accept and Decline, and a line of shortcuts. Those parts appear
 * when there is something to show; someone who only books calls sees the page of plan 36.
 *
 * Drawing this page only reads. It never opens a room: every way into a call is a link to the
 * call's own page, which decides who may enter.
 */
export default async function HomePage(props: PageProps<"/">) {
  // Nobody logged in: the front page. Someone part-way through signing up is still sent to their next step.
  if (!(await getSignedIn())) return <FrontPage />;
  const user = await requireUser();
  const query = await props.searchParams;
  const notice = readNotice("/", query);
  // Everything the page is made of is put together in one place, shared with the phone app (src/lib/home/gather.ts).
  const { drawn, day, cut, hasCalls, soonest, next, nextListed, urgent, listed, asks, ownAsks, datedNotes, hasNotes, keptTimes, memberTime, paymentsOf, requests, toAnswer, followed, shownHosts, news, photos, pictures, suggested, ownProfile, hosts } = await gatherHome(user, query.day, { diary: true });
  // The card of the next call is only on the page while that call is urgent (plans/69, decision 1).
  const card = urgent && next && nextListed ? { call: next, listed: nextListed } : null;
  // The visits to her page (plans/72-page-visits.md): for the same hosts as "Share your link", and nothing while the founder's switch is off.
  const ownPageOpen = ownProfile?.status === "approved" && !ownProfile.hidden;
  const visits = ownPageOpen ? await visitLinesFor(user.id, drawn) : null;
  const firstName = user.name.trim().split(/\s+/)[0] ?? "";
  const greeting = firstName ? `Hello, ${firstName}` : "Hello";
  // "Available now" is a slide beside the greeting (plans/88-available-now-on-home.md), for a host whose profile is
  // approved and whose account is not paused. What it needs is what her "Available now" page asks for.
  const nowSlide = ownProfile?.status === "approved" && !user.paused ? await nowSlideFor(user.id, ownProfile.hidden) : null;
  // A request for a call right now is answered in that panel, with its countdown: the list of requests below does not show it a second time.
  const toList = nowSlide && !nowSlide.locked ? toAnswer.filter(({ booking }) => booking.source !== "now") : toAnswer;
  const requestTimes = timesAskedFor(toList);
  const sectionTitle = "text-lg font-bold";
  const plainLink = "inline-flex min-h-11 items-center underline underline-offset-2";

  return (
    // Up to 896 pixels wide on a computer (plans/75-easier-to-use.md, choice N): seven days of the calendar side by side need the room.
    <SitePage className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-12">
      {/*
        Who is available, which room is open, a call that has become urgent and a follow that comes by itself after
        a call all appear without a reload: the page asks the server again every minute while it is in front.
      */}
      <RefreshEvery seconds={FOLLOW.refreshSeconds} />
      {!nowSlide ? (
        <h1 className={warm.title}>{greeting}</h1>
      ) : nowSlide.locked ? (
        // She cannot switch it on yet: the slide is drawn greyed, and the explanation says why and where to go.
        <HomeNowRow greeting={greeting} on={false} payAfter={nowSlide.payAfter} locked why={nowSlide.locked === "id" ? <HostIdNeeded stand={nowSlide.idStand} line={HOST_ID_WORDS.toUse} next="/" /> : <p>{nowSlide.words}</p>} />
      ) : (
        <NowPanel home={{ greeting }} initial={nowSlide.initial} toldAboutPayAfter={nowSlide.payAfter} />
      )}

      {hosts && (
        <nav aria-label="Hosting" className="mt-2 text-sm" data-host-shortcuts>
          <p className="flex flex-wrap items-center gap-x-5">
            <span className="font-bold text-[#9a3412]">Hosting</span>
            <Link href="/host/calendar" className={plainLink}>
              Hours and time off
            </Link>
            <Link href="/host#paid" className={plainLink}>
              Earnings
            </Link>
            <Link href="/host" className={plainLink}>
              Hosting settings
            </Link>
          </p>
          {ownProfile && ownPageOpen && (
            <>
              <p className="text-[#57534e]">
                Your page:{" "}
                <Link href={`/h/${ownProfile.handle}`} className={plainLink}>
                  /h/{ownProfile.handle}
                </Link>{" "}
                {/* The line stays short; the button shares or copies the full address (plans/70, choices L and M; plans/74-share-your-link.md). */}
                <ShareLink address={hostPageAddress(ownProfile.handle)} />
              </p>
              {/* Always there: on a phone the share menu covers the page the moment she taps (plans/74, choice F). */}
              <p className="text-[#57534e]" data-share-link-tip>
                {SHARE_LINK_WORDS.tip}
              </p>
            </>
          )}
          {visits && (
            <div className="text-[#57534e]" data-visit-lines>
              {visits.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          )}
        </nav>
      )}

      {user.paused && (
        <p className="mt-6 rounded border border-red-600 p-3 text-sm">
          Your account is paused: you can look, but not book, host or join calls.{" "}
          <Link href="/paused" className="underline underline-offset-2">
            Why, and what to do
          </Link>
        </p>
      )}

      {notice && (
        <p role="status" className="mt-6 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      {card && (
        <section className={`${roomState(card.call, drawn) === "open" ? warm.available : warm.card} mt-6`} data-next-call={card.call.id}>
          {/* From the booked start on, the heading says only that the time has come: who has joined, whether the room is open and whether the call is paid is the countdown's to say. */}
          <h2 className="text-sm font-bold text-[#9a3412]">{card.call.startsAt.getTime() > drawn.getTime() ? "Your call starts soon" : "It is time for your call"}</h2>
          <div className="mt-3 flex items-center gap-3">
            <HostPhoto photoId={card.listed.photoId} name={card.listed.name} />
            <div className="min-w-0">
              <p className="text-xl font-extrabold">{card.listed.name}</p>
              <p className="text-sm text-[#57534e]">
                <LocalTime iso={card.listed.startsAt} /> · {card.listed.minutes} minutes
              </p>
              <p className="text-sm text-[#57534e]">
                {card.listed.payment}
                {card.listed.hosting && " · You host this call"}
              </p>
            </div>
          </div>
          {card.listed.about && (
            <div className="mt-3 text-sm">
              <CustomerDetailsLines callId={card.call.id} name={card.listed.name} about={card.listed.about} />
            </div>
          )}
          <Countdown
            callId={card.call.id}
            serverNow={drawn.toISOString()}
            opensAt={roomOpensAt(card.call).toISOString()}
            startsAt={card.call.startsAt.toISOString()}
            endsAt={card.call.endsAt.toISOString()}
            open={roomState(card.call, drawn) === "open"}
            notPaid={notPaidYet(paymentsOf.get(card.call.id) ?? [])}
          />
        </section>
      )}

      {/* Someone with no call coming, no request alive either way and nobody followed gets the welcome line and the search box (plans/69, choice C). Everyone else finds search in the top bar. */}
      {/* A request that has ended is not on the page any more, so it does not take the search box away; the line then no longer says "Welcome". */}
      {!next && followed.length === 0 && ownAsks.length === 0 && toAnswer.length === 0 && (
        <section className={`${warm.card} mt-6`} data-welcome>
          <p className="text-[#57534e]">{noCallWords(requests.length === 0)}</p>
          <SearchBox
            min={SEARCH.min}
            max={SEARCH.max}
            label="Find a host by name, handle or social media name"
            placeholder="Name or @handle"
            className="mt-4"
          />
        </section>
      )}

      {/* The requests other people sent to this person as a host (plans/38), newest first (plans/69, choice E): the list of the requests page, its first few times. */}
      {toList.length > 0 && (
        <section className="mt-6 rounded-3xl border border-[#fed7aa] bg-[#fff7ed] p-5 text-sm" data-requests-to-answer>
          <h2 className={sectionTitle}>Requests for you</h2>
          <p className="mt-1">
            You have {toList.length} {toList.length === 1 ? "request" : "requests"} for a call waiting for your answer.
          </p>
          <div className="mt-3">
            <RequestList hostId={user.id} waiting={toList} from="home" times={HOME.requestTimesShown} />
          </div>
          <p>
            <Link href="/host/requests" className={plainLink}>
              {requestTimes > HOME.requestTimesShown ? `See all ${toList.length} requests` : "The requests page"}
            </Link>
          </p>
        </section>
      )}

      {/* The calendar (plans/43): the calls of the days in view, also the ones that are over. Not for someone who has nothing on it. */}
      {/* Also for a host whose first requests wait before she has had any call, and for someone who has only sent a request or has only a dated note, on whatever day (plans/69, choice F2). */}
      {(hasCalls || toAnswer.length > 0 || ownAsks.length > 0 || hasNotes || keptTimes.length > 0) && (
        <section className={`${warm.card} mt-6`} data-calendar>
          <h2 className={sectionTitle}>Your calendar</h2>
          <div className="mt-2">
            {/* Told which call is next only while its card is shown: without the card, that call's row keeps the customer's details (choice F4). */}
            {/* Her page's address, for the same hosts as "Share your link" above: the button in the box of days that hold nothing (plans/76-empty-week-grid.md, choice E). */}
            <CallsCalendar calls={listed} asks={asks} own={ownAsks} notes={datedNotes} kept={keptTimes} serverNow={drawn.toISOString()} day={day} nextId={card?.call.id ?? null} cut={cut} shareAddress={ownProfile && ownPageOpen ? hostPageAddress(ownProfile.handle) : null} />
          </div>
        </section>
      )}

      {/* A member's unused time, one line for each host (plans/69, choice X). */}
      {memberTime.length > 0 && (
        <section className={`${warm.card} mt-6`} data-member-time>
          <h2 className={sectionTitle}>Your member time</h2>
          <ul className="mt-1 text-sm">
            {memberTime.map((line) => (
              <li key={line.handle} data-member-line={line.handle}>
                <strong>{line.name}</strong>: {timeWords(line.minutesLeft)} left until <LocalTime iso={line.monthEndsAt.toISOString()} dateOnly /> ·{" "}
                <Link href={`/h/${line.handle}`} className={plainLink}>
                  Book a time
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {followed.length > 0 && (
        <section className={`${warm.card} mt-6`} data-followed-hosts>
          <h2 className={sectionTitle}>Hosts you follow</h2>
          <ul className="mt-2">
            {shownHosts.map((host) => (
              <li key={host.hostId} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#e7e5e4] py-2 first:border-t-0" data-followed={host.available ? "available" : "not"}>
                <HostPhoto photoId={host.handle ? (photos.get(host.hostId) ?? null) : null} name={host.name} small />
                <div className="min-w-0 flex-1">
                  {host.handle ? (
                    <Link href={`/h/${host.handle}`} className="inline-flex min-h-11 items-center font-bold underline decoration-[#c2410c] underline-offset-4">
                      {host.name}
                    </Link>
                  ) : (
                    <span className="font-bold">{host.name}</span>
                  )}
                  {host.available && host.handle && (
                    <p className="text-sm font-semibold">
                      <span aria-hidden className="mr-2 inline-block h-3 w-3 rounded-full bg-green-600" />
                      Available now
                    </p>
                  )}
                </div>
                {host.available && host.handle && (
                  <Link href={`/h/${host.handle}`} className={warm.button}>
                    Call now
                  </Link>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-1 text-sm">
            <Link href="/following" className={plainLink}>
              {followed.length > shownHosts.length ? `See all ${followed.length}` : "See all"}
            </Link>
          </p>
        </section>
      )}

      {news.length > 0 && (
        <section className={`${warm.card} mt-6`} data-diary-news>
          <h2 className={sectionTitle}>News from your hosts</h2>
          <ul className="mt-2">
            {news.map((post) => {
              const picture = (pictures.get(post.postId) ?? [])[0];
              return (
                <li key={post.postId} className="border-t border-[#e7e5e4] py-4 first:border-t-0" data-news-post={post.postId}>
                  <div className="flex items-center gap-3">
                    <HostPhoto photoId={photos.get(post.hostId) ?? null} name={post.hostName} small />
                    <p className="min-w-0 text-sm">
                      <span className="font-bold">{post.hostName}</span> in {post.projectName}
                      <br />
                      <span className="text-[#57534e]">
                        <LocalTime iso={post.writtenAt.toISOString()} />
                      </span>
                    </p>
                  </div>
                  {picture && (
                    <p className="mt-3">
                      <DiaryPicture id={picture.id} width={picture.width} height={picture.height} />
                    </p>
                  )}
                  <p className="mt-3 text-[#44403c]" data-news-text>{firstLines(post.text, HOME.newsLetters)}</p>
                  <p className="text-sm">
                    <Link href={`/h/${post.handle}/project/${post.projectId}`} className={plainLink}>
                      Read the diary
                    </Link>
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Today's suggestions are made by the browser's own request, a moment after the page is there; drawing the page never writes. */}
      {suggested && !suggested.made && <MakeSuggestions key={suggested.day} />}
      {suggested && <SuggestedHosts day={suggested.day} hosts={suggested.hosts} />}

      <p className="mt-8 flex flex-wrap gap-x-6 text-sm">
        <Link href="/calls" className={plainLink}>
          Past calls
        </Link>
        <Link href="/contacts" className={plainLink}>
          People you have talked to
        </Link>
        {soonest.length === 0 && (
          <Link href="/host" className={plainLink}>
            Take calls yourself
          </Link>
        )}
      </p>
    </SitePage>
  );
}
