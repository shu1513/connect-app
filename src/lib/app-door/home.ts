/**
 * The home page for the phone app (plans/45-phone-apps/04-the-home-page.md, and
 * plans/69-home-page-in-order.md, part 5): what the website's page shows, minus projects, from the
 * very same gathering (src/lib/home/gather.ts). Nothing about rating: that is on "Past calls".
 *
 * The answer is built field by field, never by handing over whole records. So nothing the app
 * must not have can travel inside something it may: not a customer's email, not the diary choice
 * that sits in a followed host's line, not a field added to a record later.
 */
import { hourOf } from "@/lib/home/hourly-price";
import { waitingRowParts } from "@/lib/home/hours-grid-words";
import "server-only";
import { appChoices } from "./choices";
import { feedForApp, writeBoxFor } from "./posts";
import { writeLineOnHome } from "@/lib/posts/text";
import type { ListedCall } from "@/components/call-row";
import { requestNoLengthSaid } from "@/lib/home/host-requests-words";
import { aboutWaiting, byTime, regularsFirst, type WaitingAbout } from "@/lib/booking/waiting-list";
import { roomOpensAt } from "@/lib/calls";
import { FOLLOW } from "@/lib/follows/rules";
import { weekFor } from "@/lib/follows/week-rules";
import { allTimeHanded, CALENDAR } from "@/lib/home/calendar";
import { gatherHome } from "@/lib/home/gather";
import { notPaidYet } from "@/lib/home/payment-line";
import { HOME } from "@/lib/home/rules";
import { noCallWords, setAsideSaid } from "@/lib/home/home-words";
import { say } from "@/lib/home/say";
import { HOME_LIST_WORDS } from "@/lib/home/words";
import { cancelQuestion } from "@/lib/home/request-words";
import { memberBookSaidIn } from "@/lib/membership/book-said";
import { timeWords } from "@/lib/membership/rules";
import { memberTimeSaid } from "@/lib/membership/time-said";
import { sentenceParts } from "@/lib/home/sentence-parts";
import { memberTimeIn } from "@/lib/membership/time-words";
import { MEMBER_TIME_WORDS } from "@/lib/membership/time-sentences";
import { formatMoney } from "@/lib/payments/access";
import { RHYTHM } from "@/lib/people/rhythm";
import { hasShownPosts } from "@/lib/posts/results";
import { insightsSaid } from "@/lib/posts/post-said";
import { hostPageAddress } from "@/lib/profiles/host-page";
import { hostHeading } from "@/lib/profiles/host-page-words";
import { languageNames } from "@/lib/profiles/languages";
import { SUGGEST } from "@/lib/suggestions/rules";
import { visitLinesFor } from "@/lib/visits/line";
import { detailsWithheld } from "./booking";
import { callsPauseFor } from "./calls-pause";
import { holdBoxFor } from "./hold";
import { waitingDisputeFor } from "./disputes";
import { contactKey, named } from "./people";
import { autoRefundRowLead, REFUND_ROW_HALVES, refundRowAnswerBy, refundRowCall, refundRowLead } from "@/lib/home/refund-row";
import { isBellKind, type Reminder } from "@/lib/home/check-in";
import { aboutLines, callLineSaid, hideSaid, messageLineSaid, messageToSaid, seeAllRequestsSaid } from "@/lib/home/home-host-words";
import { dueSaid } from "@/lib/home/reminder-words";
import { reminderSaidIn } from "@/lib/people/reminder-said";
import { homeSetup, requestGroups, requestPriceShort } from "./requests";
import { acceptNeedsOf } from "@/lib/profiles/accept-needs";
import { invitationRowFor } from "./membership";
import { mayInApp } from "./rules";
import type { AppCall, AppHome, AppReminder, AppSwitches } from "./types";
import { cardPriceLine } from "@/lib/profiles/card-line";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { followersSaid } from "@/lib/home/people-words";
import { words } from "@/words/areas";
import { standIns } from "@/words/stand-ins";

/** Whether a list holds calls this person hosts and calls this person booked: only then does a row say which it is. */
export const bothSides = (calls: Array<{ hosting: boolean }>): boolean => calls.some((call) => call.hosting) && calls.some((call) => !call.hosting);

/** One call, field by field. `about` is only ever there when the gathering attached it: for a call this person hosts that is not over. */
export function callFor(call: ListedCall, /** Whether "I host this call" is said: only in a list of both kinds (21 December 2026). */ sayHosting = call.hosting, /** Who asks: for the mark of the customer's screen (plans/164). */ askerId: string | null = null): AppCall {
  return {
    sayHosting: call.hosting && sayHosting,
    id: call.id,
    startsAt: call.startsAt,
    endsAt: call.endsAt,
    minutes: call.minutes,
    ...(call.noLength ? { noLength: call.noLength } : {}),
    name: call.name,
    photoId: call.photoId,
    ...(call.accounts ? { accounts: call.accounts } : {}),
    hosting: call.hosting,
    // A call that is over is never "open", also when it was ended early and its booked time still runs.
    open: call.open && !call.finished,
    finished: call.finished,
    payment: call.payment,
    // (`line`: the row's sentence about it, whole, in the asker's language: plans/171, piece 3s.)
    // The money of the cents goes with them where it is not US dollars (plans/182, part 12): the app adds the line
    // over the calendar up on the phone, each money by itself. A copy of the app from before this part does not read
    // it and still adds the cents of two moneys into one sum, written as US dollars. That cannot be mended from
    // here: turning such copies away is part 14 (./gate.ts).
    ...(call.earned ? { earned: { text: call.earned.text, cents: call.earned.cents, soFar: call.earned.soFar, line: call.earned.line, ...(call.earned.currency ? { currency: call.earned.currency } : {}) } } : {}),
    ...(call.moneyOpen ? { moneyOpen: true as const } : {}),
    ...(call.scheduled ? { scheduled: { cents: call.scheduled.cents, ...(call.scheduled.currency ? { currency: call.scheduled.currency } : {}) } } : {}),
    ...(call.about
      ? { about: { words: call.about.words, idConfirmed: call.about.idConfirmed, member: call.about.member, callsBefore: call.about.callsBefore, lastCallAt: call.about.lastCallAt, note: call.about.note, firstCallAt: call.about.firstCallAt, ownPhotoId: call.about.ownPhotoId, person: askerId && call.about.personId ? contactKey(askerId, call.about.personId) : null, latestNote: call.about.latestNote } }
      : {}),
  };
}

/**
 * `texts`: this copy of the app knows a host's text posts (plans/144, part 4): its feed holds them, and a host gets her line over it.
 * `language`: the asker's (plans/171, part 2). Said in it: "Suggested hosts" (piece 2b), and "Upcoming calls", "My
 * requests", the green row, the label of a followed host's week bars and the line when no call is coming (piece
 * 2c), and "Cancel request" with its question (piece 2i). The calendar's sentences are the apps' own to say (piece
 * 2d: the area "home-calendar", which they carry); this answer hands them what to say them about, and how one of
 * the person's own requests stands by name. A host's own rows are said in it too (part 3, piece 3r): the box of a
 * host who is not taking calls, the people who wait for a time, "See all 12 requests", her reminders, and the box
 * "Follow up", a request's own rows (piece 3o), her followers (piece 3t) and "Insights" (piece 3u). What stays
 * English here says why, each at its place: member time (part 4).
 */
/** A reminder as the app is handed it: each person by their mark on her list, never an account id. */
const reminderFor =
  (hostId: string, language: Language) =>
  (one: Reminder): AppReminder => ({ id: one.id, day: one.day, text: one.text, people: one.people.map((who) => ({ key: contactKey(hostId, who.id), name: named(who.name, "customer", language).name })) });

export async function homeFor(person: { id: string; name: string; paused: boolean; timeZone?: string | null }, dayAsked: unknown, switches: AppSwitches, texts = false, language: Language = ENGLISH): Promise<AppHome> {
  // The line a host writes a post in: only for someone who may post right now, as on the website's home page.
  const writeLine = texts ? await writeLineOnHome(person.id) : null;
  // Never the diary: projects are not in the apps, and nothing of one is read for them.
  // (With the apps' memberships off a hidden page opens for nobody here: no row for a time set aside leads to one.)
  const home = await gatherHome(person, dayAsked, { diary: false, weeksForAvailable: !switches.availableNow, language, hiddenPages: switches.memberships !== "off" });
  const said = words(language, "home");
  // What is said of member time and of a member's booking (plans/171, part 4, piece 4c): sent filled in, never carried by the apps.
  const member = memberTimeSaid(language);
  // A host's half of Home in her language (plans/171, part 3, piece 3r): the areas "home-host" and "reminders",
  // and the row about the people who wait for a time (the area "hours-grid"), cut once for the three ways it is sent.
  const hostSaid = words(language, "home-host");
  const remindSaid = reminderSaidIn(language);
  const waitingParts = home.waitingCount > 0 ? waitingRowParts(words(language, "hours-grid"), home.waitingCount, language).flatMap((part) => (typeof part === "string" || "bold" in part ? [part] : [])) : null;
  const waitingSaid = waitingParts ? waitingParts.map((part) => (typeof part === "string" ? part : part.bold)).join("") : null;
  const waitingBold = waitingParts?.flatMap((part) => (typeof part === "string" ? [] : [part.bold]))[0] ?? null;
  // One person on the box "Follow up": the line under the name, and what a screen reader hears, whole and in the two parts an older app puts together.
  const followPerson = (one: { customerId: string; name: string; photoId: string | null }, kind: "first" | "last", day: string) => {
    const shown = named(one.name, "customer", language);
    return { key: contactKey(person.id, one.customerId), name: shown.name, photoId: one.photoId, last: callLineSaid(hostSaid, kind, day, home.today, language), says: messageToSaid(hostSaid, shown.inWords, language), hide: hideSaid(hostSaid, shown.inWords, language), label: messageLineSaid(hostSaid, kind, shown.inWords, day, home.today, language) };
  };
  // The times asked for, newest first, each with the people who asked for it; the first few times are listed. The
  // order is the website's own, from the one function that groups them (plans/69, choice E).
  const times = byTime(home.toAnswer);
  // The first few times are listed. Inside a time several people asked for, whoever has had the most calls with her
  // is first, and a person she has talked with has a line that says so, as on the website (plans/100). Asked only
  // for the requests that are listed, from the place that answers it for the website's list.
  const listedTimes = times.slice(0, HOME.requestTimesShown);
  const listedRows = listedTimes.flatMap(([, rows]) => rows);
  const aboutListed = listedRows.length > 0 ? await aboutWaiting(person.id, listedRows, home.drawn) : new Map<string, WaitingAbout>();
  const listed = regularsFirst(listedTimes, aboutListed);
  // A member's booking that waits for its month's payment can be carried on from its row only where the request's
  // own screen offered it (bookingPageFor in ./booking.ts): where the apps may take a month's money, never for a
  // paused person, and not across a block, a host's pause or a closed account (the step itself would refuse).
  const mayFinish = new Set<string>();
  if (!person.paused && mayInApp(switches.memberships, "book_held")) {
    for (const ask of home.ownAsks.filter((one) => one.stage === "paying")) {
      const booking = home.requests.find((one) => one.booking.id === ask.id)?.booking;
      if (booking && !(await detailsWithheld(person, booking))) mayFinish.add(ask.id);
    }
  }
  // "Pending" and "Open" (plans/143-home-rows-say-what-they-are.md, rules C1 and C2) stand on a request that waits
  // for a later time, where its own screen shows it when opened (bookingPageFor in ./booking.ts). Not on a call
  // asked for right now, which has no time to open anything; and not across a block, a host's pause or a closed
  // account, where that screen names nobody. Those two keep the row they had, with "Cancel request" in it.
  const mayOpen = new Set<string>();
  for (const ask of home.ownAsks.filter((one) => one.stage === "waiting")) {
    const booking = home.requests.find((one) => one.booking.id === ask.id)?.booking;
    if (booking && booking.source !== "now" && !(await detailsWithheld(person, booking))) mayOpen.add(ask.id);
  }
  // Her page's handle, while the page is approved and not hidden: only then is there a link to share (plans/70, choice O).
  const ownPage = home.ownProfile?.status === "approved" && !home.ownProfile.hidden ? home.ownProfile.handle : null;
  // What she still needs before she can accept a call (plans/176-two-steps-to-start.md, part 3), for the one button
  // at the top of Home, as on the website's home page (the founder, 29 December 2026): for a host whose page is
  // showing and who is not paused. Not while a request waits on Home: its row carries the same button where
  // "Accept" would be, and the button stands on a screen once. (The apps list a call asked for right now too.)
  const accept = ownPage && !person.paused && home.toAnswer.length === 0 ? homeSetup(await acceptNeedsOf(person.id), language) : null;
  // The box of a host who is not taking calls after missed calls, as on the website's home page (plans/99): for
  // whoever has a host profile, also one whose page is not approved at the moment and who has nothing else to host.
  const callsPause = home.ownProfile ? await callsPauseFor(person, switches.memberships !== "off", language) : null;
  // And the box of a host who is on hold, with the way to the face check that lifts it (plans/179, part 3).
  const hold = home.ownProfile ? await holdBoxFor(person, language) : null;
  // The lines about visits to her page are the website's own, for the same hosts (plans/72-page-visits.md, part 2): nothing
  // while the founder's switch for counting is off, and no members named while memberships are off for the apps.
  const visits = ownPage ? await visitLinesFor(person.id, home.drawn, { membersNamed: switches.memberships !== "off" }, insightsSaid(language)) : null;
  return {
    serverNow: home.drawn.toISOString(),
    firstName: person.name.trim().split(/\s+/)[0] ?? "",
    // The full address is the one the website's "Share my link" gives (choice N2). The lines about visits to her page
    // are the website's own, for the same hosts (plans/72-page-visits.md, part 2): nothing while the founder's switch for
    // counting is off, and no members named while memberships are off for the apps, as with "My member time".
    hosting: home.hosts || callsPause || hold
      ? {
          hold,
          page: ownPage,
          shareUrl: ownPage ? hostPageAddress(ownPage) : null,
          accept,
          visits,
          // "5 followers", the way to her list, as in the website's line "Hosting" (plans/98): nothing while nobody follows her.
          // (Her followers' own word, the area "people", in the asker's language.)
          followers: home.followerCount > 0 ? followersSaid(words(language, "people"), home.followerCount, language) : null,
          // "4 people are waiting for a time with you", the way to her hours (plans/149, part 3): nothing while nobody waits.
          waiting: waitingSaid,
          // How that sentence begins, for the row of an app from before `waitingParts` to draw in bold (the founder's chosen
          // look, 24 December 2026); nothing where a language does not begin the sentence with the count.
          waitingLead: waitingSaid !== null && waitingBold !== null && waitingSaid.startsWith(waitingBold) ? waitingBold : null,
          waitingParts,
          callsPause,
          // "Insights", as in the website's line "Hosting" (plans/161, F8): for a host with followers, a post people can see,
          // or lines about visits (they stand on "Insights" and nowhere else). Like that line, not for someone whose only
          // hosting matter is the box about missed calls.
          insights: home.hosts && (home.followerCount > 0 || Boolean(visits?.length) || (ownPage ? await hasShownPosts(person.id) : false)) ? words(language, "insights").title : null,
        }
      : null,
    calls: home.listed.map((call) => callFor(call, bothSides(home.listed), person.id)),
    // Whether the next call is urgent is the server's yes or no, by its own clock: the card is on the screen only then (plans/69, decision 1).
    next: home.next ? { id: home.next.id, opensAt: roomOpensAt(home.next).toISOString(), notPaid: notPaidYet(home.paymentsOf.get(home.next.id) ?? []), urgent: home.urgent } : null,
    // The website's welcome line, for the same people: no call coming, no request alive either way, nobody followed (choice C).
    noCall: !home.next && home.followed.length === 0 && home.ownAsks.length === 0 && home.toAnswer.length === 0 && home.requestChoices.length === 0 ? noCallWords(said, home.requests.length === 0, person.paused) : null,
    calendar: {
      // Drawn for whoever has something on it, as on the website: also a request of her own, a dated note or a kept time alone (choice F2).
      shown: home.hasCalls || home.toAnswer.length > 0 || home.ownAsks.length > 0 || home.hasNotes || home.hasReminders || home.keptTimes.length > 0,
      // Her reminders of the days around the day in view (plans/159, part 3), and whether she can make one here: a host.
      reminders: home.reminders.map(reminderFor(person.id, language)),
      remind: home.ownProfile !== null,
      day: home.day,
      asks: home.asks.map((ask) => ({ startsAt: ask.startsAt, endsAt: ask.endsAt, count: ask.count })),
      // Her own requests that are still alive, as the website's calendar is handed them (choice F). How each stands
      // goes by name (`standing`): the app says that sentence itself, in the language in effect (plans/171, piece 2d).
      // `words` stay English: an app built before puts them after its own English "My request: ". A standing without
      // a name comes with its own two sentences, whole, in the asker's language (piece 4c).
      own: home.ownAsks.map((ask) => ({ id: ask.id, name: ask.name, startsAt: ask.startsAt, endsAt: ask.endsAt, words: ask.words, standing: ask.standing, ...(ask.line && ask.said ? { line: ask.line, said: ask.said } : {}) })),
      // Her dated notes of the days around the day in view (decision 3): read by her own id, so only ever hers. The
      // person each is about is named by their mark, never an account id: "Remove" names the note through it.
      notes: home.datedNotes.map((note) => ({ id: note.id, day: note.day, name: note.name, text: note.text, key: contactKey(person.id, home.notedPeople.get(note.id) ?? "") })),
      // The times she is keeping for one person each, proposals included, so a slot she holds never looks free (choice H).
      kept: home.keptTimes.map((kept) => ({ id: kept.id, name: kept.name, startsAt: kept.startsAt, endsAt: kept.endsAt })),
      cut: home.cut,
      most: CALENDAR.most,
      // "All time" in the line over the calendar (plans/95): everything she has earned as a host, as one sum. A tip or a
      // project's money is counted in and never named, as in her totals on the earnings screen (earnings-shown.ts).
      // Two moneys are never added (plans/182, part 12). `allTimeCents` is her US dollars alone, which is all a host
      // with US dollars has, and what a copy of the app from before this part goes on writing. Where she earned in
      // another money too, `allTimeText` is every money's sum already written, and the app of today says that.
      ...allTimeHanded(home.earnedAllTime),
      // The money of her price today, which stands first of two in the line the app adds up. Named only where it
      // is not US dollars: without it the app puts US dollars first.
      ...(home.ownProfile && home.ownProfile.priceCurrency.toLowerCase() !== "usd" ? { currency: home.ownProfile.priceCurrency } : {}),
    },
    // "Upcoming calls" and "My requests", as on the website's home page (plans/141), field by field.
    upcoming: {
      title: said.upcoming,
      open: said.open,
      hosting: said.hosting,
      more: home.upcomingMore ? said.moreCalls : null,
      // A call now that is paid for afterwards has no booked end (plans/85): only its start.
      // A call the other person proposed to move says so, with the way to the times (plans/143, rule A); such a call
      // is among the rows also when it is later than the soonest few (`upcomingMoving`), under them as on the website.
      calls: [...home.upcoming, ...home.upcomingMoving].map((call) => ({
        id: call.id,
        name: call.name,
        photoId: call.photoId,
        startsAt: call.startsAt,
        minutes: call.openEnded ? null : call.minutes,
        // (Only what is said under the name rests on it: said in a list of both kinds only, 21 December 2026.)
        hosting: call.hosting && bothSides(home.listed),
        // The sentence itself is the link to the times (the founder, 17 December 2026).
        move: call.move ? { id: call.move.id, words: say(said.asksToMove, { name: call.move.name }, language) } : null,
      })),
    },
    ownRequests: {
      title: said.requests,
      rows: [...home.ownAsks]
        .sort((a, b) => (a.startsAt < b.startsAt ? -1 : a.startsAt > b.startsAt ? 1 : 0))
        .map((ask) => ({
          id: ask.id,
          name: ask.name,
          // The host's photo beside her name (the founder, 23 December 2026); null: her letter.
          photoId: home.rowPhotos.get(ask.id) ?? null,
          startsAt: ask.startsAt,
          // The two rare other standings say what is to do.
          line: ask.stage === "card" ? said.cardNotSaved : ask.stage === "paying" ? member.words.homePaying : null,
          now: ask.answerBy !== null,
          // Small grey words and a question first, which names the host and says that cancelling a request is free.
          // In the row only where "Open" is not (below). Still sent with every waiting request: an app built before plans/143 draws it.
          // ("Cancel request" and its question are the request's own words: plans/171, piece 2i, the area "request".)
          cancel: ask.stage === "waiting" ? cancelQuestion(words(language, "request"), ask.name, language) : null,
          // "Pending" after the date and time, and "Open" where "Cancel request" stood (plans/143, rules C1 and C2; the founder, 17 December 2026).
          pending: mayOpen.has(ask.id) ? said.pending : null,
          open: mayOpen.has(ask.id) ? said.open : null,
          // The card step is on the request's own screen, which says so itself where the app may not take the card.
          card: ask.stage === "card" ? said.finishCard : null,
          // Carrying a member's booking on takes the month's money: offered as on the request's screen before (above).
          finish: mayFinish.has(ask.id) ? memberBookSaidIn(language).finish : null,
        })),
      // No host to open (plans/142): the link "Choose another time" is gone, and an app built before draws it only with one.
      ended: home.ownEnded.map((ended) => ({ id: ended.id, name: ended.name, startsAt: ended.startsAt, words: ended.words, handle: null, photoId: home.rowPhotos.get(ended.id) ?? null })),
      // The link's words stay: an app built before refuses the whole box without them.
      chooseAnother: HOME_LIST_WORDS.chooseAnother,
      // Times a host proposed in place of a request, and a time a host keeps (plans/142). Not a proposal to move a booked call: that is on its call (plans/143, rule A).
      choices: appChoices(said, home.requestChoices, home.rowPhotos, { homeLine: words(language, "invite").homeLine, chooseTime: words(language, "move-call").theirsChoose }),
    },
    // A time a host set aside for this person: a row of its own near the top (the founder, 24 December 2026), in the website's words.
    setAside: home.requestChoices.flatMap((choice) => (choice.kind === "kept" && choice.startsAt && choice.handle ? [{ id: choice.id, handle: choice.handle, name: choice.name, at: choice.startsAt, ...setAsideSaid(said, choice.name, choice.startsAt, language) }] : [])),
    // Their newest open invitation to a host's membership (plans/195-invite-with-a-message.md): only where the apps may show an invitation at all.
    invitation: home.invitationRow && mayInApp(switches.memberships, "invitation") ? invitationRowFor(home.invitationRow, language) : null,
    // "Maya Chen has new openings" (plans/191, rule 3): only where the app itself can resume.
    roomBack: mayInApp(switches.memberships, "resume") ? home.roomBackRows.map((row) => ({ membershipId: row.membershipId, said: sentenceParts(said.roomBack, { name: row.name }, {}, language), resume: said.roomBackResume, away: said.roomBackAway })) : [],
    toAnswer: {
      count: home.toAnswer.length,
      times: times.length,
      // Empty since plans/143 (rule A): times a customer proposed for a booked call are on that call, under "Upcoming calls". The part stays for apps built before.
      choices: [],
      // The first few times as her list of requests has them, each request with Accept, Decline and "Propose another
      // time" (plans/143, rule B); and the way to the whole list when there are more times than these.
      groups: await requestGroups(person.id, listed, aboutListed, language),
      // Only when there are more than are shown (21 December 2026: less to read); an app draws no link for an empty label.
      all: times.length > HOME.requestTimesShown ? seeAllRequestsSaid(hostSaid, home.toAnswer.length, language) : "",
      // What an app built before plans/143 draws: the same requests, with no buttons.
      shown: listed
        .flatMap(([, rows]) => rows)
        .map(({ booking, customerName }) => ({
          id: booking.id,
          startsAt: booking.startsAt.toISOString(),
          endsAt: booking.endsAt.toISOString(),
          minutes: booking.lengthMinutes,
          price: requestPriceShort(booking),
          name: customerName,
          respondBy: booking.respondBy ? booking.respondBy.toISOString() : null,
          callsBefore: aboutListed.get(booking.id)?.callsBefore ?? 0,
          lastCallAt: aboutListed.get(booking.id)?.lastCallAt?.toISOString() ?? null,
          // A request without a length (plans/85): the 15 minutes and their price above are only the call's first part.
          ...(booking.payAfter ? { line: requestNoLengthSaid(words(language, "host-requests"), formatMoney(hourOf(booking.pricePer15Cents), booking.currency), language) } : {}),
        })),
    },
    // "My member time" by the apps' own rule (choice X): no line while memberships are off for the apps, and a booking
    // is offered only where the app's own host page offers one (rules.ts, mayInApp): with "use only", not from a month
    // whose money is only held, because the first booking from it takes the payment.
    memberTime:
      switches.memberships === "off"
        ? []
        : home.memberTime.map((line) => ({
            name: line.name,
            handle: line.handle,
            photoId: line.photoId,
            // (English, for an app built before piece 4c: it puts its own English " until " after it.)
            left: `${timeWords(line.minutesLeft)} left`,
            until: line.monthEndsAt.toISOString(),
            book: mayInApp(switches.memberships, line.held ? "book_held" : "book_paid"),
            // The row's sentence whole, in the asker's language: the time in bold, the day for the phone to write.
            line: sentenceParts(member.words.homeLeft, { time: memberTimeIn(member, line.minutesLeft, member.words.homeLeft, MEMBER_TIME_WORDS.homeLeft) }, { when: line.monthEndsAt.toISOString() }, language),
            bookSaid: member.words.homeBook,
          })),
    // (The box's heading names member time: not sent while memberships are off for the apps, as no line is.)
    ...(switches.memberships === "off" ? {} : { memberTimeTitle: member.words.homeTitle }),
    followed: {
      total: home.followed.length,
      // Name, page, "available now" and photo, and nothing else of the line: the host's account id, the diary choice and the email hours stay on the server.
      hosts: home.shownHosts.map((host) => {
        const available = switches.availableNow && host.available && Boolean(host.handle);
        return {
          name: host.name,
          handle: host.handle,
          available,
          photoId: host.handle ? (home.photos.get(host.hostId) ?? null) : null,
          // Her week bars (plans/154): the next seven days from today, each with a time to book or not. Null for a host who is shown as available now or has no such time.
          week: available ? null : weekFor(home.weeks.get(host.hostId), said, language),
        };
      }),
    },
    // "New from my hosts" (plans/103, part 3). "Available now" follows the apps' own switch here too.
    // Asked for a person who follows nobody too: the posts of the day's suggested hosts are in it (part 7).
    feed: await feedForApp(person.id, home.drawn, new Set(switches.availableNow ? [...home.followed.filter((host) => host.available && host.handle).map((host) => host.hostId), ...(home.suggested?.hosts.filter((host) => host.open.availableNow).map((host) => host.hostId) ?? [])] : []), home.suggested?.hosts.map((host) => host.hostId) ?? [], texts, language),
    ...(texts ? { write: writeLine ? writeBoxFor({ name: writeLine.name, photoId: writeLine.photoId }, null, writeLine.handle, language) : null } : {}),
    suggested: home.suggested
      ? {
          day: home.suggested.day,
          made: home.suggested.made,
          shownFirst: SUGGEST.shown,
          why: words(language, "suggested").why,
          hosts: home.suggested.hosts.map((host) => ({
            place: host.place,
            handle: host.handle,
            name: host.displayName,
            heading: hostHeading(host.displayName, host.firstAccount),
            price: cardPriceLine(host, language),
            languages: languageNames(host.languages),
            seen: host.seen,
            rating: host.rating ? { average: host.rating.average, count: host.rating.count } : null,
            photoId: host.photoId,
            availableNow: switches.availableNow && host.open.availableNow,
            nextOpen: host.open.nextOpen ? host.open.nextOpen.toISOString() : null,
          })),
        }
      : null,
    // A bank dispute that waits for her choice (part 16c): the apps show no messages "From Connect", so this line stands in for the one that has a deadline.
    dispute: await waitingDisputeFor(person.id, home.drawn, language),
    // "Check in with Sam" (plans/158-check-in.md, part 2): her reminders whose day has come, each with the person's
    // mark. Only the bell's kind, one person and no words: that is what an app of before plan 159 knows a reminder as.
    // Every reminder whose day has come, whole, for an app that knows them (plans/159, part 3).
    reminders: home.checkIns.map(reminderFor(person.id, language)),
    // "Sam asked for a refund" (the founder, 24 December 2026): the refund requests she can answer right now, as on
    // the website's home page. A name that may not be shown is "This customer", as everywhere in the apps: the
    // sentence begins with it, so it is the stand-in's form for the start of a sentence.
    // Each sentence whole, in the asker's language (plans/171, part 4, piece 4f): `callSaid` and `answerBy.said` in
    // parts, with the day and the time for the phone to write. `call` and `answerBy.words` are what an app built
    // before reads: the English halves, as it puts them in English order.
    refundRequests: home.refundRows.map((row) => {
      const who = named(row.name, "customer", language);
      const refund = words(language, "refund");
      return {
        callId: row.callId,
        // The stand-in in the asker's words and in English: the row's sentence takes the one of its own language.
        lead: refundRowLead(who.nameless ? { said: standIns(language).customer.thisFirst, english: standIns(ENGLISH).customer.thisFirst } : who.inWords, refund, language),
        callAt: row.startsAt,
        call: REFUND_ROW_HALVES.call,
        callSaid: refundRowCall(row.startsAt, refund, language),
        answerBy: row.answerBy ? { words: REFUND_ROW_HALVES.answerBy, at: row.answerBy, said: refundRowAnswerBy(row.answerBy, words(language, "host-requests"), language) } : null,
      };
    }),
    // "Sam requested and got an automatic refund" (plans/177, part 1): the notices, as on the website's home page, in
    // a list of their own. The name as in the rows above.
    autoRefunds: home.autoRefundRows.map((row) => {
      const who = named(row.name, "customer", language);
      const refund = words(language, "refund");
      return {
        callId: row.callId,
        lead: autoRefundRowLead(who.nameless ? { said: standIns(language).customer.thisFirst, english: standIns(ENGLISH).customer.thisFirst } : who.inWords, refund, language),
        callAt: row.startsAt,
        call: REFUND_ROW_HALVES.call,
        callSaid: refundRowCall(row.startsAt, refund, language),
        away: refund.rowAutoAway,
      };
    }),
    // "Maya Chen is available now" (plans/160, part 2): only while "available now" is on for the apps, as everything of it.
    nowForYou: switches.availableNow ? home.nowForYou.map((host) => ({ name: host.name, handle: host.handle, photoId: home.photos.get(host.hostId) ?? null, words: say(said.availableNow, { name: host.name }, language), ...(host.canHide ? { hide: say(said.hideAvailableNow, { name: host.name }, language) } : {}) })) : [],
    checkIns: home.checkIns.filter(isBellKind).map((one) => ({ id: one.id, key: contactKey(person.id, one.people[0].id), words: dueSaid(remindSaid, [named(one.people[0].name, "customer", language).inWords]), done: remindSaid.done })),
    // "Follow up" (plans/168-follow-up.md): each person by their mark. Only while the apps' messages are on: a touch
    // opens the conversation.
    followUp:
      switches.messages && home.followUps.length > 0
        ? {
            title: hostSaid.followUp,
            button: hostSaid.message,
            people: home.followUps.map((one) => followPerson(one, "first", one.callDay)),
          }
        : null,
    // The two as one box for an app that knows it (the founder, 23 December 2026): the title and what the "i" says.
    followUpRow: switches.messages && home.followUps.length + home.lately.length > 0 ? { title: hostSaid.followUp, about: { label: hostSaid.aboutLabel, lead: hostSaid.aboutLead, lines: aboutLines(hostSaid, RHYTHM.fallbackDays, language) } } : null,
    // "Haven't called lately" (plans/158-check-in.md, part 4): each person by their mark. Only while the apps'
    // messages are on: a touch opens the conversation.
    lately:
      switches.messages && home.lately.length > 0
        ? {
            title: hostSaid.lately,
            button: hostSaid.message,
            people: home.lately.map((one) => followPerson(one, "last", one.lastDay)),
          }
        : null,
    takeCalls: home.soonest.length === 0,
    // While the card of the next call waits for the hold on the customer's card, the app asks again every few seconds
    // (only for an urgent call: no card is on the screen for any other).
    refreshSeconds: home.next && home.urgent && notPaidYet(home.paymentsOf.get(home.next.id) ?? []) ? HOME.notHeldRefreshSeconds : FOLLOW.refreshSeconds,
  };
}
