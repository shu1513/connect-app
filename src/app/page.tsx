import { memberSaidIn } from "@/lib/membership/member-said";
import Link from "next/link";
import { Suspense } from "react";
import { LanguageLink } from "@/components/language-link";
import { SearchBox } from "@/components/search-box";
import { AvailableNowLink, WeekBars } from "@/components/week-bars";
import { hostsToExplore } from "@/lib/profiles/search";
import { SEARCH } from "@/lib/profiles/search-rules";
import { CallPhoto } from "@/components/call-row";
import { CallsCalendar } from "@/components/calls-calendar";
import { HomeNumbers, readHomeNumbers } from "@/components/home-numbers";
import { Countdown } from "@/components/countdown";
import { CustomerDetailsLines } from "@/components/customer-details";
import { DiaryPicture } from "@/components/diary-picture";
import { HomeFeed } from "@/components/home-feed";
import { HostCard } from "@/components/host-card";
import { CustomerAccounts } from "@/components/customer-accounts";
import { HostPhoto } from "@/components/host-photo";
import { LocalTime } from "@/components/local-time";
import { RefreshEvery } from "@/components/refresh-every";
import { anyLanguageOpen, LEGAL_LINKS, SitePage } from "@/components/site-page";
import { SuggestedHosts } from "@/components/suggested-hosts";
import { MakeSuggestions } from "@/components/suggestions-watch";
import { RowLink } from "@/components/row-link";
import { warm } from "@/components/warm-ui";
import { nowSaid } from "@/lib/booking/now-said";
import { nowSlideOf } from "@/lib/booking/now-slide";
import { askingSaid, nowWaitWords } from "@/lib/booking/now-words";
import { roomOpensAt, roomState } from "@/lib/calls";
import { FOLLOW } from "@/lib/follows/rules";
import { allTimeHanded } from "@/lib/home/calendar";
import { gatherHome } from "@/lib/home/gather";
import { notPaidYet } from "@/lib/home/payment-line";
import { HOME, notHeldWords } from "@/lib/home/rules";
import { homeCalendarSaid, slotStripSaid } from "@/lib/home/home-calendar-words";
import { hostCalendarSaid } from "@/lib/home/host-calendar-words";
import { DATED_NOTES_WORDS } from "@/lib/people/dated-note-words";
import { minutesSaid, noCallWords, seeAllSaid } from "@/lib/home/home-words";
import { homeFeedSaid, postsSaid } from "@/lib/posts/post-said";
import { writeLineOnHome } from "@/lib/posts/text";
import { homeFeedFor } from "@/lib/posts/views";
import { readNotice } from "@/lib/notice";
import { BECOME_PATH } from "@/lib/profiles/become-words";
import { hostPageAddress, siteAddress } from "@/lib/profiles/host-page";
import { factsText, siteFacts } from "@/lib/profiles/found-words";
import { firstLines } from "@/lib/projects/rules";
import { switches } from "@/lib/safety/switches";
import { getSignedIn, requireUser } from "@/lib/session";
import { CallsPauseBox } from "@/components/calls-pause-box";
import { HoldBox } from "@/components/hold-box";
import { RequestList, requestBoxes, timesAskedFor } from "./host/requests/request-list";
import { moreFeedAction } from "./posts/actions";
import { WritePost } from "./h/[handle]/write-post";
import { continueMemberAction, takeBackAction } from "./bookings/[id]/actions";
import { NowWaiting } from "@/components/now-waiting";
import { memberBookSaidIn } from "@/lib/membership/book-said";
import { memberTimeSaid } from "@/lib/membership/time-said";
import { MEMBER_TIME_WORDS } from "@/lib/membership/time-sentences";
import { memberTimeIn } from "@/lib/membership/time-words";
import { SlotStrip } from "@/components/slot-strip";
import { CancelRequestLink } from "@/components/cancel-request-link";
import { weeksOfOwnAsks } from "@/lib/booking/own-ask-weeks";
import { detailsWithheld } from "@/lib/booking/details-withheld";
import { openRequestPath } from "@/lib/booking/request-onward";
import { cancelQuestion } from "@/lib/home/request-words";
import { APP_NAME } from "@/lib/home/app-name";
import { AboutPop } from "@/components/about-pop";
import { ReminderBell } from "@/components/reminder-box";
import { ReminderWords } from "@/components/reminder-words";
import { aboutLines, callLineSaid, hideSaid, messageLineSaid, seeAllRequestsSaid } from "@/lib/home/home-host-words";
import { AcceptSetup } from "@/components/accept-setup";
import { ShareLink } from "@/components/copy-link";
import { acceptNeedsOf } from "@/lib/profiles/accept-needs";
import { shareLinkSaid } from "@/lib/share-link-said";
import { waitingRowParts } from "@/lib/home/hours-grid-words";
import { reminderSaidIn } from "@/lib/people/reminder-said";
import { ReminderSaidHere } from "@/components/reminder-said";
import { RHYTHM } from "@/lib/people/rhythm";
import { doneCheckInAction, hideFollowUpAction, hideNotLatelyAction } from "./contacts/actions";
import { hideAvailableNowAction } from "./h/[handle]/wait-actions";
import { openConversationAction } from "./conversations/actions";
import { autoRefundRowLead, refundRowAnswerBy, refundRowCall, refundRowLead } from "@/lib/home/refund-row";
import { AutoRefundShown } from "@/components/auto-refund-watch";
import { autoRefundAwayAction } from "./auto-refund/actions";
import { roomBackAwayAction } from "./room-back/actions";
import { ENGLISH } from "@/lib/home/languages";
import { Marked } from "@/components/marked";
import { Sentence } from "@/components/sentence";
import { BOOKING_WORDS } from "@/lib/home/booking-words";
import { saidAgain } from "@/lib/home/said-again";
import { HomeCollect } from "./home-collect";
import { say } from "@/lib/home/say";
import { sentenceParts } from "@/lib/home/sentence-parts";
import { SUGGESTED_WORDS } from "@/lib/home/suggested-words";
import { viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";

/**
 * What a visitor sees at the front address: what Connect is, and the ways in. Under the search box stand up to six
 * hosts to look at (plans/75-easier-to-use.md, part 7): worked out anew each time, and nothing at all, not even the
 * heading, when no host fits.
 *
 * Every sentence of it is said in the reader's language (plans/171-the-app-in-your-language/02-a-customers-way.md,
 * piece 2b). Its foot has the small link "Language" under the rule of every other page's foot: only while there
 * is something to choose.
 */
async function FrontPage() {
  const focus = warm.focus;
  const language = await viewerLanguage();
  const said = words(language, "front");
  const frame = words(language, "frame");
  const search = words(language, "search");
  const languageChoice = language !== ENGLISH || (await anyLanguageOpen());
  // While the founder has stopped new requests, nobody is put forward as "Available now": a call asked for would be refused.
  const explore = await hostsToExplore(null, new Date(), { availableNow: !(await switches()).requestsOff });
  const footerLink = `inline-flex min-h-11 min-w-11 items-center justify-center underline underline-offset-2 hover:text-[#9a3412] ${focus}`;
  return (
    <div className={warm.root}>
      {/* What this site is, for a search engine and an AI reader (plans/165-found-by-google-and-ai.md, rule 19). Nobody sees it. */}
      <script type="application/ld+json" data-site-facts dangerouslySetInnerHTML={{ __html: factsText(siteFacts(siteAddress())) }} />
      {/* One line on a phone too, with the longer "Create an account" (plans/75-easier-to-use.md, choice K): closer together under 640 pixels. */}
      <header data-site-header="visitor" className="mx-auto flex max-w-[1040px] flex-wrap items-center justify-between gap-x-2.5 gap-y-0 px-4 py-3 sm:gap-4 sm:p-6">
        {/* The name gets smaller with the screen, so that the bar stays one line on a phone 360 pixels wide or wider (plans/109). */}
        <Link href="/" className={`inline-flex min-h-11 items-center text-[length:clamp(15px,4.8vw,22px)] font-extrabold whitespace-nowrap ${focus}`}>
          {APP_NAME}
        </Link>
        <nav aria-label={frame.mainNav} className="flex flex-wrap items-center gap-2.5 text-[15px] sm:gap-5">
          <Link href="/login" className={`inline-flex min-h-11 min-w-11 items-center text-[#44403c] hover:underline ${focus}`}>
            {words(language, "sign-in").signIn}
          </Link>
          <Link href="/signup" className={`inline-flex min-h-11 items-center rounded-full bg-[#1c1917] px-3 py-2.5 font-semibold whitespace-nowrap text-white hover:bg-[#44403c] sm:px-[18px] ${focus}`}>
            {frame.createAccount}
          </Link>
        </nav>
      </header>

      <main className="mx-auto max-w-[760px] px-6 pt-12 pb-10 text-center sm:pt-[72px]">
        {/* The app's mark is a picture: it does not turn in a language written from the right (plans/171-the-app-in-your-language/06-arabic-from-the-right.md, rule 2). */}
        <div aria-hidden="true" dir="ltr" className="mb-7 flex justify-center">
          <div className="size-16 rounded-full border-4 border-[#fffbf7] bg-[#fdba74]" />
          <div className="-ml-4 size-16 rounded-full border-4 border-[#fffbf7] bg-[#c2410c]" />
        </div>
        <h1 className="text-[36px] leading-[1.1] font-extrabold tracking-[-0.02em] sm:text-[52px]">{said.title}</h1>
        <p className="mx-auto mt-5 max-w-[560px] text-[19px] leading-[1.6] text-[#57534e]">
          {said.lead}
        </p>

        <SearchBox
          min={SEARCH.min}
          max={SEARCH.max}
          said={{ label: said.searchLabel, placeholder: said.searchPlaceholder, button: search.button }}
          className="mx-auto mt-9 max-w-[560px]"
          inputClassName={focus}
          describedBy="front-search-hint"
        />
        {/* Not drawn any more (the founder, 21 December 2026: less to read): the grey words in the box say it. A screen reader still hears it. */}
        <p id="front-search-hint" className="sr-only">{said.searchHint}</p>
        {explore.length > 0 && (
          <section className="mt-10 text-start" aria-labelledby="hosts-to-explore" data-hosts-to-explore>
            <h2 id="hosts-to-explore" className="text-lg font-bold">
              {search.exploreTitle}
            </h2>
            {/* Two across on a computer, one under the other on a phone (choice Z). */}
            <ul className="mt-3 grid gap-4 sm:grid-cols-2">
              {explore.map((host) => (
                <HostCard key={host.handle} host={host} short available={host.availableNow} language={language} />
              ))}
            </ul>
          </section>
        )}
        <p className="mt-10 flex flex-wrap items-center justify-center gap-2 text-[15px] text-[#57534e]">
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#c2410c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6z" />
            <path d="M9 12l2 2 4-4" />
          </svg>
          <span>{said.idLine}</span>
        </p>
      </main>

      <footer className="mx-auto flex max-w-[1040px] flex-wrap justify-center gap-x-5 px-6 pt-6 pb-12 text-sm text-[#57534e]">
        <Link href={BECOME_PATH} className={`${footerLink} font-semibold text-[#9a3412]`}>{said.becomeHost}</Link>
        {LEGAL_LINKS.map((link) => (
          <Link key={link.href} href={link.href} className={footerLink}>{frame[link.key]}</Link>
        ))}
        {/* (It reads the page's own address in the browser, as in the foot of every other page: src/components/site-page.tsx.) */}
        {languageChoice && (
          <Suspense fallback={null}>
            <LanguageLink label={frame.language} className={footerLink} />
          </Suspense>
        )}
      </footer>
    </div>
  );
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
  // The reader's language (plans/171, part 2). The page's own sentences are said in it: the search box's and
  // "Suggested hosts" (piece 2b), and the greeting, the card of the next call, "Upcoming calls", "My requests", the
  // green row and "Hosts I follow" (piece 2c, `said`), the calendar (piece 2d), and the wait of a call asked for
  // right now (piece 2j), and what only a host reads (part 3: the areas "home-host", "reminders", "host-calendar",
  // and the words of "Requests for calls"), the refund row (part 4, piece 4f) and the diary's news (part 4, piece
  // 4k: the area "diary-news", which only the website reads), and member time (part 4, piece 4c: the area
  // "member-time", `member`).
  const language = await viewerLanguage();
  const member = memberTimeSaid(language);
  const search = words(language, "search");
  const said = words(language, "home");
  const refundRowSaid = words(language, "refund");
  const small = words(language, "small");
  // The wait of a call asked for right now, in a row of "My requests" (piece 2j, the area "call-now").
  const callNow = nowSaid(language);
  const waitWords = (({ theyHave, theirTimeUp, keepOpen, row }) => ({ theyHave, theirTimeUp, keepOpen, row }))(nowWaitWords(callNow, "website"));
  // A notice travels in the address as finished English. Where it is one of this page's own sentences it is said
  // again in the reader's language: so far the two after the X on a suggested host. None of the sentences of the
  // area "home" travels as a notice. A notice another page's step sent here is shown as it came: a request taken
  // back and how a request ended are written in the reader's language before they travel (piece 2i), as a follow
  // is (piece 2f).
  // (With the request box's sentences since piece 2g: "Your request was sent." lands here after a request.)
  const again = saidAgain(
    [
      [SUGGESTED_WORDS, words(language, "suggested")],
      [BOOKING_WORDS, words(language, "booking")],
      // "The note was removed.", after "Remove" on a note of her calendar (piece 3s).
      [DATED_NOTES_WORDS, words(language, "dated-notes")],
    ],
    {},
    language,
  );
  // "Cancel request" in a row of "My requests", with the question that names the host: the request's own words.
  const cancelAsk = (hostName: string) => cancelQuestion(words(language, "request"), hostName, language);
  const carried = readNotice("/", query);
  const notice = carried === null ? null : again(carried);
  // Everything the page is made of is put together in one place, shared with the phone app (src/lib/home/gather.ts).
  const { drawn, day, cut, earnedAllTime, waitingCount, checkIns, reminders, hasReminders, lately, followUps, refundRows, autoRefundRows, roomBackRows, invitationRow, today, hasCalls, next, nextListed, upcoming, upcomingMore, upcomingMoving, urgent, listed, asks, ownAsks, ownEnded, requestChoices, datedNotes, hasNotes, keptTimes, memberTime, rowPhotos, paymentsOf, requests, toAnswer, nowForYou, followed, shownHosts, weeks, news, photos, pictures, suggested, ownProfile, hosts } = await gatherHome(user, query.day, { diary: true, followers: false, language });
  // "Follow up" is one box (the founder, 23 December 2026): the people a day after a first call, then the ones of
  // "Haven't seen lately", each with their own line. Nobody stands in it twice.
  // A host's half of this page in her language (plans/171, part 3, piece 3r): the area "home-host", and her reminders' words (the area "reminders").
  const hostSaid = words(language, "home-host");
  const remindSaid = reminderSaidIn(language);
  // Each person's line under the name, and the whole box as one sentence for a screen reader.
  const followPerson = (one: { customerId: string; name: string; photoId: string | null }, kind: "first" | "last", day: string) => ({ first: kind === "first", customerId: one.customerId, name: one.name, photoId: one.photoId, line: callLineSaid(hostSaid, kind, day, today, language), label: messageLineSaid(hostSaid, kind, one.name, day, today, language) });
  const followRow = [
    ...followUps.map((one) => followPerson(one, "first", one.callDay)),
    ...lately.filter((one) => !followUps.some((up) => up.customerId === one.customerId)).map((one) => followPerson(one, "last", one.lastDay)),
  ];
  // The card of the next call is only on the page while that call is urgent (plans/69, decision 1).
  const card = urgent && next && nextListed ? { call: next, listed: nextListed } : null;
  // "I host this call" is said only to someone whose coming calls are of both kinds (the founder, 21 December 2026:
  // less to read): a host who never books needs no reminder that she hosts.
  const bothSides = listed.some((call) => call.hosting) && listed.some((call) => !call.hosting);
  // The price of the next call is not held on the customer's card yet: nobody can enter, and the card says who waits for what.
  const notHeld = card && notPaidYet(paymentsOf.get(card.call.id) ?? []) ? notHeldWords(said, card.listed.hosting, card.listed.name, language) : null;
  // The room is open and the price is held: the box turns a light green, the colour of "go" (the founder, 6 December 2026).
  const canEnter = Boolean(card) && !notHeld && roomState(card!.call, drawn) === "open";
  // "Share my link" is for a host whose page is open to everyone. It has one place on this page: at its top, beside
  // her address (the founder, 29 December 2026; it was under her numbers from 22 December, plans/161-post-results.md, part 5).
  const ownPageOpen = ownProfile?.status === "approved" && !ownProfile.hidden;
  // A request for a call right now is answered in the box that pops out wherever she is (plans/89-available-now-everywhere.md),
  // with its countdown: the list of requests below does not show it a second time. The box is there for a host who
  // has the slide in the top bar and can switch it on; for anyone else the request stays on the list.
  const nowSlide = await nowSlideOf(user.id, user.paused);
  const toList = nowSlide && !nowSlide.locked ? toAnswer.filter(({ booking }) => booking.source !== "now") : toAnswer;
  const requestTimes = timesAskedFor(toList);
  // What she still needs before she can accept a call (plans/176-two-steps-to-start.md, part 3), for the one button at
  // the top of this page (the founder, 29 December 2026: a host who pressed "Do this later" finds it here, and not
  // only on her Hosting page). Not while a request waits on this page: its row carries the same button where
  // "Accept" would be, and the button stands on a page once. Not for a paused account, as on the Hosting page.
  const acceptNeeds = ownPageOpen && !user.paused && toList.length === 0 ? await acceptNeedsOf(user.id) : null;
  // The line over the home page's search box; none for someone new, who has never asked anyone.
  const noCall = noCallWords(said, requests.length === 0);
  // The calendar is drawn for someone who has anything on it (see below).
  const hasCalendar = hasCalls || toAnswer.length > 0 || ownAsks.length > 0 || hasNotes || hasReminders || keptTimes.length > 0;
  // The people who asked for each time on the calendar, for the box a press on that time's block opens
  // (plans/93-calendar-pop-up.md): the list of requests' own boxes, with Accept and Decline. Every request of those
  // times is in them, a call asked for right now too, so a box always holds as many people as its block says. An
  // answer given there comes back to the same days, and is said by the calendar, where she is looking.
  const asked = new Set(asks.map((ask) => ask.startsAt));
  const askBoxes = Object.fromEntries((await requestBoxes({ hostId: user.id, waiting: toAnswer.filter(({ booking }) => asked.has(booking.startsAt.toISOString())), everyone: toAnswer, from: `calendar:${day ?? ""}` })).map((one) => [one.start, one.box]));
  const saidInCalendar = query.in === "calendar" && hasCalendar;
  // The feed, "New from my hosts" (plans/103, part 2): the first ten posts and the numbers of the ones that follow.
  // Who is available now, for the cards' "Call now": the hosts the person follows, and the day's suggested hosts, whose cards can be in the feed too (part 7).
  const availableNow = [...new Set([...followed.filter((host) => host.available).map((host) => host.hostId), ...(suggested?.hosts.filter((host) => host.open.availableNow).map((host) => host.hostId) ?? [])])];
  // Asked for a person who follows nobody too: the posts of the day's suggested hosts are in it (part 7).
  // Among the videos stand the short text posts of the hosts the person follows (plans/144-text-posts-by-hosts.md, part 3).
  const feed = await homeFeedFor(user.id, drawn, new Set(availableNow), suggested?.hosts.map((host) => host.hostId) ?? []);
  // The line a host writes a post in, over the feed (plans/144, part 3; the founder, 17 December 2026): only for a
  // host who may write right now. Anyone else gets nothing here, not a closed line either.
  const writeLine = ownPageOpen && !user.paused ? await writeLineOnHome(user.id) : null;
  // Two columns from 1280 pixels wide, for a person who has something for the right one. The page is then 1248 pixels
  // wide at most, which leaves the left column, and the calendar in it, exactly the 848 pixels it had before.
  const twoColumns = followed.length > 0 || Boolean(suggested && suggested.hosts.length > 0);
  // The small week beside each of this person's own requests (plans/141): what they already have that week.
  const ownWeeks = await weeksOfOwnAsks(user.id, ownAsks.filter((ask) => !ask.answerBy).map((ask) => ask.startsAt));
  // A call this person asked for right now waits for its answer: its row asks the server by itself, and nothing else reloads the page meanwhile.
  const nowWaits = ownAsks.some((ask) => ask.answerBy);
  // The waiting requests whose details are held back (plans/143, rule C1): the host is paused or closed, or there is a
  // block between the two. Such a request keeps the row it had: "Cancel request", and no "Pending" or "Open".
  const heldBack = new Set<string>();
  for (const { booking } of requests) if (ownAsks.some((ask) => ask.id === booking.id && ask.stage === "waiting") && (await detailsWithheld(user, booking))) heldBack.add(booking.id);
  // A time a host set aside for this person is a row of its own near the top (the founder, 24 December 2026): it is
  // her offer, not a request of his. What is left under "Your requests" are the times a host proposed in place of one.
  const setAside = requestChoices.filter((choice) => choice.kind === "kept" && choice.startsAt !== null);
  const proposedChoices = requestChoices.filter((choice) => !setAside.includes(choice));
  const sectionTitle = "text-lg font-bold";
  const plainLink = "inline-flex min-h-11 items-center underline underline-offset-2";

  return (
    // Up to 896 pixels wide on a computer (plans/75-easier-to-use.md, choice N): seven days of the calendar side by side need the room.
    <SitePage home className={`mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-12 ${twoColumns ? "xl:max-w-[1248px]" : ""}`}>
      {/* Her reminders' words, said once for the parts of this page that run in the browser: the box "Reminder" on her calendar (plans/171, part 3, piece 3r). Only a host's page carries them: a customer's page holds no word of a reminder. */}
      <RemindersSaid said={ownProfile ? remindSaid : null}>
      {/*
        Who is available, which room is open, a call that has become urgent and a follow that comes by itself after
        a call all appear without a reload: the page asks the server again every minute while it is in front (and
        every few seconds while the card of the next call waits for the hold on the customer's card).
      */}
      {/*
        Not while a call asked for right now waits for its answer (plans/141): that row asks by itself every two
        seconds and takes the person into the call. A reload of the page in between could take the row away in the
        moment the host accepts, before the row has seen it. When the wait is over the row reloads the page itself.
      */}
      {!nowWaits && <RefreshEvery seconds={notHeld ? HOME.notHeldRefreshSeconds : FOLLOW.refreshSeconds} />}
      {/* The greeting is in the top bar, on every page (plans/89-available-now-everywhere.md). This page's own heading is for a screen reader. */}
      <h1 className="sr-only">{words(language, "frame").home}</h1>

      {/*
        Two columns on a wide screen (plans/103-new-videos-as-posts.md, part 2): everything of today and the feed in the
        wide one, "Hosts I follow" and "Suggested hosts" on the right. In the page itself the right column stands
        before the feed, so on a narrow screen it is read before the feed, which has no quick end.
        (The lines inside the three parts keep the indentation they had before the columns.)
      */}
      <div className={twoColumns ? "xl:grid xl:grid-cols-[minmax(0,1fr)_20rem] xl:grid-rows-[auto_1fr] xl:items-start xl:gap-x-8" : undefined} data-home-columns={twoColumns ? "two" : "one"}>
      <div className="min-w-0 xl:col-start-1 xl:row-start-1" data-home-main>

      {/* "Hosting" is the top bar's word (the area "frame") and "Available hours" the title of her hours (the area "hours"): each stands once. */}
      {hosts && (
        <nav aria-label={words(language, "frame").hosting} className="mt-2 text-sm" data-host-shortcuts>
          <p className="flex flex-wrap items-center gap-x-5">
            <span className="font-bold text-[#9a3412]">{words(language, "frame").hosting}</span>
            <Link href="/host/calendar" className={plainLink}>
              {words(language, "hours").title}
            </Link>
            <Link href="/host#paid" className={plainLink}>
              {hostSaid.earnings}
            </Link>
            <Link href="/host" className={plainLink}>
              {hostSaid.settings}
            </Link>
            {/* No "Your page" here any more (29 December 2026): her address stands under this row, written out, and is the way to her page. */}
          </p>
        </nav>
      )}

      {user.paused && (
        <p className="mt-6 rounded border border-red-600 p-3 text-sm">
          <Marked
            sentence={said.paused}
            marks={{
              why: (text) => (
                <Link href="/paused" className="underline underline-offset-2">
                  {text}
                </Link>
              ),
            }}
          />
        </p>
      )}

      {/* Paused for missed calls (plans/99-host-misses-calls.md): the first thing she reads when she next opens Connect. */}
      {ownProfile && !user.paused && <CallsPauseBox hostId={user.id} from="home" />}
      {ownProfile && !user.paused && <HoldBox hostId={user.id} />}

      {/* The one button for what she still needs to accept a call, by the name it has at the top of her Hosting page. A press that is refused, and the way back from the check, lead to that page, which says how things stand. */}
      {acceptNeeds && acceptNeeds.button !== null && (
        <div className="mt-5" data-home-accept={acceptNeeds.button}>
          <AcceptSetup needs={acceptNeeds} from="host" owner={user.id} label={acceptNeeds.button === "both" ? words(language, "hosting").three.accept : undefined} />
        </div>
      )}
      {/* Her page's address with "Share my link" beside it, as at the top of her Hosting page (the founder, 29 December 2026: before everything else, and no button alone in a box). The address in full, and the link leads to that very address (plans/70, choice M). It was under her numbers from 22 to 29 December 2026 (plans/161-post-results.md, part 5). */}
      {ownProfile && ownPageOpen && (
        <p className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2" data-home-share>
          <Link href={hostPageAddress(ownProfile.handle)} className="underline underline-offset-2" data-home-address>
            {hostPageAddress(ownProfile.handle).replace(/^https?:\/\//, "")}
          </Link>
          <ShareLink address={hostPageAddress(ownProfile.handle)} said={await shareLinkSaid()} />
        </p>
      )}

      {notice && !saidInCalendar && (
        <p role="status" className="mt-6 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      {card && (
        // On a wide screen the card has two columns, the person on the left and the countdown with its button on the
        // right; on a narrow one the countdown is under the person (the founder, 7 December 2026: the card was too tall).
        <section className={`${canEnter ? warm.go : roomState(card.call, drawn) === "open" ? warm.available : warm.card} mt-6 md:flex md:gap-6`} data-next-call={card.call.id}>
          <div className="min-w-0 md:flex-1">
            {/* From the booked start on, the heading says only that the time has come: who has joined, whether the room is open and whether the price is held on the card is the countdown's to say. */}
            <h2 className={`text-sm font-bold ${canEnter ? "text-[#166534]" : "text-[#9a3412]"}`}>{card.call.startsAt.getTime() > drawn.getTime() ? said.startsSoon : said.timeHasCome}</h2>
            <div className="mt-3 flex items-center gap-3">
              <CallPhoto call={card.listed} big />
              <div className="min-w-0">
                <p className="text-xl font-extrabold">{card.listed.name}</p>
                <CustomerAccounts accounts={card.listed.accounts} />
                <p className="text-sm text-[#57534e]">
                  <LocalTime iso={card.listed.startsAt} /> · {card.listed.noLength ?? minutesSaid(said, card.listed.minutes, language)}
                </p>
                <p className="text-sm text-[#57534e]">
                  {card.listed.payment}
                  {card.listed.hosting && bothSides && ` · ${said.hosting}`}
                </p>
              </div>
            </div>
            {/* What a host is told about her customer, in her language: the words of "Requests for calls" and of her notes, which the frame around all pages hands to this part. */}
            {card.listed.about && (
              <div className="mt-3 text-sm">
                <CustomerDetailsLines callId={card.call.id} name={card.listed.name} about={card.listed.about} photoId={card.listed.photoId} page />
              </div>
            )}
          </div>
          <Countdown
            callId={card.call.id}
            serverNow={drawn.toISOString()}
            opensAt={roomOpensAt(card.call).toISOString()}
            startsAt={card.call.startsAt.toISOString()}
            endsAt={card.call.endsAt.toISOString()}
            open={roomState(card.call, drawn) === "open"}
            notHeld={notHeld}
            // Only the sentences the countdown says travel to the browser with it.
            said={{ checking: said.checking, roomOpen: said.roomOpen, startsIn: said.startsIn, startWas: said.startWas, startsNow: said.startsNow, enterRoom: said.enterRoom, canEnter: said.canEnter, inClock: said.inClock, opensBefore: said.opensBefore, openCall: said.openCall }}
            small={small}
          />
        </section>
      )}

      {/* "Maya Brooks personally invited you to become a member" (plans/195-invite-with-a-message.md; the founder,
          30 December 2026: a row on Home, "after the customer's immediate calls"): their newest open invitation to a
          host's membership, until it is answered or runs out. Its one button opens the invitation on her page, with
          what she wrote, the amount and the time, and "Accept" and "Decline" (the founder: the row "should instead
          lead the customer to the invitation, because the customer needs to see more details before deciding"). */}
      {invitationRow && (
        <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-[#e7e5e4] bg-white py-2 ps-4 pe-3 text-sm text-[#1c1917]" data-invitation-row={invitationRow.inviteId}>
          <HostPhoto photoId={invitationRow.photoId} name={invitationRow.hostName} small />
          <span className="min-w-0 flex-1 basis-52 font-bold [overflow-wrap:anywhere]">{memberSaidIn(language).inviteTitle(invitationRow.hostName)}</span>
          <Link href={`/@${invitationRow.handle}`} className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-[#1c1917] px-4 text-sm font-semibold text-white" data-invitation-open>
            {memberSaidIn(language).seeInvitation}
          </Link>
        </div>
      )}

      {/*
        "Check in with Sam" (plans/158-check-in.md): her reminders whose day has come, the oldest first, over everything
        of the day but the card of a call that is about to start. The words open Sam's box with her notes; "Done" takes
        the reminder away. A row stays until then. No sentence about what a reminder is. A reminder can also carry
        words of her own and several people (plans/159-reminders-on-the-calendar.md): what the row then says is in
        `ReminderWords`.
      */}
      {/*
        "Maya Chen is available now" (plans/160-available-now-in-my-hours.md): a host this person marked hours for
        with "Notify me" is available now, inside those hours, and he could call her at this moment. The whole row
        leads to her page, where "Call now" is, and ends in the small arrow of such rows. It comes and goes with her
        switch; its "×" puts it away until she switches on again (the founder, 24 December 2026).
      */}
      {nowForYou.length > 0 && (
        <ul className="mt-6 space-y-2" data-available-for-you>
          {nowForYou.map((host) => (
            <li key={host.hostId} className="flex items-center rounded-2xl border border-[#86efac] bg-[#dcfce7] text-sm">
              <Link href={`/@${host.handle}`} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 py-2 ps-4 font-bold" data-available-for-you-host={host.handle}>
                <HostPhoto photoId={photos.get(host.hostId) ?? null} name={host.name} small />
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{say(said.availableNow, { name: host.name }, language)}</span>
                {/* The small arrow of every row that is pressed whole (the founder, 24 December 2026: "is this clickable?"). Decoration: the link is read by its words. It points the way the page is read (plans/171, part 6, rule 3), here and on the three drawn ones below. */}
                <span aria-hidden className="shrink-0 text-2xl leading-none font-normal text-[#57534e]" data-available-for-you-arrow>
                  ›
                </span>
              </Link>
              {/* "×" puts the row away until she switches on again (rule 5). Beside the link, never inside it. None when there is no stretch of hers to remember: it would do nothing. */}
              {host.canHide ? (
                <form action={hideAvailableNowAction} className="shrink-0">
                  <input type="hidden" name="handle" value={host.handle} />
                  <button type="submit" aria-label={say(said.hideAvailableNow, { name: host.name }, language)} className="flex size-11 items-center justify-center text-lg leading-none text-[#57534e] hover:text-[#1c1917]" data-available-for-you-hide>
                    ×
                  </button>
                </form>
              ) : (
                <span className="w-3 shrink-0" />
              )}
            </li>
          ))}
        </ul>
      )}

      {/* "Jordan Lee set aside Dec 29, 4:00 PM just for you" (the founder, 24 December 2026): a time a host keeps for
          this person, one row for each, pressed whole, the way to the page that books it. Right under "available now":
          both are a host's offer to him. White with a small calendar, like the row of people who wait for a time:
          green is for "available now". */}
      {setAside.map((kept, at) => (
        <Link
          key={kept.id}
          href={kept.href}
          className={`${at === 0 ? "mt-6" : "mt-2"} flex min-h-12 items-center gap-3 rounded-2xl border border-[#e7e5e4] bg-white px-4 py-2 text-sm text-[#1c1917] hover:bg-[#fafaf9]`}
          data-set-aside={kept.id}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#c2410c" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
            <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
            <path d="M3.5 10h17M8 3v4M16 3v4" />
          </svg>
          <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
            {/* One sentence in parts: her name in bold, and the moment written by the reader's own browser. */}
            <Sentence parts={sentenceParts(said.setAside, { name: kept.name }, { when: kept.startsAt! }, language)} />
          </span>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#a8a29e" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 rtl:-scale-x-100">
            <path d="M6 3l5 5-5 5" />
          </svg>
        </Link>
      ))}

      {/* "Maya Chen has new openings" (plans/191-members-when-dates-are-taken-off.md, rule 3; the
          founder, 29 December 2026): a membership paused because her hours had no room can be resumed this minute.
          Under the time a host set aside: both are a host's offer to him. Pressed whole, or at "Resume", it opens the
          membership's page, where he resumes; the small "×" puts it away. */}
      {roomBackRows.map((row, at) => (
        <div
          key={row.membershipId}
          className={`${at === 0 ? "mt-6" : "mt-2"} relative flex min-h-12 items-center gap-2 rounded-2xl border border-[#e7e5e4] bg-white py-1 ps-4 pe-3 text-sm text-[#1c1917] hover:bg-[#fafaf9]`}
          data-room-back={row.membershipId}
        >
          {/* The link is the whole row (its "after" covers it); the "×" lies over it. */}
          <Link href={`/memberships/${row.membershipId}`} className="min-w-0 flex-1 py-1 [overflow-wrap:anywhere] after:absolute after:inset-0 after:rounded-2xl">
            <Sentence parts={sentenceParts(said.roomBack, { name: row.name }, {}, language)} />
          </Link>
          <form action={roomBackAwayAction} className="relative z-10 shrink-0">
            <input type="hidden" name="membershipId" value={row.membershipId} />
            <button type="submit" aria-label={said.roomBackAway} className="flex size-11 items-center justify-center text-lg leading-none text-[#a8a29e] hover:text-[#57534e]" data-room-back-away>
              ×
            </button>
          </form>
          <span className="shrink-0 rounded-full bg-[#1c1917] px-4 py-2 text-sm font-semibold text-white" aria-hidden="true" data-room-back-resume>
            {said.roomBackResume}
          </span>
        </div>
      ))}

      {checkIns.length > 0 && (
        <ul className="mt-6 space-y-2" data-check-ins>
          {checkIns.map((one) => (
            <li key={one.id} className="flex items-center gap-3 rounded-2xl border border-[#fde047] bg-[#fef9c3] px-4 text-sm" data-check-in-due={one.id}>
              {/* The bell her calendar marks a reminder with (the founder, 23 December 2026): the row says at a glance what it is. Decoration only: it is not read out. */}
              <span className="shrink-0 text-[#713f12]" data-check-in-bell>
                <ReminderBell size={18} />
              </span>
              <ReminderWords reminder={one} said={remindSaid} />
              <form action={doneCheckInAction} className="shrink-0">
                <input type="hidden" name="id" value={one.id} />
                <button type="submit" className={plainLink}>
                  {remindSaid.done}
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}

      {/* Someone with no call coming, no request alive either way and nobody followed gets the search box (plans/69, choice C). Everyone else finds search in the top bar. */}
      {/* Someone new gets the box alone, with no line over it (the founder, 2026-12-11). A request that has ended is not on the page any more, so it does not take the search box away; a line over the box then says no call is coming. */}
      {!next && followed.length === 0 && ownAsks.length === 0 && toAnswer.length === 0 && requestChoices.length === 0 && (
        <section className={`${warm.card} mt-6`} data-welcome>
          {noCall && <p className="text-[#57534e]">{noCall}</p>}
          <SearchBox min={SEARCH.min} max={SEARCH.max} said={{ label: said.searchLabel, placeholder: search.placeholder, button: search.button }} className={noCall ? "mt-4" : ""} />
        </section>
      )}

      {/* The requests other people sent to this person as a host (plans/38), newest first (plans/69, choice E): the list of the requests page, its first few times. */}
      {toList.length > 0 && (
        <section className="mt-6 rounded-3xl border border-[#fed7aa] bg-[#fff7ed] p-5 text-sm" data-requests-to-answer>
          <h2 className={sectionTitle}>{hostSaid.requests}</h2>
          {/* No sentence that counts them (plans/143, rule B): the requests, each with its three buttons, are right under the heading. */}
          {/* Nor a row for times a customer proposed for a booked call (rule A): that is on the call, under "Upcoming calls". */}
          {/* The list of "Requests for calls" draws the rows, in the language of the host who looks. */}
          <div className="mt-3">
            <RequestList hostId={user.id} waiting={toList} everyone={toAnswer} from="home" times={HOME.requestTimesShown} />
          </div>
          {/* Only when there are more than are shown here (the founder, 21 December 2026: less to read). The whole list is also reached from Hosting. */}
          {requestTimes > HOME.requestTimesShown && (
            <p>
              <Link href="/host/requests" className={plainLink}>
                {seeAllRequestsSaid(hostSaid, toList.length, language)}
              </Link>
            </p>
          )}
        </section>
      )}

      {/* "Sam asked for a refund" (the founder, 24 December 2026): one row for each refund request she can answer right
          now, pressed whole, the way to the request on the call's page. Right under "Requests for me" and above the
          people who wait for a time: it is about money, and it has a time to answer by. White, like that row: orange is
          for booking requests. A small orange "!" stands before it (the founder): this one waits for her. It stays after that time for as long as she can still refund or say no (the founder);
          only the second line goes. Whatever her page's state: a past call's request can be all she has left to host. */}
      {refundRows.map((row, at) => (
        <Link
          key={row.callId}
          href={`/calls/${row.callId}/results#refund`}
          className={`${at === 0 ? "mt-6" : "mt-2"} flex min-h-12 items-center gap-3 rounded-2xl border border-[#e7e5e4] bg-white px-4 py-2 text-sm text-[#1c1917] hover:bg-[#fafaf9]`}
          data-refund-row={row.callId}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#c2410c" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7.5v5.5M12 16.5h.01" />
          </svg>
          <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
            <span className="block">
              {/* Each sentence whole, in the reader's language; the browser writes the day (without its year) and the time. */}
              <strong>{refundRowLead(row.name, refundRowSaid, language)}</strong> ·{" "}
              {refundRowCall(row.startsAt, refundRowSaid, language).map((part, place) => (typeof part === "string" ? part : "time" in part ? <LocalTime key={place} iso={part.time} dayOnly /> : part.bold))}
            </span>
            {row.answerBy && (
              <span className="block text-[#57534e]" data-refund-row-by>
                <Sentence parts={refundRowAnswerBy(row.answerBy, words(language, "host-requests"), language)} />
              </span>
            )}
          </span>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#a8a29e" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 rtl:-scale-x-100">
            <path d="M6 3l5 5-5 5" />
          </svg>
        </Link>
      ))}

      {/* "Sam requested and got an automatic refund · Dec 24 call" (plans/177-automatic-refund-row-and-my-calls.md, part 1;
          the founder's words, 25 December 2026): a notice for each refund request about her calls that the app answered by
          itself. After the rows that wait for her, white, with no orange "!": nothing waits for her here. Pressed whole, it
          opens the call's page at the notice; the small "×" before the arrow puts it away. "automatic refund" is always in
          sight: the words wrap and are never cut short. Shown on two looks at her home page at most (`AutoRefundShown`
          tells the server of a look; drawing the page counts nothing). */}
      {autoRefundRows.map((row, at) => (
        <div
          key={row.callId}
          className={`${at === 0 && refundRows.length === 0 ? "mt-6" : "mt-2"} relative flex min-h-12 items-center gap-1 rounded-2xl border border-[#e7e5e4] bg-white py-1 ps-4 pe-4 text-sm text-[#1c1917] hover:bg-[#fafaf9]`}
          data-auto-refund-row={row.callId}
        >
          {/* The link is the whole row (its "after" covers it); the "×" lies over it. */}
          <Link href={`/calls/${row.callId}/results#refund`} className="min-w-0 flex-1 py-1 [overflow-wrap:anywhere] after:absolute after:inset-0 after:rounded-2xl">
            <strong>{autoRefundRowLead(row.name, refundRowSaid, language)}</strong> ·{" "}
            {refundRowCall(row.startsAt, refundRowSaid, language).map((part, place) => (typeof part === "string" ? part : "time" in part ? <LocalTime key={place} iso={part.time} dayOnly /> : part.bold))}
          </Link>
          <form action={autoRefundAwayAction} className="relative z-10 shrink-0">
            <input type="hidden" name="callId" value={row.callId} />
            <button type="submit" aria-label={refundRowSaid.rowAutoAway} className="flex size-11 items-center justify-center text-lg leading-none text-[#a8a29e] hover:text-[#57534e]" data-auto-refund-away>
              ×
            </button>
          </form>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#a8a29e" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 rtl:-scale-x-100">
            <path d="M6 3l5 5-5 5" />
          </svg>
        </div>
      ))}
      {autoRefundRows.length > 0 && <AutoRefundShown callIds={autoRefundRows.map((row) => row.callId)} />}

      {/* How many people asked to be told when she has a time open, and the way to the hours they marked (plans/149). Never a "0".
          Out of the top since 22 December 2026 (plans/161-post-results.md, part 5), and there also when she has no calendar yet.
          Right under "Requests for me" (the founder, 24 December 2026): both are people who want a time with her, and
          both wait for her to act; the calls that are settled come after. With no request it stands where they would.
          A row of its own since 24 December 2026 (the founder: as plain text it was "easy to miss"; his choice among three
          looks): white, a small calendar, the count in bold, and the small arrow of a row that is pressed whole. Not orange,
          yellow or green: those are requests, reminders and "available now". */}
      {hosts && waitingCount > 0 && (
        <Link
          href="/host/calendar?waiting=1"
          className="mt-6 flex min-h-12 items-center gap-3 rounded-2xl border border-[#e7e5e4] bg-white px-4 py-2 text-sm text-[#1c1917] hover:bg-[#fafaf9]"
          data-waiting-count={waitingCount}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#c2410c" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
            <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
            <path d="M3.5 10h17M8 3v4M16 3v4" />
          </svg>
          <span className="min-w-0 flex-1" data-waiting-words>
            {/* One sentence of the area "hours-grid", with the count marked for bold wherever her language puts it (plans/171, part 3, pieces 3m and 3r). */}
            <Sentence parts={waitingRowParts(words(language, "hours-grid"), waitingCount, language)} />
          </span>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#a8a29e" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 rtl:-scale-x-100">
            <path d="M6 3l5 5-5 5" />
          </svg>
        </Link>
      )}

      {/* The calls still to come (plans/141; the founder, 16 December 2026): the soonest few, wherever the calendar is looking. An accepted request moves here from "My requests". */}
      {/* A call the other person proposed to move says so, with the way to the times (plans/143, rule A). Such a call is shown also when it is later than the soonest few. */}
      {upcoming.length + upcomingMoving.length > 0 && (
        <section className={`${warm.card} mt-6`} data-upcoming-calls>
          <h2 className={sectionTitle}>{said.upcoming}</h2>
          <ul className="mt-2">
            {[...upcoming, ...upcomingMoving].map((call) => (
              <li key={call.id} className={`${warm.row} flex items-center gap-3 border-t border-[#e7e5e4] py-3 first:border-t-0`} data-upcoming-call={call.id}>
                <HostPhoto photoId={call.photoId} name={call.name} small />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="text-base font-bold">{call.name}</p>
                  <p>
                    {/* A call now that is paid for afterwards has no booked end (plans/85): only its start. */}
                    <LocalTime iso={call.startsAt} minutes={call.openEnded ? undefined : call.minutes} />
                  </p>
                  {call.hosting && bothSides && <p className="text-[#57534e]">{said.hosting}</p>}
                  {call.move && (
                    // The sentence itself is the link to the times (the founder, 17 December 2026): no "See the times" beside it.
                    <p data-call-move={call.move.id}>
                      <Link href={call.move.href} className={plainLink}>
                        {say(said.asksToMove, { name: call.move.name }, language)}
                      </Link>
                    </p>
                  )}
                </div>
                <RowLink href={`/calls/${call.id}`} label={say(said.openNamed, { name: call.name }, language)} />
              </li>
            ))}
          </ul>
          {upcomingMore && <p className="mt-2 text-sm text-[#57534e]">{said.moreCalls}</p>}
        </section>
      )}

      {/* The requests this person sent (plans/141): what can be done with each is right here. First the ones still alive, by the time asked for; then the ones that got a "no" in the last 24 hours. */}
      {(ownAsks.length > 0 || ownEnded.length > 0 || proposedChoices.length > 0) && (
        <section className={`${warm.card} mt-6`} data-own-requests>
          <h2 className={sectionTitle}>{said.requests}</h2>
          <ul className="mt-2">
            {/* On top: what waits for this person's own choice (plans/142, rule C): times a host proposed in place of a request. (A time a host set aside is a row of its own, near the top.) */}
            {proposedChoices.map((choice) => (
              <li key={choice.id} className="flex items-center gap-3 border-t border-[#e7e5e4] py-3 first:border-t-0" data-waiting-choice={choice.id}>
                <HostPhoto photoId={rowPhotos.get(choice.id) ?? null} name={choice.name} small />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="text-base font-bold">{choice.name}</p>
                  {choice.invited ? (
                    // An invitation after a request that ended (plans/155): it stands in place of no time.
                    <p>{words(language, "invite").homeLine}</p>
                  ) : choice.askedAt ? (
                    // The row names the time the host cannot do, with its hour (plans/143, rule C3): one sentence with
                    // the moment in it, which the reader's own browser writes.
                    <p>
                      <Sentence parts={sentenceParts(said.cannotDo, {}, { when: choice.askedAt }, language)} />
                    </p>
                  ) : (
                    <p>{said.proposed}</p>
                  )}
                </div>
                <Link href={choice.href} className={`${plainLink} shrink-0`}>
                  {choice.invited ? words(language, "move-call").theirsChoose : said.proposedOther}
                </Link>
              </li>
            ))}
            {[...ownAsks]
              .sort((a, b) => (a.startsAt < b.startsAt ? -1 : a.startsAt > b.startsAt ? 1 : 0))
              .map((ask) => (
                <li key={ask.id} className={`${ask.stage === "waiting" && !ask.answerBy && !heldBack.has(ask.id) ? `${warm.row} ` : ""}flex items-center gap-3 border-t border-[#e7e5e4] py-3 first:border-t-0`} data-own-request={ask.id}>
                  <HostPhoto photoId={rowPhotos.get(ask.id) ?? null} name={ask.name} small />
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="text-base font-bold">{ask.name}</p>
                    {/* A call asked for right now: who is being asked and the countdown, and the way into the call when the host accepts. Any other request: its day and time. */}
                    {ask.answerBy ? (
                      <NowWaiting plain bookingId={ask.id} respondBy={ask.answerBy} words={{ asking: askingSaid(callNow, ask.name), ...waitWords }} language={language} />
                    ) : (
                      <p>
                        <LocalTime iso={ask.startsAt} />
                        {/* A request that waits for the host's answer says so after its time (plans/143, rule C2; the founder, 17 December 2026). */}
                        {ask.stage === "waiting" && !heldBack.has(ask.id) && ` · ${said.pending}`}
                      </p>
                    )}
                    {/* The two rare other standings say what is to do. */}
                    {ask.stage === "card" && <p className="text-[#57534e]">{said.cardNotSaved}</p>}
                    {/* A member's booking whose month is being paid (with "Finish booking" below): the areas "member-time" and "member-book". */}
                    {ask.stage === "paying" && <p className="text-[#57534e]">{member.words.homePaying}</p>}
                  </div>
                  {ask.stage === "waiting" && !ask.answerBy && !heldBack.has(ask.id) ? (
                    // The whole row opens it, as a call's row does (plans/143, rule C1; the founder, 23 December 2026): the request's page shows it, and "Cancel request" is there.
                    <RowLink href={openRequestPath(ask.id)} label={say(said.openNamed, { name: ask.name }, language)} />
                  ) : ask.stage === "waiting" ? (
                    // A call asked for right now keeps "Cancel request" on its row: in its two minutes there is no time to open anything.
                    // So does a request whose details are held back (plans/143, rule C1): its page would not show it.
                    <form action={takeBackAction} className="shrink-0">
                      <input type="hidden" name="id" value={ask.id} />
                      <input type="hidden" name="from" value="home" />
                      {/* Small grey text, not a button, and a question first (the founder, 16 December 2026). */}
                      {/* "Cancel request" and its question are the request's own words (plans/171, piece 2i; the area "request"). */}
                      <CancelRequestLink label={cancelAsk(ask.name).label} sure={cancelAsk(ask.name)} />
                    </form>
                  ) : ask.stage === "card" ? (
                    // The card step is on the request's old page, which Stripe leads back to as well.
                    <Link href={`/bookings/${ask.id}`} className={`${plainLink} shrink-0`}>
                      {said.finishCard}
                    </Link>
                  ) : (
                    <form action={continueMemberAction} className="shrink-0">
                      <input type="hidden" name="id" value={ask.id} />
                      <input type="hidden" name="from" value="home" />
                      <button type="submit" className={plainLink}>
                        {memberBookSaidIn(language).finish}
                      </button>
                    </form>
                  )}
                  {/* Only where there is room beside the request, as on a host's list of requests: on a phone the row would only get taller. Not for a call asked for right now. */}
                  {ownWeeks && !ask.answerBy && (
                    <div className="hidden w-56 shrink-0 border-s border-[#e7e5e4] ps-4 md:block">
                      <SlotStrip start={ask.startsAt} ends={[ask.endsAt]} taken={ownWeeks(ask.startsAt)} said={slotStripSaid(language, words(language, "home-calendar"))} />
                    </div>
                  )}
                </li>
              ))}
            {ownEnded.map((ended) => (
              <li key={ended.id} className="flex items-center gap-3 border-t border-[#e7e5e4] py-3 first:border-t-0" data-own-ended={ended.id}>
                <HostPhoto photoId={rowPhotos.get(ended.id) ?? null} name={ended.name} small />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="text-base font-bold">{ended.name}</p>
                  <p>
                    <LocalTime iso={ended.startsAt} />
                  </p>
                  <p className="text-[#57534e]">{ended.words}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* The calendar (plans/43): the calls of the days in view, also the ones that are over. Not for someone who has nothing on it. */}
      {/* Also for a host whose first requests wait before she has had any call, and for someone who has only sent a request or has only a dated note, on whatever day (plans/69, choice F2). */}
      {hasCalendar && (
        <section className={`${warm.card} mt-6`} data-calendar>
          <h2 className={sectionTitle}>{said.calendar}</h2>
          {/* The calendar's own sentences, in the reader's language (plans/171, piece 2d), and what only a host reads on it (`host`, piece 3s). */}
          <div className="mt-2">
            {/* Told which call is next only while its card is shown: without the card, that call's row keeps the customer's details (choice F4). */}
            {/* A host with a page to share reads only "Nothing booked this week" in the box of days that hold nothing: her one "Share my link" is at the top of the page. Anyone else keeps "Find a host". */}
            {/* The line over the days adds each money by itself (plans/182, part 12): `currency` is the money of her price today, which stands first of two, and "All time" comes already written where she earned in two. */}
            <CallsCalendar said={homeCalendarSaid(language, words(language, "home-calendar"), said, search)} host={hostCalendarSaid(words(language, "host-calendar"), words(language, "cards"))} calls={listed.map((call) => ({ ...call, sayHosting: bothSides }))} asks={asks} askBoxes={askBoxes} notice={saidInCalendar ? notice : null} noticeKey={typeof query.n === "string" ? query.n : null} own={ownAsks} notes={datedNotes} reminders={reminders} remind={ownProfile ? { hostId: user.id } : null} kept={keptTimes} serverNow={drawn.toISOString()} day={day} nextId={card?.call.id ?? null} callComing={next !== null} cut={cut} {...allTimeHanded(earnedAllTime)} {...(ownProfile && ownProfile.priceCurrency !== "usd" ? { currency: ownProfile.priceCurrency } : {})} findHost={!(ownProfile && ownPageOpen)} />
          </div>
        </section>
      )}

      {/*
        "Collect earnings", right after her calendar (plans/186-collect-on-home.md; the founder, 28 December 2026): a
        box that is there only while a press would be accepted, and right after a press made here says what it did.
        The page does not wait for it (it reads her earnings, and for some hosts asks Stripe).
      */}
      {/* For everyone with a host profile, also one with no call or request on this page: her earnings are hers to collect. */}
      {ownProfile && (
        <Suspense fallback={null}>
          <HomeCollect hostId={user.id} now={drawn} collectedId={typeof query.collected === "string" ? query.collected : null} language={language} />
        </Suspense>
      )}

      {/*
        "Follow up" (plans/168-follow-up.md), one box since 23 December 2026 (the founder): first up to three people a
        day or more after their FIRST call with her who have not booked again, then up to three of "Haven't seen
        lately" (plans/158-check-in.md, part B: past customers with no call coming who have not called for longer
        than their own rhythm). Each keeps their own line, "First call …" or "Last call …". A person's box is one
        button that opens her conversation with him; the small grey "×" takes him off (a first-call person for good,
        the other until his next call). The "i" beside the title says in two lines who is here. Never a count, and no
        box at all when nobody qualifies. It stands directly under the calendar: her calls come first, a hint after.
      */}
      {followRow.length > 0 && (
        <section className={`${warm.card} mt-6`} data-follow-up>
          {/* (Positioned: the little box of the "i" hangs under this row, over the people, and greys out nothing.) */}
          <div className="relative flex items-center gap-1">
            <h2 className={sectionTitle}>{hostSaid.followUp}</h2>
            <AboutPop label={hostSaid.aboutLabel} lead={hostSaid.aboutLead} lines={aboutLines(hostSaid, RHYTHM.fallbackDays, language)} close={words(language, "home-calendar").close} />
          </div>
          <ul className="mt-3 grid grid-cols-3 gap-2">
            {followRow.map((one) => (
              <li key={one.customerId} className="relative min-w-0" {...(one.first ? { "data-follow-up-person": one.customerId } : { "data-not-lately-person": one.customerId })}>
                <form action={openConversationAction}>
                  <input type="hidden" name="customerId" value={one.customerId} />
                  <input type="hidden" name="back" value="/" />
                  <button type="submit" aria-label={one.label} className="flex w-full flex-col items-center gap-1 rounded-2xl border border-[#e7e5e4] px-2 pt-11 pb-3 text-center text-sm hover:bg-[#fafaf9] sm:pt-4">
                    <HostPhoto photoId={one.photoId} name={one.name} />
                    <span className="max-w-full font-bold break-words">{one.name}</span>
                    <span className="text-[#57534e]">{one.line}</span>
                    {/* Looks like the "Message" button of the People list; the whole box is the button. In a narrow box it takes the box's width, and its word never breaks. */}
                    <span className="mt-1 w-full rounded border border-neutral-500 px-1 py-1.5 text-[13px] whitespace-nowrap sm:w-auto sm:px-3 sm:text-sm" {...(one.first ? { "data-follow-up-message": true } : { "data-not-lately-message": true })}>
                      {hostSaid.message}
                    </span>
                  </button>
                </form>
                {/* On a narrow screen the photo stands under the "×", never beside it: a finger on the photo cannot press it. */}
                <form action={one.first ? hideFollowUpAction : hideNotLatelyAction} className="absolute top-0 end-0">
                  <input type="hidden" name="customerId" value={one.customerId} />
                  <button type="submit" aria-label={hideSaid(hostSaid, one.name, language)} className="flex size-11 items-start justify-end pt-1 pe-2 text-lg leading-none text-[#a8a29e] hover:text-[#57534e]">
                    ×
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/*
        A member's unused time, one row for each host (plans/69, choice X): her small picture, her name, the time left and
        "Book", as a row of "Upcoming calls" (the founder, 23 December 2026). The time itself is green and bold: it is there to be used.
      */}
      {/* Each row's line is one whole sentence (the area "member-time"): the time in bold, and the day the month ends as the browser writes it. */}
      {memberTime.length > 0 && (
        <section className={`${warm.card} mt-6`} data-member-time>
          <h2 className={sectionTitle}>{member.words.homeTitle}</h2>
          <ul className="mt-2">
            {memberTime.map((line) => (
              <li key={line.handle} className="flex items-center gap-3 border-t border-[#e7e5e4] py-3 first:border-t-0" data-member-line={line.handle}>
                <HostPhoto photoId={line.photoId} name={line.name} small />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="text-base font-bold">{line.name}</p>
                  <p>
                    {sentenceParts(member.words.homeLeft, { time: memberTimeIn(member, line.minutesLeft, member.words.homeLeft, MEMBER_TIME_WORDS.homeLeft) }, { when: line.monthEndsAt.toISOString() }, language).map((part, place) =>
                      typeof part === "string" ? part : "bold" in part ? <span key={place} className="font-semibold text-[#166534]" data-member-minutes>{part.bold}</span> : <LocalTime key={place} iso={part.time} dateOnly />,
                    )}
                  </p>
                </div>
                {/* (What a screen reader is told is a sentence that stands once: "Book a time with Maya", the area "messages".) */}
                <Link href={`/@${line.handle}`} className={`${plainLink} shrink-0`} aria-label={say(words(language, "messages").bookATime, { name: line.name }, language)}>
                  {member.words.homeBook}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/*
        Her numbers (plans/161-post-results.md, part 5, F18): "Last 30 days" with the graph, and the posts that brought
        requests. For everyone with a host profile. The page does not wait for it: the readings are started here and
        not awaited; until they are there, and if they fail, the part is not drawn. ("Share my link" stands at the top
        of the page since 29 December 2026.)
      */}
      {ownProfile && <HomeNumbers numbers={readHomeNumbers(user.id, user.timeZone ?? "UTC", drawn, ownPageOpen, language)} pageOpen={ownPageOpen} paused={user.paused} />}

      {/* Where she writes a post: right after her numbers and the posts that brought requests (the founder, 22 December
          2026: "and then she could post"), under everything of today. Outside the part above, so the line she is typing
          in never starts afresh when the numbers arrive.
          The line belongs to the person signed in (`key`): when another host has signed in from another tab, the
          page's next minute starts her an empty line, and words the first one typed are never posted as hers. */}
      {writeLine && (
        <section className={`${warm.card} mt-6`} data-home-write>
          <WritePost key={user.id} owner={user.id} locked={false} name={writeLine.name} photoId={writeLine.photoId} page={`/@${writeLine.handle}#videos`} said={postsSaid(language)} />
        </section>
      )}
      </div>

      <aside className="min-w-0 xl:col-start-2 xl:row-span-2 xl:row-start-1" aria-label={said.hostsSide} data-home-side>
      {followed.length > 0 && (
        <section className={`${warm.card} mt-6`} data-followed-hosts>
          <h2 className={sectionTitle}>{said.followed}</h2>
          <ul className="mt-2">
            {shownHosts.map((host) => (
              <li key={host.hostId} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#e7e5e4] py-2 first:border-t-0" data-followed={host.available ? "available" : "not"}>
                <HostPhoto photoId={host.handle ? (photos.get(host.hostId) ?? null) : null} name={host.name} small />
                <div className="min-w-0 flex-1">
                  {host.handle ? (
                    <Link href={`/@${host.handle}`} className="inline-flex min-h-11 items-center font-bold underline decoration-[#c2410c] underline-offset-4">
                      {host.name}
                    </Link>
                  ) : (
                    <span className="font-bold">{host.name}</span>
                  )}
                </div>
                {/* "Available now" at the right, leading to her page; no "Call now" (the founder, 20 December 2026). */}
                {host.available && host.handle && <AvailableNowLink handle={host.handle} language={language} />}
                {/* Not available now, with a time to book in the next seven days: her week, very small (plans/154). It leads to where she is booked. */}
                {!host.available && host.handle && weeks.get(host.hostId) && <WeekBars handle={host.handle} week={weeks.get(host.hostId)!} language={language} />}
              </li>
            ))}
          </ul>
          <p className="mt-1 text-sm">
            <Link href="/following" className={plainLink}>
              {seeAllSaid(said, followed.length, shownHosts.length, language)}
            </Link>
          </p>
        </section>
      )}

      {/* Today's suggestions are made by the browser's own request, a moment after the page is there; drawing the page never writes. */}
      {/* Not while a call asked for right now waits either: making them reloads the page (see the note at the top). They are made on the next look. */}
      {suggested && !suggested.made && !nowWaits && <MakeSuggestions key={suggested.day} />}
      {suggested && <SuggestedHosts day={suggested.day} hosts={suggested.hosts} language={language} />}

      <p className="mt-8 flex flex-wrap gap-x-6 text-sm">
        {/* "My calls" (the founder, 25 December 2026): the list holds the coming calls too, so it is no longer "Past calls". */}
        <Link href="/calls" className={plainLink} data-my-calls>
          {words(language, "call").myCalls}
        </Link>
        <Link href="/contacts" className={plainLink}>
          {said.peopleTalked}
        </Link>
        {/* No "Take calls yourself" here: "Hosting" in the top bar leads there (the founder, 2026-12-11). */}
      </p>
      </aside>

      {/* The feed: the newest videos of the hosts this person follows, the most relevant first. It loads more as the person scrolls. */}
      <div className="min-w-0 xl:col-start-1 xl:row-start-2">
        {/* The diary's news (shown only while projects are switched on) keeps its place after "Hosts I follow" on a narrow screen. */}
        {/* Its words are the area "diary-news", which only the website reads (the phone apps must never be handed them);
            "Read the diary" is the word of the project's own box (the area "project-diary", the website's alone too). */}
      {news.length > 0 && (
        <section className={`${warm.card} mt-6`} data-diary-news>
          <h2 className={sectionTitle}>{words(language, "diary-news").title}</h2>
          <ul className="mt-2">
            {news.map((post) => {
              const picture = (pictures.get(post.postId) ?? [])[0];
              return (
                <li key={post.postId} className="border-t border-[#e7e5e4] py-4 first:border-t-0" data-news-post={post.postId}>
                  <div className="flex items-center gap-3">
                    <HostPhoto photoId={photos.get(post.hostId) ?? null} name={post.hostName} small />
                    <p className="min-w-0 text-sm">
                      {/* The sentence is cut at its mark before the names go in: a name that holds a mark stays the letters it is. */}
                      {sentenceParts(words(language, "diary-news").inProject, { host: post.hostName, project: post.projectName }, {}, language).map((part, place) =>
                        typeof part === "string" ? part : "bold" in part ? <span key={place} className="font-bold">{part.bold}</span> : null,
                      )}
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
                  <p dir="auto" className="mt-3 text-[#44403c]" data-news-text>{firstLines(post.text, HOME.newsLetters)}</p>
                  <p className="text-sm">
                    <Link href={`/@${post.handle}/project/${post.projectId}`} className={plainLink}>
                      {words(language, "project-diary").read}
                    </Link>
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      )}
        {/* A day's suggestions are made only after the page is there, and the page is then read again: the box starts afresh with them, so their posts are in it. */}
        <HomeFeed key={`${suggested?.day ?? ""}:${suggested?.made ?? ""}`} first={feed.cards} rest={feed.rest} hosts={feed.hosts.map((host) => host.id)} videoHosts={feed.hosts.filter((host) => host.videos).map((host) => host.id)} suggestedHosts={feed.hosts.filter((host) => host.suggested).map((host) => host.id)} availableNow={availableNow} more={moreFeedAction} said={homeFeedSaid(language)} />
      </div>
      </div>
      </RemindersSaid>
    </SitePage>
  );
}

/** A host's reminder words around her page; nothing around the page of someone who is not a host. */
function RemindersSaid({ said, children }: { said: ReturnType<typeof reminderSaidIn> | null; children: React.ReactNode }) {
  return said ? <ReminderSaidHere said={said}>{children}</ReminderSaidHere> : <>{children}</>;
}
