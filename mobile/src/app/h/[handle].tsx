import { router, useFocusEffect, useLocalSearchParams, usePreventRemove } from "expo-router";
import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { AppState, Linking, Pressable, Share, StyleSheet, Text, View } from "react-native";
import { askAt } from "@/ui/ask-box";
import type { AppFollowDone, AppHostPage } from "../../../../src/lib/app-door/types";
import { nextCallWords } from "@/lib/next-call-words";
import { WriteTo } from "@/messages/write-to";
import { ask, unreachable } from "@/lib/api";
import { say } from "../../../../src/lib/home/say";
import { messageToSaid } from "../../../../src/lib/home/home-host-words";
import { chosenWhole } from "../../../../src/lib/home/on-the-way";
import { rememberHostPage } from "@/lib/after-sign-in";
import { localSpan, localTime, phoneZone, ratingWords } from "@/lib/home-rules";
import { useLanguage, useWords } from "@/lib/language";
import { inviteAnswers, inviteSaid, isHostPage, memberSaid, nowPayAfter } from "@/lib/host-rules";
import { InvitationMessage } from "@/memberships/invitation-message";
import { blockSent } from "@/lib/requests-fresh";
import { useOpening } from "@/lib/opening";
import { OpenTimes } from "@/hosts/open-times";
import { WaitBox } from "@/hosts/wait-box";
import { RequestBox } from "@/hosts/request-box";
import { ShownZone } from "@/lib/shown-zone";
import { HostPosts } from "@/posts/host-posts";
import { HostVideos } from "@/posts/host-videos";
import { AddIntro } from "@/posts/add-intro";
import { IntroVideo } from "@/posts/intro-video";
import { BackLink, Button, Card, Heading, Loading, Notice, Page, Problem, TextLink, Words, useKeepInSight, usePageView } from "@/ui/pieces";
import { Photo } from "@/ui/photo";
import { WeTalkedLines } from "@/home/we-talked";
import { photosTogether } from "../../../../src/lib/home/we-talked";
import { Sentence } from "@/ui/sentence";
import { shape, type, useColors } from "@/ui/theme";

/**
 * A host's page (plans/45-phone-apps/05-search-and-a-hosts-page.md): who she is, what a call
 * costs, when she is free (a month calendar of her open times, plans/70-open-times-calendar.md),
 * and, for a member or someone she invited, what their membership gives.
 * Open to anyone, signed in or not, like the website's page. No project box, no diary.
 *
 * The server decides what is on the page for whoever is looking; this shows it. Choosing a time
 * leads on to asking for it, and "confirm who you are" to the ID check
 * (plans/45-phone-apps/06-asking-for-a-call.md), and "available now" to asking for a call right
 * away (11-available-now.md). The other ways on arrive with their own parts: a membership and
 * its times to its screens (part 13), "report" to its own.
 */
export default function HostPage() {
  const { handle: given, start, length, next: nextCall } = useLocalSearchParams<{ handle?: string | string[]; start?: string | string[]; length?: string | string[]; next?: string }>();
  const handle = typeof given === "string" ? given : "";
  // "Next call with …" (plans/157-next-call-first.md): opened by the screen after a call, in its place. Her calendar
  // alone, under the server's title, with "Skip"; both ways on lead to that call's own screen, where the stars are.
  // (The address names only the call. The words come from what the app itself kept of the server's answer: a link
  // from outside can put none on this screen.)
  const [next] = useState<NextCall | null>(() => {
    const words = nextCallWords(nextCall);
    return typeof nextCall === "string" && words !== null && words.handle === handle ? { call: nextCall, title: words.title, skip: words.skip, length: words.length, mlength: words.mlength } : null;
  });
  // The time someone chose here before signing up or signing in: the page opens with it chosen again
  // (plans/147-sign-up-to-book.md). Only a whole time counts; her calendar says whether it is still open.
  const [first] = useState(() => chosenWhole(start, length, new Date()));
  // A screen of its own for each host: when another host's page is opened in this place, nothing of the first
  // one's page, price or buttons is left standing.
  return <OneHostPage key={handle} handle={handle} first={first} next={next} />;
}

/** "Next call with …": the call it comes after, and the screen's words, all the server's (through the screen after a call). */
type NextCall = { call: string; title: string; skip: string; length?: number; mlength?: number };

function OneHostPage({ handle, first, next }: { handle: string; first: { start: string; minutes: number } | null; next: NextCall | null }) {
  const colors = useColors();
  // The small words many screens say alike (the countdown, "ago", a person's average), in the language in effect (plans/171, piece 2a).
  const small = useWords("small");
  const language = useLanguage();
  // What her page itself says, in the language in effect (plans/171, piece 2e), with the two ways in for someone signed
  // out and the app's "Back". A membership's lines on this screen are the server's own, sent whole (part 4, piece 4c);
  // a server from before that sends none, and the screen says what it said then (`inviteSaid`, `memberSaid`).
  const said = useWords("host-page");
  // "Verify who I am" is the request box's word (a sentence stands once).
  const confirmId = useWords("booking").confirmId.button;
  const talked = useWords("we-talked");
  /** "Share my link", on her own page (the founder, 28 December 2026): the button's name, as on the Hosting screen. */
  const shareMine = useWords("share-link").button;
  const way = useWords("on-the-way");
  const app = useWords("app");
  // What a screen reader says for "Message": "Message Hana", one sentence (plans/171, part 4, piece 4e; the area "home-host").
  const messageWords = useWords("home-host");
  const { opening, refresh: askOpening } = useOpening();
  const signedIn = opening.kind === "ready" && opening.start.me !== null;
  // A paused person may look, and is refused when they follow or ask: that is said at the top of the page (plans/61-walk-findings.md).
  const paused = opening.kind === "ready" && opening.start.me?.paused === true;
  const [page, setPage] = useState<AppHostPage | null>(null);
  // An edge of a block in the small week is held (plans/150): the screen stands still under the finger.
  const [holding, setHolding] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  // (After a call the server names the length that has times, where the first one has none: Astra's read of plans/157.)
  const [length, setLength] = useState<number | null>(first?.minutes ?? next?.length ?? null);
  const [memberLength, setMemberLength] = useState<number | null>(next?.mlength ?? null);
  const [notice, setNotice] = useState<string | null>(null);
  const [declining, setDeclining] = useState(false);
  const [pulling, setPulling] = useState(false);
  const [following, setFollowing] = useState(false);
  // Until when "available now" may be believed: a host is available only while her own screen keeps saying so, and
  // a page read a while ago knows nothing of now. Past this, the words are taken away until the server says so again.
  const [nowUntil, setNowUntil] = useState(0);
  // "Call now" was pressed: the box with the card and the one button stands open under "Available now" (plans/151, part 5b).
  // One box with a card field at a time (Stripe's kit knows one field): while this one is open the request for a
  // chosen time is not drawn, and pressing a time closes this one.
  const [nowOpen, setNowOpen] = useState(false);
  // The time pressed last was one of the member's own box (plans/169): then its request box is the one shown, and the ordinary calendar's is not.
  const [partPicked, setPartPicked] = useState(false);
  const [clock, setClock] = useState(() => Date.now());
  // The phone's time zone, looked at again with every reading of the page: the calendar of open times says by it which day a time falls on.
  const [zone, setZone] = useState(phoneZone);
  // The zone picked from the line above the calendar (plans/148-time-zone-on-a-host-page.md): only for this
  // screen, never saved. Picking the phone's own zone is no choice: the screen follows the phone again.
  const [pickedZone, setPickedZone] = useState<string | null>(null);
  const shownZone = pickedZone ?? zone;
  const pickZone = (next: string) => {
    // The phone's own zone, as it is this moment: the screen takes it at once (the phone may have moved since the
    // page was last read, and that reading may have failed), so the calendar and the request box agree.
    const own = phoneZone();
    if (next === own) setZone(own);
    setPickedZone(next === own ? null : next);
  };
  const newest = useRef(0);
  /** The newest reading that got the page: an older reading's "not found" counts unless a newer one got it since. */
  const gotIt = useRef(0);
  const sending = useRef(false);
  /** Whether the first reading that brought the page in front of the person has been and gone: the signal "this page was opened" is its alone. */
  const opened = useRef(false);
  /** Whether this screen is the one in front. Someone who went back while the page was still on its way never saw it. */
  const inFront = useRef(false);

  /** Where her list of posts ends, once "Show more" was pressed (plans/144, part 4): every reading asks down to there. */
  const postsAfter = useRef<string | null>(null);

  const load = useCallback(async () => {
    const mine = ++newest.current;
    // Only a handle of plain letters is asked for; anything else leads to no page.
    if (!/^[A-Za-z0-9_-]+$/.test(handle)) {
      setGone(true);
      return;
    }
    const chosen = [length ? `length=${length}` : null, memberLength ? `mlength=${memberLength}` : null, postsAfter.current ? `after=${encodeURIComponent(postsAfter.current)}` : null].filter(Boolean).join("&");
    const answer = await ask<AppHostPage>(`/api/app/hosts/${handle}${chosen ? `?${chosen}` : ""}`);
    // "Not for you" counts even from a reading that a newer one has overtaken, unless a newer one got the page since.
    const shutOut = !answer.ok && answer.code !== "unreachable" && gotIt.current <= mine;
    if (mine !== newest.current && !shutOut) return;
    if (answer.ok && isHostPage(answer.data)) {
      gotIt.current = mine;
      // Counting visits (plans/72-page-visits.md, part 2): one small signal for this opening of the page, with the first
      // reading that brings it in front of the person, and only when the server says so. A page that arrives after the
      // person went back, or while the app is not in front, sends nothing (if they come back to it, the next reading
      // does). Never again by the reading every minute or on coming back to the app. Nothing waits on it and it is not
      // tried again; whether it counts is the server's to say.
      if (!opened.current && inFront.current && AppState.currentState === "active") {
        opened.current = true;
        if (answer.data.tellVisit === true) void ask(`/api/app/hosts/${handle}/visit`, { body: {} });
      }
      setNowUntil(answer.data.now ? Date.now() + answer.data.now.freshSeconds * 1000 : 0);
      setClock(Date.now());
      setZone(phoneZone());
      setPage(answer.data);
      setProblem(null);
      setGone(false);
    } else if (!answer.ok && answer.code === "not_found") {
      // No such page, or not one for this person: the same answer either way, and nothing of an earlier answer stays.
      setPage(null);
      setGone(true);
    } else if (!answer.ok && answer.code !== "unreachable") {
      // Another refusal (this copy is too old, say): the opening question says where the person belongs.
      setPage(null);
      setGone(false);
      setProblem(answer.message);
      void askOpening();
    } else {
      // Not reached: said beside what is on the screen; and "not found", if that was shown, gives way to it.
      setGone(false);
      setProblem(answer.ok ? unreachable() : answer.message);
    }
  }, [handle, length, memberLength, askOpening]);

  // The reading for what is chosen now. Something that began earlier (following, pulling down) and reads the page
  // again when it is done asks through this, so a length chosen meanwhile is not put back to the one before.
  const latestLoad = useRef(load);
  useEffect(() => {
    latestLoad.current = load;
  }, [load]);

  // At the very moment "available now" may no longer be believed, the clock is looked at, and the server asked again.
  useEffect(() => {
    if (nowUntil <= 0) return;
    const timer = setTimeout(() => {
      setClock(Date.now());
      void load();
    }, Math.max(nowUntil - Date.now(), 0) + 50);
    return () => clearTimeout(timer);
  }, [nowUntil, load]);

  // While the page is in front: now, when a length is chosen, on coming back to the app, and every minute. So what
  // it says about "available now", an invitation, or whether the page is open at all, is never old for long.
  useFocusEffect(
    useCallback(() => {
      inFront.current = true;
      setClock(Date.now());
      void load();
      // Also who is looking: a pause found out on the asking screen, or lifted meanwhile, shows in the line at the top.
      void askOpening();
      const listener = AppState.addEventListener("change", (state) => {
        if (state === "active") {
          setClock(Date.now());
          void load();
        }
      });
      const timer = setInterval(() => {
        setClock(Date.now());
        if (AppState.currentState === "active") void load();
      }, 60_000);
      return () => {
        inFront.current = false;
        listener.remove();
        clearInterval(timer);
      };
    }, [load, askOpening]),
  );

  async function pull() {
    setPulling(true);
    await latestLoad.current();
    setPulling(false);
  }

  /** Follow, stop following, or block her: by the server's own functions, and the page is read again after. */
  async function setFollow(step: "follow" | "unfollow" | "block") {
    if (sending.current) return;
    sending.current = true;
    setFollowing(true);
    const answer = await ask<AppFollowDone>(`/api/app/hosts/${handle}/${step}`, { body: {} });
    // Whatever became of a block: what the phone kept about her (lists, the feed) is not shown again.
    if (step === "block") blockSent();
    if (answer.ok) setNotice(typeof answer.data.words === "string" ? answer.data.words : null);
    else if (answer.code === "not_valid" || answer.code === "unreachable" || answer.code === "paused") setNotice(answer.message);
    else {
      setNotice(answer.message);
      void askOpening();
    }
    await latestLoad.current();
    sending.current = false;
    setFollowing(false);
  }

  /**
   * Someone only looking, on their way in (plans/147-sign-up-to-book.md): the app notes her page and the time that
   * was chosen, so the screens in between can name her and the page opens again with that time once they are in.
   */
  function wayIn(door: "/sign-up" | "/sign-in", chosen: { start: string; minutes: number | null } | null) {
    rememberHostPage(handle, page?.name ?? "", chosen);
    router.push(door);
  }

  /**
   * "Call now" with a length: on to what is read before asking for it (the same screen as for a time). Someone only
   * looking signs in first. `null`: a call now that has no length (plans/85-call-now-pay-after.md); its box opens
   * right here, with the card and one button (plans/151-call-now-starts-at-accept.md, part 5b).
   */
  function callNow(minutes: number | null) {
    if (!signedIn) return wayIn("/sign-up", null);
    if (minutes === null) {
      setPartPicked(false);
      return setNowOpen(true);
    }
    router.push({ pathname: "/book/[handle]", params: minutes === null ? { handle, now: "1" } : { handle, now: "1", length: String(minutes) } });
  }

  /** On from "Next call with …" to the call's own screen, where the stars are: in this screen's place, so "back" never leads here again. */
  // Every way off "Next call with …" leads to the stars: "Skip", a request that reached her, and also the phone's
  // own back button and the swipe from the edge, which would otherwise pass the stars by (Astra's read). The
  // screen is held until one of them is taken; then the call's own screen takes its place.
  const [leaving, setLeaving] = useState<{ sent: boolean } | null>(null);
  usePreventRemove(next !== null && leaving === null, () => setLeaving({ sent: false }));
  useEffect(() => {
    if (next && leaving) router.replace({ pathname: "/results", params: leaving.sent ? { call: next.call, sent: "1" } : { call: next.call } });
  }, [next, leaving]);
  const toStars = (_after: NextCall, sent = false) => setLeaving({ sent });

  /**
   * A time was chosen on her calendar: the request stands right there, under the times, with no other screen
   * (plans/122-book-on-the-calendar.md). Someone only looking signs up or signs in first, and comes back to this page and this time.
   */
  function requestBox(start: string, minutes: number | null, part = false) {
    if (!minutes) return null;
    if (!signedIn) {
      // Someone who came by her link is new, most likely: straight to sign-up, with the way in for the others under it.
      return (
        <>
          <Button label={way.toBook} onPress={() => wayIn("/sign-up", { start, minutes })} />
          <TextLink label={way.signInLink} onPress={() => wayIn("/sign-in", { start, minutes })} />
        </>
      );
    }
    // A box of its own for each time: nothing typed for one is left standing for another. The box of the time that was
    // chosen before signing up or signing in is brought into sight when the page opens with it (plans/147-sign-up-to-book.md).
    return (
      <IntoSight key={`${start} ${minutes}${part ? " part" : ""}`} on={!part && first?.start === start}>
        <ShownZone.Provider value={pickedZone}>
          <RequestBox handle={handle} time={part ? { start, length: minutes, part: true } : { start, length: minutes }} kept={null} shownPrice={part ? undefined : (page?.ask.lengths.find((one) => one.minutes === minutes)?.price ?? undefined)} onSent={next ? () => toStars(next, true) : undefined} />
        </ShownZone.Provider>
      </IntoSight>
    );
  }

  /**
   * "Tell me when a time opens" (plans/149, part 3): under her calendar, or under the member's own when only that one
   * can be booked. Someone only looking signs up first; what was saved or stopped is said at the top, and the page read again.
   */
  const waitBox = (under: "ask" | "member") =>
    page?.wait && (under === "ask") === !page.ask.closed ? (
      <WaitBox
        handle={handle}
        name={page.name}
        wait={page.wait}
        zone={shownZone}
        phoneZone={zone}
        onSignUp={signedIn ? null : () => wayIn("/sign-up", null)}
        onHold={setHolding}
        onDone={(words) => {
          setNotice(words);
          void latestLoad.current();
        }}
      />
    ) : null;

  // (From "Next call with …" the way back is the way on: the call's own screen.)
  const back = () => (next ? toStars(next) : router.canGoBack() ? router.back() : router.replace("/"));
  if (gone) {
    return (
      <Page title={said.notFound}>
        <Words soft>{said.notHere}</Words>
        <Button label={app.back} kind="plain" onPress={back} />
      </Page>
    );
  }
  if (!page) return problem ? <Problem words={problem} onRetry={() => void load()} onBack={back} /> : <Loading />;
  const membership = page.membership;
  const member = membership?.member ?? null;
  // A membership's sentences: the server's, whole, or, from a server from before plans/171, piece 4c, the ones this screen had until then.
  const invite = membership ? inviteSaid(membership, page.name) : null;
  const answers = invite ? inviteAnswers(invite) : null;
  /** "Decline" (plans/195-invite-with-a-message.md): the invitation ends, and the page is read again without its card. One that could not be ended stays. */
  const declineInvitation = async (inviteId: string) => {
    if (!membership || declining) return;
    setDeclining(true);
    await ask<unknown>(`/api/app/memberships/${membership.id}/decline-invitation`, { body: { invite: inviteId } });
    await load();
    setDeclining(false);
  };
  const memberWords = member ? memberSaid(member, page.name) : null;
  /** The viewer's own membership with this host, on its own screen: the invitation, the card step, paying, cancelling, the receipts. */
  const openMembership = () => (membership ? router.push({ pathname: "/memberships/[id]", params: { id: membership.id } }) : undefined);
  const availableNow = page.now !== null && clock < nowUntil ? page.now : null;
  // A call now with no length, paid for after the call: the server's own words, its price by the minute, and one button.
  const payAfter = availableNow ? nowPayAfter(availableNow) : null;
  // The heading over the ordinary way of asking goes with what is shown above it.
  const askHeading = page.now !== null && !availableNow ? page.ask.titleNotNow : page.ask.title;
  // "Next call with …" (plans/157; the founder, 21 December 2026: "just the host's calendar/availability with no
  // other distraction"): the lengths, the calendar, the request under a chosen time, and a small "Skip". A member
  // who can book with his membership gets those times; everybody else the ordinary ones.
  if (next) {
    const memberTimes = member && member.canBook && !member.tooLittle && member.times.length > 0 ? member : null;
    return (
      <Page title={next.title} refreshing={pulling} onRefresh={() => void pull()}>
        {problem ? <Notice>{problem}</Notice> : null}
        {memberTimes ? (
          <>
            <Lengths lengths={memberTimes.lengths} chosen={memberTimes.chosen} onChoose={setMemberLength} />
            <OpenTimes
              starts={memberTimes.times.map((time) => time.startsAt)}
              zone={shownZone}
              onZone={pickZone}
              now={clock}
              marked={memberTimes.times.filter((time) => time.membersOnly).map((time) => time.startsAt)}
              markedLabel={memberWords?.membersOnly}
              goOn={RESERVE}
              goOnName={memberWords?.reserveSaid}
              onChoose={(start) => (memberTimes.chosen ? router.push({ pathname: "/member-book/[handle]", params: { handle, start, length: String(memberTimes.chosen) } }) : undefined)}
            />
          </>
        ) : page.ask.closed ? (
          <Words soft>{page.ask.closed}</Words>
        ) : (
          <>
            <Lengths lengths={page.ask.lengths} chosen={page.ask.chosen} onChoose={setLength} />
            {page.ask.noTimes ? <Words soft>{page.ask.noTimes}</Words> : <OpenTimes starts={page.ask.starts} zone={shownZone} onZone={pickZone} now={clock} under={page.own ? undefined : (start) => requestBox(start, page.ask.chosen)} />}
          </>
        )}
        <TextLink label={next.skip} soft onPress={() => toStars(next)} />
      </Page>
    );
  }
  return (
      <Page refreshing={pulling} onRefresh={() => void pull()} still={holding}>
        <BackLink onBack={back} />
        <View style={styles.head}>
          {/* Her photo, with the visitor's own small on its corner once the two have talked (plans/164-we-talked.md, rule 20). */}
          {page.together?.ownPhotoId && photosTogether(page.together.times, page.together.ownPhotoId, page.photoId) ? (
            <View style={styles.photos}>
              <Photo photoId={page.photoId} name={page.name} big />
              <View style={[styles.ownPhoto, { borderColor: colors.surface }]}>
                <Photo photoId={page.together.ownPhotoId} name="" small />
              </View>
            </View>
          ) : (
            <Photo photoId={page.photoId} name={page.name} big />
          )}
          <View style={styles.headWords}>
            {/* Her name is the big line, and all her accounts stand right under it, one under the other, each leading to that account (the
                founder, 15 December 2026). Never the Connect handle as "@handle" (plans/62-stand-in-hosts.md, decision 28). */}
            {/* "Share my link" stands beside her name, for her alone (the founder, 28 December 2026), as on the website's page;
                where the two do not fit side by side it goes under the name. Only for a page that is open to everyone: the
                server sends its address only then. */}
            <View style={styles.nameRow}>
              <Text accessibilityRole="header" maxFontSizeMultiplier={1.5} style={[styles.name, styles.nameInRow, { color: colors.text }]}>
                {page.name}
              </Text>
              {page.own && page.shareUrl ? <QuietButton label={shareMine} onPress={() => void Share.share({ message: page.shareUrl! }).catch(() => {})} /> : null}
            </View>
            {page.socials.map((social) => (
              <Pressable key={`${social.label}:${social.name}`} accessibilityRole="link" accessibilityLabel={`${social.label} @${social.name}`} onPress={() => void Linking.openURL(social.url).catch(() => {})} style={styles.social}>
                <Text style={[styles.small, { color: colors.text, textDecorationLine: "underline", textDecorationColor: colors.accent }]}>
                  {social.label} @{social.name}
                </Text>
              </Pressable>
            ))}
            {page.rating ? <Text style={[styles.small, { color: colors.text }]}>{ratingWords(small, page.rating, "", language)}</Text> : null}
            {/* "We talked 7 times · Since March" and "Last time Dec 2", for someone who has talked with her (rule 20). */}
            {page.together ? <WeTalkedLines talked={page.together} name={null} said={talked} language={language} /> : null}
          </View>
        </View>

        {/* Her introduction video (plans/136-host-intro-video.md, part 3): right under her photo, name and accounts, before everything
            else. It starts by itself, without sound. A new box for another video. */}
        {page.intro ? <IntroVideo key={page.intro.videoKey} intro={page.intro} /> : null}
        {/* While she has none: "Add my intro video", for her alone, in the video's place (the founder, 28 December 2026), as on
            the website's page. A press opens the part right there (29 December 2026): the box for a link with "Save" and
            "Cancel". A saved video stands in this place once her page is read again, with the server's sentence at the top. */}
        {page.addIntro ? <AddIntro label={page.addIntro} part={page.addIntroPart ?? null} onSay={setNotice} onRead={() => latestLoad.current()} /> : null}

        {paused && !page.own ? <Notice>{said.pausedHere}</Notice> : null}
        {problem ? <Notice>{problem}</Notice> : null}
        {notice ? <Notice>{notice}</Notice> : null}

        {/* A time she keeps for the person looking: at the top, each with its own button. Booked there, never from the lists below. */}
        {page.kept ? (
          <Card>
            <Heading>{page.kept.title}</Heading>
            <Words>{page.kept.words}</Words>
            {page.kept.list.map((kept) => (
              <View key={kept.id} style={styles.gap}>
                <Words>
                  {localSpan(kept.startsAt, kept.minutes)} ({kept.length.replace(/ /g, "\u00a0")})
                </Words>
                {/* A time she proposed in place of a request expires: the server's sentence about until when it is kept. */}
                {kept.until ? <Sentence parts={kept.until} soft /> : null}
                <Button label={page.kept!.book} onPress={() => router.push({ pathname: "/book/[handle]", params: { handle: page.handle, kept: kept.id } })} />
              </View>
            ))}
          </Card>
        ) : null}

        {page.about ? <Words soft>{page.about}</Words> : null}


        {/* Her own words first, then her accounts, then "Follow" (the founder, 14 December 2026; plans/120). The price is
            beside each length in her calendar; there is no price box and no "See open times". */}
        {/* Beside it, "Message", for someone who has had a call with her (the founder, 21 December 2026: "just like facebook"). */}
        <View style={styles.followRow}>
          {page.follow === "following" ? (
            <View style={styles.followLine}>
              <Text style={[styles.small, styles.bold, { color: colors.text }]}>{said.following}</Text>
              <TextLink label={said.unfollow} onPress={() => void setFollow("unfollow")} />
            </View>
          ) : page.follow === "none" || page.follow === "ended" ? (
            // Nothing for someone who is not signed in (the founder, 18 December 2026); a server from before that day still says "visitor" for them.
            <QuietButton label={said.follow} busy={following} onPress={() => void setFollow("follow")} />
          ) : null}
          {typeof page.message === "string" && page.message !== "" ? <WriteTo label={page.message} says={messageToSaid(messageWords, page.name, language)} host={handle} quiet /> : null}
        </View>

        {/* A visitor's "Share". She has her own button beside her name, so here she gets none. */}
        {page.shareUrl && !page.own ? <TextLink label={said.share} onPress={() => void Share.share({ message: page.shareUrl! }).catch(() => {})} /> : null}

        {/* A membership's sentences are the server's, whole, in the reader's language (plans/171, part 4, piece 4c). From a server from before that, they are the ones this screen had until then (lib/host-rules.ts). */}
        {membership && invite ? (
          <Card>
            <Heading>{invite.title}</Heading>
            {invite.message ? <InvitationMessage words={invite.message.words} from={invite.message.from} /> : null}
            <Words>{invite.words.map((part) => (typeof part === "string" ? part : "time" in part ? localTime(part.time) : part.bold))}</Words>
            {answers ? (
              <>
                <Button label={answers.accept} disabled={declining} onPress={openMembership} />
                <Button label={answers.decline} kind="plain" busy={declining} onPress={() => void declineInvitation(answers.inviteId)} />
              </>
            ) : (
              <Button label={membership.open} onPress={openMembership} />
            )}
          </Card>
        ) : null}
        {membership?.state ? (
          <Card>
            {/* What a membership is called in the app is the server's to say (plans/45-phone-apps/13-memberships.md, decision 5). */}
            <Heading>{membership.title}</Heading>
            <Words>{membership.state.words}</Words>
            <Button label={membership.open} kind="plain" onPress={openMembership} />
          </Card>
        ) : null}
        {member && memberWords && membership ? (
          <Card>
            <Heading>{membership.title}</Heading>
            <Words>{memberWords.line.map((part, place) => (typeof part === "string" ? part : "time" in part ? localTime(part.time) : <Text key={place} style={styles.bold}>{part.bold}</Text>))}</Words>
            <TextLink label={membership.open} onPress={openMembership} />
            {member.held ? <Words soft>{member.held}</Words> : null}
            {!member.canBook ? null : member.tooLittle && member.part ? (
              // Her shortest call with the time left and the rest by card (plans/169): a request, under the chosen time.
              <>
                <Words>{member.part.words}</Words>
                <OpenTimes starts={member.part.starts} zone={shownZone} onZone={pickZone} now={clock} under={(start) => (partPicked ? requestBox(start, member.part!.minutes, true) : null)} onPick={() => { setPartPicked(true); setNowOpen(false); }} />
              </>
            ) : member.tooLittle ? (
              <Words>{memberWords.tooLittleWords}</Words>
            ) : (
              <>
                <Lengths lengths={member.lengths} chosen={member.chosen} onChoose={setMemberLength} />
                {member.times.length === 0 ? (
                  <Words soft>{memberWords.noTimes}</Words>
                ) : (
                  <OpenTimes
                    starts={member.times.map((time) => time.startsAt)}
                    zone={shownZone} onZone={pickZone}
                    now={clock}
                    marked={member.times.filter((time) => time.membersOnly).map((time) => time.startsAt)}
                    markedLabel={memberWords.membersOnly}
                    goOn={RESERVE}
                    goOnName={memberWords.reserveSaid}
                    onChoose={(start) => (member.chosen ? router.push({ pathname: "/member-book/[handle]", params: { handle, start, length: String(member.chosen) } }) : undefined)}
                  />
                )}
              </>
            )}
            {waitBox("member")}
          </Card>
        ) : null}

        {availableNow ? (
          <View style={[styles.available, { backgroundColor: colors.notice, borderColor: colors.noticeLine }]}>
            <View style={styles.availableHead}>
              <View style={styles.dot} />
              <Heading>{said.availableNow}</Heading>
            </View>
            {/* Nothing to read first (the founder, 19 December 2026): the price, and the button. */}
            {/* (With the box open the price stands in the box, from the very look whose price the button sends.) */}
            {payAfter && !(nowOpen && !page.own) ? (
              <Words>
                <Text style={styles.bold}>{payAfter.price}</Text>
              </Words>
            ) : null}
            {/* One button for each length that fits right now, with its price, as the server wrote it; or the one button of a call with no length. Not on her own page. */}
            {page.own ? null : payAfter ? nowOpen ? <RequestBox now handle={handle} time={null} kept={null} shownPrice={payAfter.price} /> : <Button label={payAfter.button} onPress={() => callNow(null)} /> : availableNow.lengths.map((one) => <Button key={one.minutes} label={say(said.callNowLength, { choice: one.words }, language)} onPress={() => callNow(one.minutes)} />)}
          </View>
        ) : null}

        <Card>
          <Heading>{askHeading}</Heading>
          {/* Something to know before choosing a time; it stood in the price box. */}
          {page.verifiedOnly ? <Words>{say(said.verifiedOnly, { name: page.name }, language)}</Words> : null}
          {page.confirmId && signedIn ? <Button label={confirmId} kind="plain" onPress={() => router.push("/identity")} /> : null}
          {page.ask.closed ? (
            <>
              <Words soft>{page.ask.closed}</Words>
              {/* A member of hers gets no email about her pause (plans/155, rule 6a): what happens to his month is read here. */}
              {page.ask.closedMember ? <Sentence parts={page.ask.closedMember} day /> : null}
            </>
          ) : (
            <>
              {page.ask.words ? <Words>{page.ask.words}</Words> : null}
              <Lengths lengths={page.ask.lengths} chosen={page.ask.chosen} onChoose={setLength} />
              {page.ask.askUntil ? <Words soft>{page.ask.askUntil}</Words> : null}
              {page.ask.noTimes ? <Words soft>{page.ask.noTimes}</Words> : <OpenTimes starts={page.ask.starts} zone={shownZone} onZone={pickZone} now={clock} first={first && first.minutes === page.ask.chosen ? first.start : undefined} under={page.own ? undefined : (start) => (nowOpen || partPicked ? null : requestBox(start, page.ask.chosen))} onPick={() => { setNowOpen(false); setPartPicked(false); }} />}
              {waitBox("ask")}
            </>
          )}
        </Card>
        {/* Her new videos as posts (plans/103-new-videos-as-posts.md, part 3), under everything that books a call, as on the website. */}
        {/* A server that knows text posts sends her videos and text posts in one list (plans/144-text-posts-by-hosts.md, part 4). */}
        {page.posts ? (
          <HostPosts
            posts={page.posts}
            host={{ name: page.name, photoId: page.photoId }}
            onChanged={load}
            onMore={async (next) => {
              postsAfter.current = next;
              await load();
            }}
          />
        ) : page.posts === undefined && page.videos ? (
          <HostVideos videos={page.videos} onChanged={load} />
        ) : null}
        {/* Last on the page, one tap as before (plans/75, choice B). */}
        {page.report ? <TextLink label={page.report} onPress={() => router.push({ pathname: "/report", params: { profile: page.handle } })} /> : null}
        {/* Blocking her, from her own page (plans/120, decision 29, the founder). It is asked once more, in the server's words. */}
        {page.block ? (
          <TextLink
            label={page.block.label}
            onPress={() => {
              const sure = page.block!;
              askAt(sure.label, sure.sure, [
                { text: sure.no, style: "cancel" },
                { text: sure.yes, style: "destructive", onPress: () => void setFollow("block") },
              ]);
            }}
          />
        ) : null}
      </Page>
  );
}

/**
 * "Follow": an outline with nothing inside, as wide as its words, as on the website. "Reserve" is the one
 * button that stands out on this page. While it is being sent it fades and cannot be pressed again.
 */
function QuietButton({ label, busy = false, onPress }: { label: string; busy?: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: busy, busy }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [styles.quiet, { borderColor: colors.edge, backgroundColor: pressed ? colors.line : "transparent", opacity: busy ? 0.6 : 1 }]}
    >
      <Text style={[styles.quietLabel, { color: colors.text }]}>{label}</Text>
    </Pressable>
  );
}

/**
 * Brings what is in it into sight while the page opens: the request under a time that was chosen before signing up
 * or signing in stands far down the page, and a page that opens at its top would look as if nothing was chosen.
 * Only for the first moments (the box fills in after the server's answer); after that the page is the person's to move.
 */
function IntoSight({ on, children }: { on: boolean; children: ReactNode }) {
  const whole = useRef<ComponentRef<typeof View>>(null);
  const { settled } = usePageView();
  const [opening, setOpening] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setOpening(false), 4000);
    return () => clearTimeout(timer);
  }, []);
  useKeepInSight(whole, on && opening, String(settled));
  return (
    <View ref={whole} collapsable={false}>
      {children}
    </View>
  );
}

/** The button under a chosen time (the website's word: `RESERVE` in src/lib/profiles/host-page-words.ts). It sends nothing: the next screen does. */
const RESERVE = "Reserve";
/** What the person has chosen is blue, as on the website (plans/120). */
const CHOSEN_BLUE = "#2563eb";

/**
 * The lengths a call can have, to choose one from: a host offers one to three (plans/146-three-typed-call-lengths.md),
 * so each is a row, the length on the left and its price on the right. The one chosen is marked; choosing another
 * asks the server for its times. A single length is plain words: there is nothing to choose. (A server from before
 * that sends each length as one finished line only, which is then the whole row.)
 */
function Lengths({ lengths, chosen, onChoose }: { lengths: AppHostPage["ask"]["lengths"]; chosen: number | null; onChoose: (minutes: number) => void }) {
  const colors = useColors();
  const said = useWords("host-page");
  if (lengths.length === 0) return null;
  const parts = (one: AppHostPage["ask"]["lengths"][number], color: string, bold: boolean) => (
    <>
      <Text style={[styles.small, styles.lengthWords, { color }, bold ? styles.bold : null]}>{one.length ?? one.words}</Text>
      {/* (With a rough figure behind it, plans/182, part 13, the price may take a second line on a narrow phone.) */}
      {one.length && one.price ? <Text style={[styles.small, styles.lengthPrice, { color }, bold ? styles.bold : null]}>{one.shown ?? one.price}</Text> : null}
    </>
  );
  return (
    <View style={styles.gap}>
      <Text style={[styles.small, styles.bold, { color: colors.text }]}>{said.callLength}</Text>
      {lengths.length === 1 ? (
        <View style={styles.lengthOnly} accessible accessibilityLabel={lengths[0].words}>
          {parts(lengths[0], colors.text, false)}
        </View>
      ) : (
        <View style={styles.lengths} accessibilityRole="radiogroup">
          {lengths.map((one) => {
            const on = one.minutes === chosen;
            return (
              <Pressable
                key={one.minutes}
                accessibilityRole="radio"
                accessibilityState={{ selected: on, checked: on }}
                accessibilityLabel={one.words}
                onPress={() => onChoose(one.minutes)}
                style={[styles.length, on ? { backgroundColor: CHOSEN_BLUE, borderColor: CHOSEN_BLUE } : { borderColor: colors.edge }]}
              >
                {parts(one, on ? "#ffffff" : colors.text, on)}
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", gap: 16, alignItems: "center" },
  headWords: { flex: 1, gap: 2 },
  photos: { marginEnd: 10, marginBottom: 6 },
  ownPhoto: { position: "absolute", end: -10, bottom: -6, borderWidth: 2, borderRadius: 999 },
  name: { fontSize: type.title, fontWeight: "700", lineHeight: 32, letterSpacing: -0.3 },
  /** Her name with "Share my link" beside it; the button goes under the name where the two do not fit. */
  nameRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 12, rowGap: 4 },
  /** A long name breaks inside the row instead of pushing the row wider than the screen. */
  nameInRow: { flexShrink: 1 },
  small: { fontSize: type.small, lineHeight: 20 },
  bold: { fontWeight: "700" },
  followLine: { flexDirection: "row", alignItems: "center", gap: 16 },
  followRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 12 },
  quiet: { minHeight: shape.touch, minWidth: shape.touch, alignSelf: "flex-start", borderWidth: 1, borderRadius: shape.pill, paddingVertical: 10, paddingHorizontal: 20, alignItems: "center", justifyContent: "center" },
  quietLabel: { fontSize: type.body, fontWeight: "600" },
  gap: { gap: 6 },
  // 28 points tall, not the 44 of other things to press: the founder wants little space between her accounts.
  social: { minHeight: 28, justifyContent: "center", alignSelf: "flex-start" },
  available: { borderWidth: 1, borderRadius: 24, padding: 20, gap: 8 },
  availableHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: "#16a34a" },
  lengths: { gap: 8 },
  length: { minHeight: 44, borderWidth: 1, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 8, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  lengthOnly: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  lengthWords: { flex: 1 },
  lengthPrice: { flexShrink: 1, textAlign: "right" },
});
