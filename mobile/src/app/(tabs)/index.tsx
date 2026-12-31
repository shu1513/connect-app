import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable } from "react-native";
import { dayOf } from "../../../../src/lib/home/rules";
import type { AppHostingDone } from "../../../../src/lib/app-door/types";
import { AvailableForYou } from "@/home/available-for-you";
import { AutoRefundRows } from "@/home/auto-refund-rows";
import { RoomBackRows } from "@/home/room-back-rows";
import { RefundRows } from "@/home/refund-rows";
import { SetAside } from "@/home/set-aside";
import { WaitingRow } from "@/home/waiting-row";
import { Calendar } from "@/home/calendar";
import { CheckInRows } from "@/home/check-ins";
import { NotLately } from "@/home/not-lately";
import { InvitationRow } from "@/home/invitation-row";
import { NextCall } from "@/home/next-call";
import { HomeCollect } from "@/home/collect";
import { HomeNumbers } from "@/home/numbers";
import { ShareRow } from "@/home/share-row";
import { TopAccept } from "@/home/top-accept";
import { UpcomingCalls, YourRequests } from "@/home/own-requests";
import { GreetingWithNow } from "@/home/now-row";
import { HostsYouFollow, MemberTime, RequestsForYou, SuggestedHosts } from "@/home/sections";
import { useHome } from "@/home/use-home";
import { useHomeCollect } from "@/home/use-collect";
import { useHomeNumbers } from "@/home/use-numbers";
import { CallsPauseBox } from "@/hosting/calls-pause-box";
import { HoldBox } from "@/hosting/hold-box";
import { HomeFeed, KeptFeedCards } from "@/posts/home-feed";
import { WritePost } from "@/posts/write-post";
import { takeHostPage } from "@/lib/after-sign-in";
import { ask } from "@/lib/api";
import { homeDisputeSaid } from "@/lib/dispute-rules";
import { setAsideOf } from "@/lib/request-rules";
import { localTime, phoneZone } from "@/lib/home-rules";
import { forgetHomeWord, useHomeWord } from "@/lib/home-word";
import { useKeptFeed } from "@/lib/kept-feed";
import { greetingFor } from "@/lib/kept-feed-rules";
import { useDateLocale, useLanguage, useWords } from "@/lib/language";
import { useNow } from "@/lib/now";
import { useOpening, useStart } from "@/lib/opening";
import { pausedWords } from "@/lib/opening-rules";
import { Card, Heading, Loading, Notice, Page, Problem, Words } from "@/ui/pieces";

/**
 * Home (plans/45-phone-apps/04-the-home-page.md): the website's home page on a phone, in the
 * website's own order (plans/69-home-page-in-order.md, decision 1). From top to bottom: the card
 * for a host whose page is showing, the green button for what she still needs before she can accept a call, and
 * her page's address with "Share my link" beside it (the founder, 29 December 2026); the card
 * of the next call with its countdown, only while the server says that call is urgent (it starts
 * within 15 minutes, or is under way); the requests other people sent to this person as a host,
 * each with its answers; the calls that are coming and the requests this person sent; one calendar
 * with their calls, their own requests and, for a host, her dated notes and the times she is
 * keeping for one person; their member time; for a host her numbers ("Last 30 days": the graph
 * and the posts that brought requests) and the box for writing a post
 * (plans/161-post-results.md, part 5); the hosts they follow; and suggested hosts. One page
 * for everyone; a host sees more on it. No diary, no project, no tip. Nothing about rating: that is
 * in the Calls place, beside each past call.
 *
 * It shows what the server says and decides nothing itself. It never opens a room.
 */
export default function HomePlace() {
  const start = useStart();
  // The pause notice is one of the app's own, said in the language the server answers in (plans/171).
  const pausedLanguage = useLanguage();
  // How the app writes a date right now: the line about a bank dispute writes its moment by it, or in the language of its sentence.
  const dateLocale = useDateLocale();
  const pausedSaid = useWords("app");
  // The home screen's own words, of the area "home" (plans/171, part 2, piece 2c): the greeting and "My calendar".
  const homeSaid = useWords("home");
  // A host's half of it (the area "home-host"; plans/171, part 3, piece 3r): what is said when the press of "Take calls again" got no answer that can be read.
  const hostSaid = useWords("home-host");
  const me = start?.me;
  // The day the calendar shows; null is today. It is part of the question to the server.
  const [day, setDay] = useState<string | null>(null);
  const { home, problem, pulling, pull, reload, asking, refused } = useHome(day);
  // What the server said about the last request answered in the calendar's box. Said here only where the calendar is
  // no longer drawn (that request was the only thing on it); otherwise the calendar says it itself.
  const [answerSaid, setAnswerSaid] = useState<string | null>(null);
  // Pulling the page down also asks the opening question again: a pause, its lifting and the switches then show
  // without the app being closed first (plans/61-walk-findings.md).
  const { refresh: askOpening } = useOpening();
  const { look: lookNow } = useNow();
  // Why the person was sent here, when something was switched off under their finger. Said once: gone when home is left.
  const sentHere = useHomeWord();
  useFocusEffect(useCallback(() => () => forgetHomeWord(), []));
  // "New from my hosts" keeps the cards it has while the page is read again every minute. Pulling the page down
  // starts it afresh: once the pulled answer is in, the list gets a new key (plans/103-new-videos-as-posts.md, part 3).
  // A pull that brought no new answer (no connection) changes nothing: the cards already loaded stay.
  const [feedRound, setFeedRound] = useState(0);
  /** "Sent. …", back from the screen of "Propose another time": it is said at the top, so the page goes there. */
  const [sentWords, setSentWords] = useState<string | null>(null);
  const wasPulling = useRef(false);
  const pulledFrom = useRef(home);
  useEffect(() => {
    if (pulling && !wasPulling.current) pulledFrom.current = home;
    if (wasPulling.current && !pulling && home !== pulledFrom.current) setFeedRound((round) => round + 1);
    wasPulling.current = pulling;
  }, [pulling, home]);

  // Someone who picked a time on a host's page before signing in is taken back to that page, once, with that time
  // chosen again (plans/147-sign-up-to-book.md).
  useEffect(() => {
    const wanted = takeHostPage();
    if (wanted) router.push({ pathname: "/h/[handle]", params: { handle: wanted.handle, ...(wanted.chosen ? { start: wanted.chosen.start, length: String(wanted.chosen.minutes) } : {}) } });
  }, []);

  // "Take calls again", for a host who is not taking calls after missed calls (plans/99-host-misses-calls.md): the
  // step is sent, the page is read again, and then the server's sentence about the step is said.
  const [lifting, setLifting] = useState(false);
  const [liftSaid, setLiftSaid] = useState<string | null>(null);
  async function takeCallsAgain() {
    if (lifting) return;
    setLifting(true);
    setLiftSaid(null);
    const answer = await ask<AppHostingDone>("/api/app/hosting/take-calls-again", { body: {} });
    // The sign-in ran out, say: the page, with the names in her box, is taken off the screen at once, whatever
    // becomes of the next reading.
    if (refused(answer)) return setLifting(false);
    // An answer that never came, or cannot be read, is "not known": the step may have been done. A refusal is the server's own sentence.
    const words = answer.ok ? (typeof answer.data?.said === "string" ? answer.data.said : hostSaid.liftNotKnown) : answer.code === "unreachable" ? hostSaid.liftNotKnown : answer.message;
    await reload();
    setLiftSaid(words);
    // The slide for calls right away comes back with the box gone: it asks how things stand. The opening question is
    // asked too: if her whole account was paused meanwhile, the press was refused, and the slide must stay away.
    void askOpening();
    void lookNow();
    setLifting(false);
  }
  useFocusEffect(useCallback(() => () => setLiftSaid(null), []));

  // While the first answer is on its way, the feed the phone kept from this person's last visit is on the screen, to
  // look at (plans/119-kept-feed-on-the-phone.md). It goes when the answer is in, and when no answer comes.
  const kept = useKeptFeed(me?.id ?? null);
  // A host's numbers are their own question, asked when this screen comes into view and not every minute
  // (plans/161-post-results.md, part 5): for everyone with a host profile, and for nobody else.
  const numbers = useHomeNumbers(me?.host ? me.id : null, refused, !home && problem !== null);
  // So is "Collect earnings" (plans/186-collect-on-home.md): the box right after her calendar, only while there is money she can collect.
  const collecting = useHomeCollect(me?.host ? me.id : null, refused, !home && problem !== null);
  if (!home) {
    if (problem) return <Problem words={problem} onRetry={() => (void reload(), void numbers.read(), void collecting.read())} />;
    if (!kept) return <Loading />;
    return (
      <Page title={greetingFor(homeSaid, kept.firstName, pausedLanguage)}>
        {/* Said over the feed the phone kept, while the new one is on its way: "One moment…", as the app says it while it opens. */}
        <Words soft>{pausedSaid.oneMoment}</Words>
        <KeptFeedCards feed={kept.feed} />
      </Page>
    );
  }
  // The card of the next call is on the screen only while the server says that call is urgent. Never by the phone's clock.
  const card = home.next?.urgent ? (home.calls.find((call) => call.id === home.next!.id) ?? null) : null;
  // Other days are on their way only while a question is under way and the days asked for are not the days shown.
  // ("Today" and today's own date are the same days.)
  const today = dayOf(new Date(home.serverNow), phoneZone());
  const moving = asking && (day ?? today) !== (home.calendar.day ?? today);
  const greeting = greetingFor(homeSaid, home.firstName, pausedLanguage);
  // The times hosts set aside for him, as rows of their own. Null with a server from before them: they stay among his requests.
  const setAside = setAsideOf(home.setAside);
  // The host's slide for calls right away stands beside the greeting (plans/88-available-now-on-home.md). Not shown while
  // "available now" is switched off for the apps, to a paused person, or to someone whose host profile is not approved.
  // (Pulling the page down asks for it again as well: after a reading that failed, that is her way to try again.)
  // Nor to a host who is not taking calls after missed calls: her box stands in its place, as on the website (plans/99).
  const slide = Boolean(start?.switches.availableNow && me?.host?.status === "approved" && !me.paused && !home.hosting?.callsPause && !home.hosting?.hold);
  return (
    <Page title={slide ? undefined : greeting} said={sentWords} refreshing={pulling} onRefresh={() => (void askOpening(), void pull(), void numbers.read(), void collecting.read(), slide ? void lookNow() : undefined)}>
      {slide ? <GreetingWithNow greeting={greeting} /> : null}
      {/* What is on the screen is the last answer that came. If a newer one did not come, that is said. */}
      {problem ? <Notice>{problem}</Notice> : null}
      {sentHere ? <Notice>{sentHere}</Notice> : null}
      {me?.paused ? (
        // Told in the app, in fixed words: that the account is paused, what it can still do, where the reason is, and
        // where to write. The reason itself is not sent to the app (it is typed by a person at Connect).
        <Notice>{pausedWords(start?.supportEmail ?? "", pausedSaid, pausedLanguage).join("\n\n")}</Notice>
      ) : null}
      {home.dispute ? (
        // A bank dispute waits for her choice (plans/45-phone-apps/16c-a-bank-disputes-page.md): the server's one line, with
        // the moment in the phone's own time and in the language of its sentence. Touching it opens the dispute's screen, which asks the server itself.
        <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: "/hosting/disputes/[id]", params: { id: home.dispute!.id } })}>
          <Notice>{homeDisputeSaid(home.dispute.words, pausedLanguage, dateLocale, (iso, locale) => localTime(iso, { locale }))}</Notice>
        </Pressable>
      ) : null}
      {liftSaid ? <Notice>{liftSaid}</Notice> : null}
      {home.hosting?.callsPause ? <CallsPauseBox box={home.hosting.callsPause} busy={lifting} onPress={() => void takeCallsAgain()} /> : null}
      {/* On hold after reports that someone else took her calls (plans/179, part 3): why, and the way to the face check. */}
      {home.hosting?.hold ? <HoldBox box={home.hosting.hold} onBack={() => void reload()} /> : null}
      {/* The one button for what she still needs to accept a call (plans/176, part 3), green, with its small line, as on
          the website's home page (the founder, 29 December 2026). Always in this place, so that a press under way keeps
          its button through a newer answer (`TopAccept`). An older server sends none. */}
      <TopAccept setup={home.hosting?.accept ?? null} onDone={() => reload()} />
      {/* Her page's address with "Share my link" beside it, before everything else (the founder, 29 December 2026). It was
          under her numbers from plans/161, part 5 until then. "5 followers" and "Insights" are in her numbers' part. */}
      {home.hosting?.shareUrl ? <ShareRow handle={home.hosting.page} url={home.hosting.shareUrl} /> : null}
      {card && home.next ? <NextCall call={card} next={home.next} serverNow={home.serverNow} onDue={() => void reload()} /> : null}
      {/* "Maya Brooks personally invited you to become a member": his open invitation, right under a call that is about to start (plans/195-invite-with-a-message.md). An older server sends none. */}
      <InvitationRow row={home.invitation} />
      {/* "Maya Chen is available now": a host he asked about, in the hours he marked (plans/160, part 2). An older server sends none. */}
      <AvailableForYou hosts={home.nowForYou} onChanged={reload} refused={refused} />
      {/* "Jordan Lee set aside Dec 29, 4:00 PM just for you": a time a host keeps for him (the founder, 24 December 2026). An older server sends none. */}
      <SetAside rows={setAside} />
      {/* "Maya Chen has new openings": a membership paused for no room that he can resume now (plans/191, rule 3). An older server sends none. */}
      <RoomBackRows rows={home.roomBack} onChanged={() => void reload()} />
      {/* "Check in with Sam": her own reminders whose day has come (plans/158-check-in.md, part 2). An older server sends none. */}
      <CheckInRows reminders={home.reminders} rows={home.checkIns} onChanged={() => void reload()} refused={refused} />
      {/* Someone with no call coming and nothing else on the page gets the website's line, unless they are new: the server then sends none. Search is its own place in the bar below. */}
      {home.noCall ? (
        <Card>
          <Words soft>{home.noCall}</Words>
        </Card>
      ) : null}

      {/* Each request with Accept, Decline and "Propose another time"; after an answer the page is read again (plans/143, rule B). */}
      <RequestsForYou toAnswer={home.toAnswer} onChanged={reload} onSent={setSentWords} />
      {/* "Sam asked for a refund": each refund request she can answer right now, the way to the call's screen (the founder,
          24 December 2026). Above the people who wait for a time: it is about money, and it has a time to answer by. */}
      <RefundRows rows={home.refundRequests} onOpen={(call) => router.push({ pathname: "/results", params: { call } })} />
      {/* "Sam requested and got an automatic refund" (plans/177, part 1): notices, after the rows that wait for her. */}
      <AutoRefundRows rows={home.autoRefunds} onOpen={(call) => router.push({ pathname: "/results", params: { call } })} onChanged={() => void reload()} />
      {/* "4 people are waiting for a time with you", a row of its own (the founder, 24 December 2026): the way to her hours, where she lands on the most wanted hour she can still open (plans/149, part 3; plans/162, part 2).
          Right under "Requests for me" (the founder, 24 December 2026): both are people who want a time with her. With no request it
          stands where they would, and there also while she has no calendar yet (plans/161, part 5). Nothing while nobody waits. */}
      {home.hosting?.waiting ? <WaitingRow words={home.hosting.waiting} lead={home.hosting.waitingLead} pieces={home.hosting.waitingParts ?? undefined} onPress={() => router.push({ pathname: "/hosting/calendar", params: { waiting: "1" } })} /> : null}
      {/* The calls that are coming, and the requests this person sent, each with what can be done with it (plans/141, part 3). */}
      <UpcomingCalls upcoming={home.upcoming} />
      <YourRequests requests={home.ownRequests} apart={setAside} onChanged={reload} refused={refused} />
      {home.calendar.shown ? (
        <Card>
          <Heading>{homeSaid.calendar}</Heading>
          <Calendar
            calls={home.calls}
            asks={home.calendar.asks}
            own={home.calendar.own}
            notes={home.calendar.notes}
            // (A server from before plans/159 sends neither: no mark, no "+".)
            reminders={home.calendar.reminders ?? []}
            remind={home.calendar.remind === true}
            kept={home.calendar.kept}
            serverNow={home.serverNow}
            // The days shown are the days this answer is for. Other days asked for appear when their answer is in.
            day={home.calendar.day}
            moving={moving}
            cut={home.calendar.cut}
            most={home.calendar.most}
            // (A server from before plans/95 does not send it: the line then leaves "All time" out.)
            allTimeCents={home.calendar.allTimeCents ?? 0}
            // (Only for a host with another money than US dollars, plans/182, part 12: "All time" already written, and the money of her price today.)
            allTimeText={home.calendar.allTimeText}
            currency={home.calendar.currency}
            // Told which call is next only while its card is shown: without the card, that call's row keeps the customer's details (choice F4).
            nextId={card?.id ?? null}
            // A host with a link to share reads only "Nothing booked this week" in the box of days that hold nothing: her one "Share my link" is at the top of this screen.
            findHost={!home.hosting?.shareUrl}
            // While a call is coming, days that hold nothing do not say "Nothing booked this week" (plans/141).
            callComing={home.next !== null}
            // Asking for the same days again (after they did not come) asks the server again.
            onDay={(next) => (next === day ? void reload() : setDay(next))}
            // "Remove" on a note was answered, or a request in the box of its time: what the calendar holds is read again.
            onChanged={() => void reload()}
            onAnswered={setAnswerSaid}
            refused={refused}
          />
        </Card>
      ) : answerSaid ? (
        <Notice>{answerSaid}</Notice>
      ) : null}
      {/* "Collect earnings", right after her calendar as on the website (plans/186): only while a press would be taken. An older server sends no box. */}
      {me?.host ? <HomeCollect offer={collecting.offer} said={collecting.said} sending={collecting.sending} off={collecting.off} collect={collecting.collect} /> : null}

      {/* "Haven't called lately" (plans/158-check-in.md, part 4): up to three past customers, directly under the calendar as on the website (the founder, 21 December 2026). An older server sends none. */}
      {/* "Follow up" (plans/168-follow-up.md): up to three people after their first call with her, directly over "Haven't called lately". An older server sends none. */}
      {/* One box for both since 23 December 2026 (the founder), when the server says so (`followUpRow`): the first-call people, then the others, under "Follow up" with its "i". */}
      {/* The first stays in place whether or not the one box is sent, so a press that is still waiting for its answer is not lost when the last person leaves the box (CodeRabbit, 23 December 2026). */}
      <NotLately row={home.followUp} hideStep="follow-up-hide" more={home.followUpRow ? home.lately : null} one={home.followUpRow} onChanged={reload} refused={refused} />
      {home.followUpRow ? null : <NotLately row={home.lately} onChanged={reload} refused={refused} />}
      <MemberTime lines={home.memberTime} title={home.memberTimeTitle} />
      {/* Her numbers (plans/161-post-results.md, part 5): for everyone with a host profile. The page does not wait for them. */}
      {me?.host ? <HomeNumbers hosting={home.hosting} answer={numbers.answer} failed={numbers.failed} stale={numbers.stale} paused={Boolean(me.paused)} /> : null}
      {/* Where a host writes a post (plans/144-text-posts-by-hosts.md, part 4): right after her numbers and the posts that brought requests (the founder, 22 December 2026), under everything of today. */}
      {home.write ? (
        <Card>
          <WritePost box={home.write} />
        </Card>
      ) : null}
      <HostsYouFollow followed={home.followed} />
      {home.suggested ? <SuggestedHosts suggested={home.suggested} onChanged={() => void reload()} refused={refused} /> : null}
      {/* Last on the page, because it goes on as far as the person scrolls. */}
      {home.feed ? <HomeFeed key={`${feedRound}:${home.suggested?.day ?? ""}:${home.suggested?.made ?? ""}`} feed={home.feed} refused={refused} /> : null}
    </Page>
  );
}
