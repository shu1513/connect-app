/**
 * Everything the home page of someone who is logged in is made of (plans/36, 37, 38, 41, 42, 43, 69),
 * put together in one place for the two that show it: the website's page (src/app/page.tsx) and
 * the phone app's address (src/app/api/app/home/route.ts, plans/45-phone-apps/04-the-home-page.md).
 * So the two can never come to differ about which calls a person sees, what a host is told about
 * a customer, or what a call earned.
 *
 * It only reads. It never opens a room, and it never makes suggestions (that is a separate step,
 * asked for after the page is up).
 *
 * A host's dated notes (`datedNotes`, plans/69 part 3) and her open kept times (`keptTimes`, part 4) are for her
 * calendar, on the website and in the phone app (part 6).
 *
 * `diary`: the news from followed hosts' diaries, and its pictures. The website's page asks for
 * it; the phone app never does (projects are not in the apps), and then nothing of a diary is
 * read at all.
 *
 * `language`: the reader's (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2c). What is put
 * into words here is said in it: a call's money line, "No fixed length", "Unknown", how a request ended, the
 * letters under a followed host's week bars.
 */
import "server-only";
import { and, asc, eq, gt, inArray, isNull, lt, or, sql } from "drizzle-orm";
import type { ListedCall } from "@/components/call-row";
import { db, schema } from "@/db";
import { offerFor, requestsOfCustomer, waitingForHost } from "@/lib/booking/bookings";
import { otherPartWaiting, partOfferFor } from "@/lib/membership/part-call";
import { gotANo } from "@/lib/booking/rules";
import { keptTimeOver, keptTimesOfHost } from "@/lib/booking/kept-times";
import { choicesWaitingFor } from "@/lib/booking/waiting-choices";
import { followerCountOf } from "@/lib/follows/followers";
import { waitingCountOf } from "@/lib/waits/numbers";
import { autoRefundRowsOf } from "@/lib/refunds/auto-notice";
import { invitationToShow } from "@/lib/membership/after-call";
import { roomBackRowsOf, type RoomBackRow } from "@/lib/membership/room-back";
import { requestsToAnswerOf } from "@/lib/refunds/requests";
import type { AutoRefundRow, RefundRow } from "./refund-row";
import { availableNowFor } from "@/lib/waits/waits";
import { diaryNews, followedHosts } from "@/lib/follows/follows";
import { weeksOf } from "@/lib/follows/week";
import type { WeekDay } from "@/lib/follows/week-rules";
import { asksByTime, CALENDAR, type KeptBlock, type OwnAsk, type OwnStanding, parseDay, viewRange } from "@/lib/home/calendar";
import { checkInToday } from "@/lib/home/check-in";
import type { FollowUp } from "@/lib/home/follow-up";
import type { Language } from "@/lib/home/languages";
import type { NotLately } from "@/lib/home/not-lately";
import { customerDetailsFor } from "@/lib/home/customer-details";
import { earnedAllTime } from "@/lib/home/earned-all-time";
import { listedCall } from "@/lib/home/list-calls";
import { sumByMoney } from "@/lib/home/money";
import { paymentsByCall } from "@/lib/home/payment-line";
import { HOME, nextCall, notOver, urgent } from "@/lib/home/rules";
import { requestEndedSaid, requestStandingName, requestWords } from "@/lib/home/words";
import { membershipsOf } from "@/lib/membership/access";
import { homeReminders } from "@/lib/people/check-ins";
import { followUp } from "@/lib/people/follow-up";
import { notLately } from "@/lib/people/not-lately";
import { datedNotesInDays, hasDatedNotes } from "@/lib/people/dated-notes";
import type { DayNote } from "@/lib/people/note-rules";
import { memberBookingView } from "@/lib/membership/book";
import { memberTimeSaid } from "@/lib/membership/time-said";
import { openPhotosOf } from "@/lib/profiles/photo";
import { picturesOf } from "@/lib/projects/pictures";
import { isBlockedEitherWay } from "@/lib/safety/block-check";
import { SUGGESTIONS_ON } from "@/lib/suggestions/rules";
import { todaysSuggestions } from "@/lib/suggestions/suggestions";
import { words } from "@/words/areas";

/** How many coming calls "Upcoming calls" on the home page shows (plans/141). */
const UPCOMING_SHOWN = 5;

/**
 * How one of a person's own requests stands, in words, for the website's calendar and the phone app alike. A request
 * for a time the host kept for this person (plans/45-phone-apps/15b-a-time-kept-for-one-person.md, decision 4) has
 * words of its own: she has said yes already, so a card books the call (nothing is sent for an answer); once the kept
 * time is over no card is asked for, as on the request's page (`over`); and one that did not go through was not
 * booked (nobody left it unanswered).
 *
 * Only the calendar says these: a whole sentence in the reader's language, chosen by `standing` (plans/171, piece
 * 2d; src/lib/home/home-calendar-words.ts). The English `words` stay for a phone app built before that, which
 * puts them after "My request: ", and for a standing with no name (null).
 */

export async function requestStanding(booking: { source: string; stage: string; endedReason: string | null; keptTimeId: string | null }, now: Date): Promise<{ words: string; standing: OwnStanding | null; over: boolean }> {
  if (booking.keptTimeId && booking.stage === "card") {
    const over = await keptTimeOver(booking.keptTimeId, now);
    // (A kept time that is over is not on the calendar: its words are never said.)
    return { words: over ? "the host is no longer keeping this time, so it cannot be booked" : "card details needed to book it", standing: over ? null : "keptCard", over };
  }
  if (booking.keptTimeId && booking.stage === "ran_out") return { words: "not booked", standing: null, over: false };
  return { words: requestWords(booking), standing: requestStandingName(booking), over: false };
}

/**
 * "My member time" (plans/69-home-page-in-order.md, choice X): one line for each host this person has a month
 * with that they can book from, with minutes left. "Can book from" is `memberBookingView`, with the two things the
 * host's page adds to it: no block either way between the two, and at least one of her lengths still fits in what
 * is left, or her shortest call can be asked for with it and the rest by card (plans/169). Without both, no line. By the host's name. `held`: the month's money is only held so far, which the phone
 * apps ask about before they offer a booking (src/lib/app-door/home.ts).
 */
async function memberTimeOf(userId: string, now: Date) {
  const lines: Array<{ hostId: string; name: string; handle: string; minutesLeft: number; monthEndsAt: Date; held: boolean }> = [];
  for (const membership of await membershipsOf(userId)) {
    if (membership.status !== "active" || (await isBlockedEitherWay(userId, membership.hostId))) continue;
    const view = await memberBookingView(userId, membership.hostId, now);
    if (!view) continue;
    // Time that covers none of her lengths still gives a line when her shortest call can be asked for with it and
    // the rest by card (plans/169, rule 15), and no such request of his is waiting.
    if (view.lengths.length === 0) {
      const offer = await offerFor(userId, membership.hostId);
      const part = offer?.canTakePaid ? await partOfferFor(db, { customerId: userId, hostId: membership.hostId, offer, now }) : null;
      if (!part || (await otherPartWaiting(db, part.monthId))) continue;
    }
    const [host] = await db.select({ name: schema.hostProfiles.displayName, handle: schema.hostProfiles.handle }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, membership.hostId));
    if (host) lines.push({ hostId: membership.hostId, ...host, minutesLeft: view.minutesLeft, monthEndsAt: view.monthEndsAt, held: view.month.status === "held" });
  }
  return lines.sort((a, b) => a.name.localeCompare(b.name));
}

export async function gatherHome(user: { id: string; name: string; paused: boolean; timeZone?: string | null }, dayAsked: unknown, options: { diary: boolean; /** The reader's language: see above. */ language: Language; /** The week bars also for a host who is available now: for the phone apps while their "Available now" is switched off. */ weeksForAvailable?: boolean; /** False where nobody reads how many people follow her (the website's home page since plans/161, part 5): the question is then not asked, and the number is 0. */ followers?: boolean; /** False for the phone apps while their memberships are switched off: a hidden page opens for nobody there (see `choicesWaitingFor`). */ hiddenPages?: boolean }) {
  const now = new Date();
  const { language } = options;
  const said = words(language, "home");
  // The day the calendar is asked to show (plans/43); anything that is not a real day is read as today.
  const day = parseDay(dayAsked);
  const around = viewRange(day, now);
  const mine = or(eq(schema.calls.hostId, user.id), eq(schema.calls.customerId, user.id));

  const notOverYet = and(isNull(schema.calls.cancelledAt), isNull(schema.calls.safetyEndedAt), gt(schema.calls.endsAt, now));
  // The middle of those days, on the world's clock: when more calls touch them than are shown, the nearest to it are kept.
  const middle = Math.round((around.from.getTime() + around.to.getTime()) / 2000);

  const [soonest, hostedOne, nearby, requests] = await Promise.all([
    // For the card of the next call: this person's soonest calls that are not over (rules.ts, `notOver`, said here to the
    // database). A few, not one: the first may be over a moment later, when the page is drawn.
    // (One more than "Upcoming calls" shows, plans/141, to know whether some are left out.)
    db.select().from(schema.calls).where(and(mine, notOverYet)).orderBy(asc(schema.calls.startsAt), asc(schema.calls.endsAt)).limit(UPCOMING_SHOWN + 1),
    // Whether this person hosts a call that is not over, wherever in time: one of the ways to have hosting to do.
    db.select({ id: schema.calls.id }).from(schema.calls).where(and(eq(schema.calls.hostId, user.id), notOverYet)).limit(1),
    // For the calendar: this person's calls that touch the days around the day asked for, also the ones that are over.
    // Never a cancelled one. One more than is shown, to know whether some are left out.
    db
      .select()
      .from(schema.calls)
      .where(and(mine, isNull(schema.calls.cancelledAt), lt(schema.calls.startsAt, around.to), gt(schema.calls.endsAt, around.from)))
      .orderBy(sql`abs(extract(epoch from ${schema.calls.startsAt}) - ${middle})`, asc(schema.calls.id))
      .limit(CALENDAR.most + 1),
    // This person's own requests. Read here, before the calls are put together: what waits for a choice (below) needs them.
    requestsOfCustomer(user.id, now),
  ]);
  const cut = nearby.length > CALENDAR.most;
  // The requests this person sent that are still alive, for the calendar (plans/69, choice F). One that has ended is not
  // among them, nor one at the card step for a kept time the host no longer keeps: that one can no longer be booked.
  const ownAsks: OwnAsk[] = [];
  // A member's booking whose month is being paid has no named standing: its two sentences on the calendar are a
  // membership's, said here whole in the reader's language (plans/171, part 4, piece 4c).
  const memberWords = memberTimeSaid(options.language).words;
  const payingSaid = { line: memberWords.ownLinePaying, said: memberWords.ownSaidPaying };
  // The kept times a request of this person's stands for in that list: not listed a second time below (plans/142).
  const askedKept = new Set<string>();
  for (const { booking, hostName } of requests) {
    if (booking.stage !== "card" && booking.stage !== "waiting" && booking.stage !== "paying") continue;
    const standing = await requestStanding(booking, now);
    if (!standing.over && booking.keptTimeId) askedKept.add(booking.keptTimeId);
    if (!standing.over) ownAsks.push({ id: booking.id, name: hostName, startsAt: booking.startsAt.toISOString(), endsAt: booking.endsAt.toISOString(), words: standing.words, standing: standing.standing, stage: booking.stage, answerBy: booking.stage === "waiting" && booking.source === "now" && booking.respondBy ? booking.respondBy.toISOString() : null, ...(booking.source === "member" && booking.stage === "paying" ? payingSaid : {}) });
  }
  // What waits for this person's own choice (plans/142, rule C): the top rows of "My requests" and "Requests for me".
  const choices = await choicesWaitingFor(user.id, now, askedKept, options.hiddenPages ?? true);
  // A proposal to move a booked call is on that call, under "Upcoming calls" (plans/143, rule A), whoever of the two
  // has to choose. Such a call can be later than the calls read above: it is then read by its id.
  const moveOf = new Map([...choices.own, ...choices.asHost].flatMap((choice) => (choice.callId ? [[choice.callId, choice] as const] : [])));
  const unread = [...moveOf.keys()].filter((id) => ![...soonest, ...nearby.slice(0, CALENDAR.most)].some((call) => call.id === id));
  const moving = unread.length > 0 ? await db.select().from(schema.calls).where(and(inArray(schema.calls.id, unread), mine, notOverYet)) : [];
  // Every call the page speaks of, each once and in order: the ones around the day in view, the soonest ones for
  // the card, and a later one with a move waiting. Never more than that, however many calls a person has (plans/43).
  const every = [...new Map([...soonest, ...nearby.slice(0, CALENDAR.most), ...moving].map((call) => [call.id, call])).values()].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime() || a.endsAt.getTime() - b.endsAt.getTime());
  // Someone with no call at all, past or coming, gets no calendar. Asked only when none is in sight.
  const hasCalls = every.length > 0 || (await db.select({ id: schema.calls.id }).from(schema.calls).where(and(mine, isNull(schema.calls.cancelledAt))).limit(1)).length > 0;

  // Only the names of the people this person has calls with.
  const otherIds = [...new Set(every.map((c) => (c.hostId === user.id ? c.customerId : c.hostId)))];
  // A customer knows their host by the display name on the host's page, never by the host's account name.
  const myHostIds = [...new Set(every.filter((c) => c.customerId === user.id).map((c) => c.hostId))];
  const callIds = every.map((c) => c.id);
  const [people, hostProfiles, payments, toAnswer, followed, aboutOf, ownProfiles, memberTime, notesRead, openKept, earnedByMoney, followerCount, waitingCount, reminders, lately, nowForYou, followUps, refundRows, autoRefundRows, roomBackRows, invitation] = await Promise.all([
    otherIds.length > 0 ? db.select({ id: schema.user.id, name: schema.user.name }).from(schema.user).where(inArray(schema.user.id, otherIds)) : [],
    myHostIds.length > 0 ? db.select({ userId: schema.hostProfiles.userId, displayName: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, myHostIds)) : [],
    callIds.length > 0 ? db.select().from(schema.payments).where(inArray(schema.payments.callId, callIds)) : [],
    waitingForHost(user.id),
    followedHosts(user.id, now),
    // About the customers of the calls this person hosts, and of no other call (plans/38). Nothing is asked for someone who
    // hosts none. Only for calls that are not over: beside a finished call, "calls before" would count that call itself.
    customerDetailsFor(
      user.id,
      every.filter((call) => notOver(call, now)),
      now,
    ),
    // This person's own host profile, for the shortcuts: only whether there is one, where it is, and how it stands.
    // And the money of her price today: of two moneys in a total, it stands first (plans/182, part 12).
    db.select({ handle: schema.hostProfiles.handle, status: schema.hostProfiles.status, hidden: schema.hostProfiles.hidden, priceCurrency: schema.hostProfiles.priceCurrency }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, user.id)),
    memberTimeOf(user.id, now),
    // Her notes with a date (plans/69, decision 3) for the days the calendar was loaded for. A note's day is a plain
    // day, so the stretch is read as days: whatever the viewer's time zone, the days in view lie inside it.
    datedNotesInDays(user.id, around.from.toISOString().slice(0, 10), around.to.toISOString().slice(0, 10)),
    // The times she is keeping for one person each that are still open, proposals included (plans/69, choice H): ten at most.
    keptTimesOfHost(user.id, now),
    // "All time" in the line over the calendar (plans/95): everything she has earned as a host. Nothing for someone who never hosted.
    earnedAllTime(user.id),
    // How many people follow her (plans/98-your-followers.md). None for someone nobody follows: one short question.
    options.followers === false ? 0 : followerCountOf(user.id),
    // How many people asked to be told when she has a time open (plans/149-tell-me-when-a-time-opens.md, part 2). None for someone nobody waits for.
    waitingCountOf(user.id),
    // Her reminders to check in whose day has come (plans/158-check-in.md), by the day where she is. None for nearly everyone: one short question.
    // And the ones of the days the calendar was loaded for (plans/159), plain days as the dated notes are: one reading for both.
    homeReminders(user.id, checkInToday(user.timeZone, now), around.from.toISOString().slice(0, 10), around.to.toISOString().slice(0, 10)),
    // "Haven't called lately" (plans/158, part B): up to three of her past customers. One short question for someone who is not a host.
    // A suggestion only: if reading it fails, the home page is drawn without it, never not at all.
    notLately(user.id, user.timeZone, now).catch((error: unknown) => {
      console.error("The row \"Haven't called lately\" could not be read:", error instanceof Error ? error.name : "unknown error");
      return [] as NotLately[];
    }),
    // "Maya Chen is available now" (plans/160): the hosts this person marked hours for who are available now, inside
    // those hours, and whom he could call at this moment. Nothing for someone who marked no hours: one short question.
    // A hint only: if reading it fails, the home page is drawn without it, never not at all.
    availableNowFor(user.id, now).catch((error: unknown) => {
      console.error('The row "is available now" could not be read:', error instanceof Error ? error.name : "unknown error");
      return [] as Awaited<ReturnType<typeof availableNowFor>>;
    }),
    // "Follow up" (plans/168): up to three people a day or more after their first call with her. One short question
    // for someone who is not a host. A suggestion only: if reading it fails, the home page is drawn without it.
    followUp(user.id, user.timeZone, now).catch((error: unknown) => {
      console.error('The row "Follow up" could not be read:', error instanceof Error ? error.name : "unknown error");
      return [] as FollowUp[];
    }),
    // "Sam asked for a refund" (the founder, 24 December 2026): the refund requests about her own calls that she can
    // answer right now. One short question for someone with none. If reading it fails, the home page is drawn
    // without the rows, never not at all: her email and the call's page still tell her.
    requestsToAnswerOf(user.id, now).catch((error: unknown) => {
      console.error('The rows "asked for a refund" could not be read:', error instanceof Error ? error.name : "unknown error");
      return [] as RefundRow[];
    }),
    // "Sam requested and got an automatic refund" (plans/177, part 1): the requests about her own calls that the app
    // answered by itself, as a notice. One short question for someone with none. If reading it fails, the home page is
    // drawn without the rows: her email and the call's page still tell her.
    autoRefundRowsOf(user.id, now).catch((error: unknown) => {
      console.error('The rows "got an automatic refund" could not be read:', error instanceof Error ? error.name : "unknown error");
      return [] as AutoRefundRow[];
    }),
    // "Maya Chen has new openings" (plans/191, rule 3): his memberships paused for "no room" that
    // could be resumed this minute. One short question for someone with none. If reading it fails, the home page is
    // drawn without the rows: his email and the membership's page still tell him.
    roomBackRowsOf(user.id, now).catch((error: unknown) => {
      console.error('The rows "has new openings" could not be read:', error instanceof Error ? error.name : "unknown error");
      return [] as RoomBackRow[];
    }),
    // "Maya Brooks personally invited you to become a member" (plans/195-invite-with-a-message.md): their newest open
    // invitation to a host's membership, as the box that shows it once reads it. If reading it fails, the home page
    // is drawn without the row: the box, the email and the host's page still have it.
    invitationToShow(user.id, now).catch((error: unknown) => {
      console.error("The invitation's row could not be read:", error instanceof Error ? error.name : "unknown error");
      return null;
    }),
  ]);
  const keptTimes: KeptBlock[] = openKept.map((kept) => ({ id: kept.id, name: kept.name, startsAt: kept.startsAt.toISOString(), endsAt: new Date(kept.startsAt.getTime() + kept.lengthMinutes * 60_000).toISOString() }));
  // A host with nothing else on her calendar whose only note is on a day far from these still gets the calendar: its
  // arrows are her way to that note (plans/69, choice F2). Asked only then.
  const datedNotes: DayNote[] = notesRead.map(({ id, day, name, text }) => ({ id, day, name, text }));
  const hasNotes = datedNotes.length > 0 || (!hasCalls && (await hasDatedNotes(user.id)));
  // The requests that got a "no" in the last 24 hours, for the list "My requests" (plans/141; which ones: `gotANo`).
  // How each ended is a whole sentence in the reader's language (`requestEndedSaid`), which never says that someone
  // else was chosen (plans/135).
  const ownEnded = requests
    .filter(({ booking }) => gotANo(booking, now))
    .map(({ booking, hostName, handle, hostStatus, hostHidden }) => ({ id: booking.id, name: hostName, startsAt: booking.startsAt.toISOString(), words: requestEndedSaid(said, booking), handle: hostStatus === "approved" && !hostHidden ? handle : null }));
  // The host of each row of "My requests", for her small picture beside her name (the founder, 23 December 2026).
  // Only her photo is handed to the page, never who she is.
  const rowHost = new Map<string, string>(choices.hostOf);
  for (const { booking } of requests) if (ownAsks.some((ask) => ask.id === booking.id) || ownEnded.some((ended) => ended.id === booking.id)) rowHost.set(booking.id, booking.hostId);
  const ownProfile = ownProfiles[0] ?? null;
  // Who has hosting to do. Not only an approved profile: a host whose page is not live (her last confirmed account
  // was taken off, say), or was declined or suspended, can still have calls booked.
  const hosts = ownProfile?.status === "approved" || hostedOne.length > 0 || toAnswer.length > 0;
  const nameOf = new Map(people.map((p) => [p.id, p.name]));
  const hostNameOf = new Map(hostProfiles.map((p) => [p.userId, p.displayName]));
  const paymentsOf = paymentsByCall(payments);
  // A host is only ever named by the name on her page, never by her account name.
  const otherOf = (call: (typeof every)[number]) => (call.hostId === user.id ? nameOf.get(call.customerId) : hostNameOf.get(call.hostId)) ?? words(language, "small").unknown;

  // "Hosts I follow": the first few in the list's own order (available now first). The rest are behind "See all".
  const shownHosts = followed.slice(0, HOME.hostsShown);
  // "News from my hosts" (plans/31, decision 9, and plans/36, decision 6): what anyone could read in those diaries.
  const news = options.diary && followed.length > 0 ? await diaryNews(user.id, now) : [];
  const [photos, pictures, suggested, weeks] = await Promise.all([
    // A photo is fetched from its own address, which decides afresh who may see it; a followed host whose page is not open is shown by name only.
    // (Only of hosts whose page anyone may see now: a host of one's own calls is named whatever has become of her page.)
    openPhotosOf([...new Set([...myHostIds, ...rowHost.values(), ...memberTime.map((line) => line.hostId), ...shownHosts.filter((host) => host.handle).map((host) => host.hostId), ...news.map((post) => post.hostId), ...nowForYou.map((host) => host.hostId), ...(invitation ? [invitation.hostId] : [])])]),
    // Only the pictures everyone may see. With no news (always so for the phone app) there is nothing to ask for, and nothing is read.
    picturesOf(news.map((post) => post.postId)),
    // "Suggested hosts" (plans/37): only read here. A paused person gets none; and nobody does while they are switched off.
    user.paused || !SUGGESTIONS_ON ? null : todaysSuggestions(user.id, now),
    // The week bars (plans/154): only for the shown hosts whose page is open and who are not shown as available now. The days are the days of the person's saved time zone.
    // The bars are a hint: if reading them fails, the home page is drawn without them, never not at all.
    weeksOf(user.id, shownHosts.filter((host) => host.handle && (options.weeksForAvailable || !host.available)).map((host) => host.hostId), user.timeZone || "UTC", now, language).catch((error: unknown) => {
      console.error("The week bars could not be read:", error instanceof Error ? `${error.name}: ${error.message.slice(0, 200)}` : "unknown error");
      return new Map<string, WeekDay[]>();
    }),
  ]);

  // The time the countdown counts from, and by which a room counts as open: taken here, after everything was read,
  // so the time the reads took is not lost. (Which calls are not over was asked at `now`, a moment earlier.)
  const drawn = new Date();
  // The photo of each row of "My requests", by the row's own id. A host with no photo to show has none here, and is drawn by her letter.
  const rowPhotos = new Map<string, string>();
  for (const [id, hostId] of rowHost) {
    const photoId = photos.get(hostId);
    if (photoId) rowPhotos.set(id, photoId);
  }
  // Each call as the page draws it, through the one function that describes a call for every list (list-calls.ts).
  const context = { userId: user.id, drawn, paymentsOf, photos, aboutOf, otherOf, language };
  const listed: ListedCall[] = every.map((call) => listedCall(call, context));
  // The times people have asked this person for and that wait for her answer (plans/43, decision 10): for each time
  // only how many asked. Who they are, and what they wrote, is in the list of requests above the calendar.
  const asks = asksByTime(
    toAnswer.map(({ booking }) => ({ startsAt: booking.startsAt, endsAt: booking.endsAt })),
    around,
  );
  const next = nextCall(soonest, drawn);
  // "Upcoming calls" (plans/141): this person's soonest calls that are not over, wherever the calendar is looking.
  // `openEnded`: a call now that is paid for afterwards (plans/85) has no booked end, so none is shown for it.
  // (One that ended in the moment between the read and now is left out first, so five are shown whenever five are left.)
  // `move`: the other person proposed to move this call, and this person can still choose a time (plans/143, rule A).
  const upcomingRow = (call: (typeof every)[number]) => ({ ...listed.find((one) => one.id === call.id)!, openEnded: (paymentsOf.get(call.id) ?? []).some((payment) => payment.payAfter), move: moveOf.get(call.id) ?? null });
  const coming = soonest.map(upcomingRow).filter((call) => !call.finished);
  const upcoming = coming.slice(0, UPCOMING_SHOWN);
  // A call with a move waiting is always among the rows, also when it is later than those few (plans/143, rule A).
  const upcomingMoving = every.filter((call) => moveOf.has(call.id) && !upcoming.some((one) => one.id === call.id)).map(upcomingRow).filter((call) => !call.finished);
  const nextListed = next ? listed.find((call) => call.id === next.id)! : null;
  return {
    /** The moment the page was put together: what the countdown counts from, and by which a room counts as open. */
    drawn,
    day,
    /** More calls touch the days in view than are shown. */
    cut,
    /**
     * Everything this person has earned as a host: "All time" in the line over the calendar (plans/95). Added up in
     * each money by itself, the money of her price today first (plans/182, part 12): one sum for nearly everyone,
     * none for someone who never earned.
     */
    earnedAllTime: sumByMoney(earnedByMoney, ownProfile?.priceCurrency),
    /** How many people follow this person as a host: for the link in the line "Hosting" (plans/98-your-followers.md). */
    followerCount,
    /** How many people wait for a time with this person as a host: for the link in the line "Hosting" (plans/149). */
    waitingCount,
    /** Her reminders to check in whose day has come, the oldest first: the rows "Check in with Sam" (plans/158). `customerId` is for the server only. */
    checkIns: reminders.due,
    /** Her reminders of the days around the day in view: for her calendar (plans/159), and for nobody but her. */
    reminders: reminders.inDays,
    /** She has a reminder, in these days or on any other: the calendar is drawn for that alone. */
    hasReminders: reminders.any,
    /** "Haven't called lately" (plans/158, part B): up to three past customers, in the row's order. */
    lately,
    /** "Follow up" (plans/168): up to three people after their first call with her, the newest call first. */
    followUps,
    /** "Sam asked for a refund": the refund requests she can answer right now, in the page's order. Whatever her page's state. */
    refundRows,
    /** "Sam requested and got an automatic refund" (plans/177, part 1): notices, the newest first. Nothing waits for her. */
    autoRefundRows,
    /** "Maya Chen has new openings" (plans/191, rule 3): his paused memberships that can be resumed now. */
    roomBackRows,
    /** Their newest open invitation to a host's membership, with her picture where anyone may see it: the row under the card of a call that is about to start (plans/195-invite-with-a-message.md). */
    invitationRow: invitation ? { ...invitation, photoId: photos.get(invitation.hostId) ?? null } : null,
    /** The day where she is: the row says a day of another year with its year. */
    today: checkInToday(user.timeZone, now),
    hasCalls,
    /** This person's soonest calls that are not over (a few), as the database has them. */
    soonest,
    next,
    nextListed,
    /** The soonest calls that are not over, as the page draws them, for "Upcoming calls" (plans/141); `upcomingMore`: there are more than these. */
    upcoming,
    upcomingMore: coming.length > UPCOMING_SHOWN,
    /** The calls later than those that have a move waiting (plans/143, rule A): drawn under the others, on the website and in the phone apps. */
    upcomingMoving,
    /** The next call is urgent: it starts within 15 minutes or is under way. Only then is its card on the page (plans/69, decision 1). */
    urgent: next ? urgent(next, drawn) : false,
    listed,
    asks,
    ownAsks,
    /** This person's requests that got a "no" in the last 24 hours (plans/141), the soonest time asked for first. `handle`: the host's page, when it is open. */
    ownEnded,
    /**
     * The top rows of "My requests" (plans/142, rule C): times a host proposed in place of a request, and a time a
     * host keeps for this person, that wait for their choice. Not a proposal to move a booked call, whoever has to
     * choose: that has its line on the call, under "Upcoming calls" (plans/143, rule A; `move` in `upcoming`).
     */
    requestChoices: choices.own.filter((choice) => !choice.callId),
    /** Her dated notes of the days around the day in view: for her calendar, and for nobody but her. */
    datedNotes,
    /** Whom each of those notes is about, by the note's id. Never handed to a page: the phone app's door makes the person's mark from it. */
    notedPeople: new Map(notesRead.map((note) => [note.id, note.customerId])),
    /** She has a dated note, in these days or on any other: the calendar is drawn for that alone. */
    hasNotes,
    /** Her open kept times, on whatever day: for her calendar, which is drawn for one alone too (plans/69, choices F2 and H). */
    keptTimes,
    memberTime: memberTime.map(({ hostId, ...line }) => ({ ...line, photoId: photos.get(hostId) ?? null })),
    rowPhotos,
    paymentsOf,
    requests,
    toAnswer,
    /** The hosts this person marked hours for who are available now inside those hours (plans/160): the rows on top of the page. */
    nowForYou,
    followed,
    shownHosts,
    /** For a shown host who is not available now and has a time to book in the next seven days: those days (plans/154). */
    weeks,
    news,
    photos,
    pictures,
    suggested,
    ownProfile,
    hosts,
  };
}

export type HomeGathered = Awaited<ReturnType<typeof gatherHome>>;
