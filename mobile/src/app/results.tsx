import { FirstMembership } from "@/memberships/first-membership";
import { InviteAsk } from "@/memberships/invite-ask";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { askAt } from "@/ui/ask-box";
import type { AppBlocked, AppFollowDone, AppInvitedAfterCall, AppRated, AppReceipt, AppRefund, AppResults } from "../../../src/lib/app-door/types";
import { ask, unreachable } from "@/lib/api";
import { whereNext, type Answer } from "@/lib/api-rules";
import { sameId } from "@/lib/book-rules";
import { useWatch } from "@/lib/here";
import { forgetKeptFeed } from "@/lib/kept-feed";
import { useWords } from "@/lib/language";
import { useSigns } from "@/ui/signs";
import { useCallScreen } from "@/lib/opening";
import { isRefund } from "@/lib/refund-rules";
import { holdNextCall, nextCallWords } from "@/lib/next-call-words";
import { MoreMenu } from "@/results/more-menu";
import { localTime } from "@/lib/home-rules";
import { comingCall, isInvitedAfterCall, isResults, isRated, nextStep, underStars, whenWords } from "@/lib/results-rules";
import { useStarsSoon } from "@/lib/stars-soon";
import { Stars } from "@/results/stars";
import { idChoiceOf, isBlocked } from "@/lib/room-rules";
import { IdChoice } from "@/ui/id-choice";
import { WriteTo } from "@/messages/write-to";
import { callNotesOf } from "@/lib/people-rules";
import { CallNotes, LastingNote, NotePage } from "@/requests/note-page";
import { RefundBox } from "@/results/refund-box";
import { BackLink, Button, Card, Heading, Loading, Notice, Page, Problem, TextLink, Words } from "@/ui/pieces";
import { Sentence } from "@/ui/sentence";
import { type, useColors } from "@/ui/theme";


/**
 * The one screen after a call (plans/45-phone-apps/10-after-a-call.md; plans/153-after-a-call-less-to-read.md, the
 * founder, 20 December 2026: "too much unnecessary text"). From the top: who the call was with and when, the stars
 * (only when the call can be rated: nothing is said when it cannot), what there is to do (the invitation, her notes,
 * the follow box, "Write to"), "Report" and "Block" behind three dots, the refund box, and one line about the money.
 * The receipts, the record and the connection times are under "Details", closed until it is pressed.
 *
 * Which of the call's two people is reading, and everything they are shown, is decided on the server: every
 * sentence, figure and label here is the server's, and the app works nothing out about money or time.
 *
 * A press on a star saves the rating (plans/157-next-call-first.md); for a few minutes another star can be pressed.
 * A block is asked once more before it is sent. Coming from the call screen (`fresh`), a customer whose host can be
 * booked first sees "Next call with …", her calendar alone, and comes here after it. After a booked call that
 * one of the two ended with "End call now", "Report" and "Block" stand in front as buttons. (A server from before
 * plans/153 sends no `summary`: "Report" and "Block" are then drawn as it offers them, and the details stand open.)
 */
export default function ResultsScreen() {
  const { call, plain, fresh, sent } = useLocalSearchParams<{ call?: string | string[]; plain?: string; fresh?: string; sent?: string }>();
  const id = sameId(call);
  // A screen of its own for each call. (`plain`: opened from the screen that stands in for this one when it is refused; see `load`.)
  // (`fresh`: opened by the call screen as the call ended. `sent`: the words about a request made on "Next call with …".)
  // (The words themselves are the server's, kept by the app: the address only says that it happened.)
  return <Results key={id} id={id} plain={plain === "1"} fresh={fresh === "1"} sent={sent === "1" ? (nextCallWords(id)?.sent ?? null) : null} />;
}

/** How often the screen asks again while it is not known yet whether "Next call with …" comes first, and how often at most. */
const NEXT_EVERY_MS = 1_000;
const NEXT_TRIES = 15;

function Results({ id, plain, fresh, sent }: { id: string; plain: boolean; fresh: boolean; sent: string | null }) {
  const colors = useColors();
  const signs = useSigns();
  // The screen of a call that is not there says what the call's own screen says (the area "call"), and "Back" is the app's own.
  const callWords = useWords("call");
  const appWords = useWords("app");
  // "My notes on this call", over her note for this call (the area "notes", plans/171, piece 3t).
  const notesWords = useWords("notes");
  // One of a call's own screens (plans/184): from the call, this screen leads on to "Report" and "Block".
  const askOpening = useCallScreen();
  const watch = useWatch();
  const [page, setPage] = useState<AppResults | null>(null);
  /** What the results say about a refund: asked of its own address, beside the page. */
  const [refund, setRefund] = useState<AppRefund | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [gone, setGone] = useState(id === "");
  const [pulling, setPulling] = useState(false);
  /** The star just pressed, while it is being saved. */
  const [stars, setStars] = useState<number | null>(null);
  /** Coming from the call screen: whether "Next call with …" is first is asked until it is known, and never again after. */
  const nextAsked = useRef(!fresh);
  const nextTries = useRef(0);
  const [nextWait, setNextWait] = useState(0);
  const inFront = useRef(false);
  /** The moment of the server's whose stars can no longer be changed has come: they are only drawn from then on. */
  const [stoodSince, setStoodSince] = useState<number | null>(null);
  const [busy, setBusy] = useState<"rate" | "invite" | "follow" | "online" | "block" | null>(null);
  /** "Invite Sam to my membership" was pressed: its question stands in the button's place (plans/195-invite-with-a-message.md). */
  const [asking, setAsking] = useState(false);
  /** What the server said about the last step, shown beside the part of the screen it belongs to. */
  const [said, setSaid] = useState<{ about: "rate" | "invite" | "follow" | "block"; words: string } | null>(null);
  /** What saving her ID choice answered (plans/203, part B). */
  const [idSaid, setIdSaid] = useState<string | null>(null);
  /** Switched on: the box has done its work and goes at once, whatever becomes of the next reading. */
  const [idDone, setIdDone] = useState(false);
  /** The three dots, and "Details": closed until pressed. (Null: "Details" as the server says it stands.) */
  const [detailsOpen, setDetailsOpen] = useState<boolean | null>(null);
  /** Every reading gets a number when it is asked for; only the answer to the newest is used. */
  const newest = useRef(0);
  const acting = useRef(false);
  /** One step about a refund at a time, across the two places its box is drawn in. */
  /** "Ask for a refund" was pressed behind the three dots: its box opens (counted, so every press opens it). */
  const [refundAsked, setRefundAsked] = useState(0);
  const refundActing = useRef(false);
  const [refundGuard] = useState(() => ({
    take: () => (refundActing.current ? false : (refundActing.current = true)),
    free: () => {
      refundActing.current = false;
    },
  }));
  const path = `/api/app/calls/${id}`;

  const load = useCallback(async () => {
    if (!id) return;
    const mine = ++newest.current;
    const askNext = !nextAsked.current;
    const [answer, about] = await Promise.all([ask<AppResults>(`/api/app/calls/${id}/results${askNext ? "?next=1" : ""}`), ask<AppRefund>(`/api/app/calls/${id}/refund`)]);
    if (mine !== newest.current) return;
    if (answer.ok && isResults(answer.data) && answer.data.id === id) {
      // "Next call with …" first (plans/157): her page opens in this screen's place, with her calendar alone; "Skip"
      // and a request that was sent lead back here. Not known yet: nothing is shown, and it is asked again each
      // second, for fifteen seconds at most. A server from before it says nothing, and this screen stands.
      if (askNext) {
        const next = nextStep(answer.data.next);
        if (next === "wait" && ++nextTries.current < NEXT_TRIES) return setNextWait((waits) => waits + 1);
        nextAsked.current = true;
        if (next !== "wait" && next !== null) {
          holdNextCall(id, next);
          return router.replace({ pathname: "/h/[handle]", params: { handle: next.handle, next: id } });
        }
      }
      setPage(answer.data);
      setGone(false);
      if (about.ok && isRefund(about.data) && about.data.id === id) {
        setRefund(about.data);
        setProblem(null);
      } else if (!about.ok && about.code !== "unreachable") {
        // Refused: there is nothing about a refund to show this person.
        setRefund(null);
        setProblem(null);
      } else {
        // The refund box could not be read just now. What was read before stays, and the screen says that it could not reach the server.
        setProblem(about.ok ? unreachable() : about.message);
      }
    } else if (!answer.ok && answer.code === "not_found") {
      setPage(null);
      setGone(true);
    } else if (!answer.ok && answer.code !== "unreachable") {
      // This copy of the app has become too old, or "18 and terms" is to do again, while the call was on: this screen
      // is refused, and "Report" and "Block" must still be in reach after a call that was ended (plans/51, decision
      // 19). The screen that the server still answers for such a call holds the two; it is opened in this one's place.
      // (Also when it cannot be told whether there is such a screen: it asks again by itself, and has "Try again".
      // Not when the person came here from that screen: then they are led on to what is to do, the update or the terms.)
      if (!plain && (answer.code === "update_needed" || answer.code === "welcome_needed")) {
        const ended = await ask<unknown>(`/api/app/calls/${id}/ended`);
        if (mine !== newest.current) return;
        if (ended.ok || ended.code === "unreachable") return router.replace({ pathname: "/ended", params: { call: id, refused: "1" } });
      }
      setPage(null);
      setProblem(answer.message);
      void askOpening();
    } else {
      // An answer came and cannot be read (this copy of the app and the server do not agree on it): "Report" and
      // "Block" must not wait for that to mend. The screen that holds the two is opened in this one's place, where
      // the server has it for this call. (A server that cannot be reached at all: this screen asks again.)
      if (!plain && answer.ok) {
        const ended = await ask<unknown>(`/api/app/calls/${id}/ended`);
        if (mine !== newest.current) return;
        if (ended.ok) return router.replace({ pathname: "/ended", params: { call: id, refused: "1" } });
      }
      setProblem(answer.ok ? unreachable() : answer.message);
    }
  }, [id, plain, askOpening]);

  // Not known yet whether "Next call with …" is first: asked again a second later.
  useEffect(() => {
    if (nextWait === 0) return undefined;
    // (Only while this screen is in front: someone who opened another screen meanwhile is not led away from it. Astra's read.)
    const timer = setTimeout(() => (inFront.current ? void load() : undefined), NEXT_EVERY_MS);
    return () => clearTimeout(timer);
  }, [nextWait, load]);

  useFocusEffect(
    useCallback(() => {
      // Read again each time the screen is in front: coming back from the three choices or the report form, things may have changed.
      inFront.current = true;
      void load();
      return () => {
        inFront.current = false;
        newest.current++;
      };
    }, [load]),
  );

  // The stars come by themselves the moment the call is over (plans/125): while they are seconds away, the screen reads itself again.
  const starsSoon = page?.rating?.state === "not_yet" && page.rating.soon === true;
  useStarsSoon(starsSoon, load);

  async function pull() {
    setPulling(true);
    await load();
    setPulling(false);
  }

  /**
   * After a refused save of her notes. A refusal that says "this person may not be here" (the
   * sign-in ran out, "18 and terms" is to do again, this copy is too old) takes the page, with her private notes, off
   * the screen at once, as on "People I have talked to": it must not wait for a reading that may not get through.
   * Anything else reads the page again.
   */
  function afterNote(answer: Answer<unknown>) {
    if (answer.ok || whereNext(answer.code) === "stay") return void load();
    // An answer still on its way no longer counts.
    newest.current++;
    setPage(null);
    setRefund(null);
    setProblem(answer.message);
    void askOpening();
  }

  /**
   * One step on this screen: sent, what the server said about it is shown beside its part, and the page is read
   * again, so that the screen shows what really is (a rating that was saved, a following that began or ended).
   */
  async function step<T>(what: "rate" | "invite" | "follow" | "online" | "block", about: "rate" | "invite" | "follow" | "block", address: string, body: unknown, words: (data: T) => string | null) {
    if (acting.current) return;
    acting.current = true;
    setBusy(what);
    setSaid(null);
    // The feed kept on the phone for the next opening may hold that person's videos: it is forgotten (plans/119).
    if (what === "block") forgetKeptFeed();
    const answer: Answer<T> = await ask<T>(address, { body });
    const heard = answer.ok ? words(answer.data) : answer.message;
    // The invitation went out: its question is closed, so it does not stand open by itself if the button comes back later.
    if (answer.ok && what === "invite") setAsking(false);
    setSaid({ about, words: heard ?? unreachable() });
    // Something is wrong with the sign-in or this copy of the app: the opening question says what.
    if (!answer.ok && answer.code !== "not_valid" && answer.code !== "unreachable" && answer.code !== "paused" && answer.code !== "not_found") void askOpening();
    await load();
    acting.current = false;
    setBusy(null);
  }

  /**
   * A press on a star: saved at that press, with no question first (plans/157). Nothing is said about a rating that
   * was saved: the filled stars say it. A refusal is said beside the stars, and the screen is read again either way.
   */
  async function rate(pressed: number) {
    if (acting.current) return;
    acting.current = true;
    setBusy("rate");
    setSaid(null);
    setStars(pressed);
    const answer = await ask<AppRated>(`${path}/rate`, { body: { stars: pressed } });
    if (!answer.ok || !isRated(answer.data)) setSaid({ about: "rate", words: answer.ok ? unreachable() : answer.message });
    if (!answer.ok && answer.code !== "not_valid" && answer.code !== "unreachable" && answer.code !== "paused" && answer.code !== "not_found") void askOpening();
    await load();
    setStars(null);
    acting.current = false;
    setBusy(null);
  }

  // The stars given can be changed until a moment the server names: at that moment the screen reads itself again,
  // and they are only drawn.
  const changeUntil = page?.rating?.state === "given" && typeof page.rating.changeUntil === "string" ? Date.parse(page.rating.changeUntil) : null;
  useEffect(() => {
    if (changeUntil === null || Number.isNaN(changeUntil)) return undefined;
    const timer = setTimeout(
      () => {
        setStoodSince(changeUntil);
        void load();
      },
      Math.max(changeUntil - Date.now(), 0) + 1_000,
    );
    return () => clearTimeout(timer);
  }, [changeUntil, load]);
  const canChange = changeUntil !== null && !Number.isNaN(changeUntil) && stoodSince !== changeUntil;

  /** Blocking is asked once more, in the server's words. */
  function askBlock(block: NonNullable<AppResults["block"]>) {
    const still = watch();
    askAt(block.label, block.sure, [
      { text: block.no, style: "cancel" },
      {
        text: block.yes,
        style: "destructive",
        onPress: () => {
          if (still()) void step<AppBlocked>("block", "block", `${path}/block`, {}, (data) => (isBlocked(data) ? data.notice : null));
        },
      },
    ]);
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/calls"));
  const coming = comingCall(page?.coming);
  if (gone) {
    return (
      <Page title={callWords.notFoundTitle}>
        <Words soft>{callWords.notHere}</Words>
        <Button label={appWords.back} kind="plain" onPress={back} />
      </Page>
    );
  }
  if (!page) return problem ? <Problem words={problem} onRetry={() => void load()} onBack={back} /> : <Loading />;
  // A note for each call, from a server that sends them (plans/164, rule 12).
  const callNotes = callNotesOf(page.callNotes, id);

  const { rating, follow, block, summary } = page;
  // For a host who has no membership yet: one button, which opens the form of her first membership where it stands
  // (plans/199-first-membership-after-a-call.md). Made, the screen is read again and the question before an
  // invitation stands open in this box's place. Where it stands is the server's word: under the stars, or above them.
  const firstBox = page.createMembership ? (
    <Card key="first-membership">
      <FirstMembership
        said={page.createMembership}
        disabled={busy !== null}
        onCreated={async () => {
          setAsking(true);
          await load();
        }}
      />
    </Card>
  ) : null;
  const actions = summary?.actions ?? null;
  // After 1 or 2 stars, "Report" and "Block" also stand right under the stars (plans/203-after-a-bad-call.md, part A).
  const under = actions && !actions.front ? underStars(actions) : null;
  // A host's choice "Only people who have confirmed their ID." (plans/203, part B).
  const idChoice = idDone ? null : idChoiceOf(page.idChoice);
  // (A server from before plans/153 has no "Details" to press: what is in it stands open, as it did.)
  // (While a refund request stands they are open: its words point to the payments.)
  const showDetails = summary ? (detailsOpen ?? (summary.open || Boolean(refund?.request))) : true;
  const toReport = () => router.push({ pathname: "/report", params: { call: page.id } });
  // (Came with calls now that are paid for afterwards, plans/85: a server from before it sends none.)
  const payOwed = page.payOwed && typeof page.payOwed.label === "string" && page.payOwed.label !== "" ? page.payOwed.label : null;
  const saying = (about: "rate" | "invite" | "follow" | "block") => (said?.about === about ? <Notice>{said.words}</Notice> : null);
  const followWords = (data: AppFollowDone) => (typeof data.words === "string" ? data.words : null);
  return (
    <Page refreshing={pulling} onRefresh={() => void pull()}>
      <BackLink onBack={back} />
      {/* "Report" and "Block" are behind the three dots beside the title (the founder: "hidden in the '...'"), with
          nothing said under them: the question before a block says what it ends, and the report form what a report does. */}
      <View style={styles.top}>
        <View style={styles.topWords}>
          <Text accessibilityRole="header" maxFontSizeMultiplier={1.5} style={[styles.title, { color: colors.text }]}>
            {page.who}
          </Text>
          {/* When the call was, and beside it the one line about the money (the founder, 30 December 2026: "right below" the heading "and next to the time"). */}
          {summary ? (
            <Text style={[styles.small, { color: colors.soft }]}>
              {whenWords(summary.when)}
              {summary.money ? (
                <>
                  {" · "}
                  <Text style={[styles.bold, { color: colors.text }]}>{summary.money}</Text>
                </>
              ) : null}
            </Text>
          ) : (
            <Sentence parts={page.booked} soft />
          )}
        </View>
        {actions && !actions.front ? (
          // The three dots and their small menu, right under them: "Ask for a refund" (the founder, 21 December 2026:
          // "should be tucked away somewhere"; a press opens its box below), "Report", and "Block", which asks first.
          <MoreMenu
            label={summary?.more}
            entries={[
              ...(refund?.ask ? [{ label: refund.ask.title, onPress: () => setRefundAsked((times) => times + 1) }] : []),
              { label: actions.report, onPress: toReport },
              { label: actions.block.label, onPress: () => (busy === null ? askBlock(actions.block) : undefined) },
            ]}
          />
        ) : null}
      </View>
      {actions && !actions.front && !under ? saying("block") : null}
      {problem ? <Notice>{problem}</Notice> : null}
      {/* A request made on "Next call with …" has reached her (plans/157): said once, in the server's words. */}
      {sent ? <Notice>{sent}</Notice> : null}

      {/* After a booked call that one of the two ended with "End call now": "Report" and "Block" in front, with nothing said under them. */}
      {actions?.front ? (
        <>
          <Button label={actions.report} kind="plain" disabled={busy !== null} onPress={toReport} />
          {saying("block")}
          <Button label={actions.block.label} kind="danger" busy={busy === "block"} disabled={busy !== null} onPress={() => askBlock(actions.block)} />
        </>
      ) : null}

      {/* The call he already has with her: said over the stars, in place of her calendar before them (plans/157, part 3). */}
      {coming ? (
        <Words>
          {/* The sentence's two halves with their own spaces, from a server that sends them (plans/171, piece 2n). */}
          <Text style={styles.bold}>{coming.parts ? coming.parts.before : `${coming.words} `}</Text>
          <Text accessibilityRole="link" style={styles.underlined} onPress={() => router.push({ pathname: "/calls/[id]", params: { id: coming.call } })}>
            {localTime(coming.at)}
          </Text>
          {coming.parts?.after ? <Text style={styles.bold}>{coming.parts.after}</Text> : null}
        </Words>
      ) : null}

      {/* (Her first membership's box, for a host who leaves her calls unrated: above the stars. The founder, 31 December 2026.) */}
      {page.createMembership?.above === true ? firstBox : null}

      {/* The stars, when the call can be rated; what was given, once it is. Nothing is said while it cannot be rated. */}
      {/* (For the second or two before the stars are there, "soon": no box and no words. They simply appear.) */}
      {rating?.state === "open" || rating?.state === "given" || said?.about === "rate" ? (
        <Card>
          {saying("rate")}
          {rating?.state === "open" ? (
            <Stars title={rating.title} labels={rating.choices.map((choice) => choice.label)} given={null} sending={stars} disabled={busy !== null} onPress={(pressed) => void rate(pressed)} />
          ) : rating?.state === "given" ? (
            // The stars given, as shapes; another can be pressed while the server says so. (A server from before plans/157 sends the sentence only.)
            typeof rating.stars === "number" && typeof rating.title === "string" && Array.isArray(rating.labels) ? (
              <Stars title={rating.title} labels={rating.labels} given={rating.stars} sending={stars} disabled={busy !== null} onPress={canChange ? (pressed) => void rate(pressed) : null} />
            ) : (
              <Words>{rating.words}</Words>
            )
          ) : null}
        </Card>
      ) : null}


      {/* After 1 or 2 stars: "Report" and "Block", right under the stars. They stay behind the three dots as well. */}
      {actions && under ? (
        <>
          {saying("block")}
          <Button label={actions.report} kind="plain" disabled={busy !== null} onPress={toReport} />
          {under.block ? <Button label={actions.block.label} kind="danger" busy={busy === "block"} disabled={busy !== null} onPress={() => askBlock(actions.block)} /> : null}
        </>
      ) : null}
      {/* Her ID choice, once she has blocked or reported two of the people of her last calls. What saving it answered stands in its place. */}
      {idSaid ? <Notice>{idSaid}</Notice> : null}
      {idChoice ? (
        <IdChoice
          choice={idChoice}
          disabled={busy !== null}
          onSaved={(words, on) => {
            setIdSaid(words);
            if (on) setIdDone(true);
            void load();
          }}
        />
      ) : null}

      {/* (Her first membership's box, for a host who gives stars: under them.) */}
      {page.createMembership?.above === true ? null : firstBox}

      {/* For the host, right after a call: inviting this customer to her membership while the call is fresh (plans/124). */}
      {page.invite || said?.about === "invite" ? (
        <Card>
          {saying("invite")}
          {page.invite?.kind === "invite" && asking && page.invite.ask && !page.invite.hours ? (
            // The button asked first (plans/195-invite-with-a-message.md): what her members pay and get, and a few words to send along.
            <InviteAsk
              ask={page.invite.ask}
              busy={busy === "invite"}
              disabled={busy !== null && busy !== "invite"}
              onInvite={(message) => void step<AppInvitedAfterCall>("invite", "invite", `${path}/invite`, { message }, (data) => (isInvitedAfterCall(data) ? data.notice : null))}
              onNotNow={() => setAsking(false)}
            />
          ) : page.invite?.kind === "invite" ? (
            <Button
              label={page.invite.button}
              busy={busy === "invite"}
              disabled={busy !== null}
              onPress={() => {
                // Her hours have no room for one more member: the calendar of her hours first (plans/163).
                const hours = page.invite?.kind === "invite" ? page.invite.hours : null;
                if (hours) router.push({ pathname: "/invite-hours", params: { call: page.id } });
                else if (page.invite?.kind === "invite" && page.invite.ask) setAsking(true);
                else void step<AppInvitedAfterCall>("invite", "invite", `${path}/invite`, {}, (data) => (isInvitedAfterCall(data) ? data.notice : null));
              }}
            />
          ) : page.invite ? (
            <Sentence parts={page.invite.words} />
          ) : null}
        </Card>
      ) : null}

      {/* Her notes about this customer, open: this call's own note first (plans/164, rule 12), under "My note on this
          call"; then her lasting note about them, only where she has written one (as on the website: two empty boxes
          were "confusing", the founder, 24 December 2026); and the calls before this one folded shut. A missed or cancelled call has no note: the lasting
          note alone. (A server from before that plan sends no call notes: a touch on her lasting note then writes
          this call's day on a new line to type under, plans/139, rule 7.) */}
      {page.note && callNotes?.own ? <NotePage key={callNotes.own.id} path={path} step="call-note" note={{ title: page.note.title, text: callNotes.own.text, max: page.note.max }} call={{ at: callNotes.own.at, words: callNotes.own.words }} heading={notesWords.thisCall} prompt={typeof page.ownNoteHint === "string" && page.ownNoteHint !== "" ? page.ownNoteHint : undefined} onRefused={afterNote} /> : null}
      {page.note ? <LastingNote always={!callNotes?.own} path={path} note={page.note} callAt={page.callNotes === undefined ? page.callAt : undefined} heading={page.note.title} onRefused={afterNote} /> : null}
      {page.note && callNotes?.own ? <CallNotes title={page.note.title} max={page.note.max} calls={callNotes.earlier} open={0} onRefused={afterNote} /> : null}

      {/* (Nothing before the follow that comes by itself: "Unfollow" on her page is the way out. The founder, 21 December 2026.) */}
      {follow && follow.box !== "to-come" ? (
        <Card>
          {follow.words ? <Words>{follow.words}</Words> : null}
          {saying("follow")}
          {follow.online ? (
            <>
              <Button label={follow.online.label} kind="plain" busy={busy === "online"} disabled={busy !== null} onPress={() => void step<AppFollowDone>("online", "follow", `/api/app/hosts/${follow.handle}/choices`, { tellOnline: true }, followWords)} />
              <Words soft>{follow.online.small}</Words>
            </>
          ) : null}
          {follow.box === "offer" ? (
            <Button label={follow.button} kind="plain" busy={busy === "follow"} disabled={busy !== null} onPress={() => void step<AppFollowDone>("follow", "follow", `/api/app/hosts/${follow.handle}/follow`, {}, followWords)} />
          ) : (
            <View style={styles.followLine}>
              {follow.standing ? <Text style={[styles.small, styles.bold, { color: colors.text }]}>{follow.standing}</Text> : null}
              <TextLink label={follow.button} onPress={() => void step<AppFollowDone>("follow", "follow", `/api/app/hosts/${follow.handle}/unfollow`, {}, followWords)} />
            </View>
          )}
        </Card>
      ) : said?.about === "follow" ? (
        saying("follow")
      ) : null}

      {/* What is owed for a call now that was paid for afterwards is paid on the call's page (plans/85-call-now-pay-after.md, decision 8). */}
      {payOwed ? <Button label={payOwed} onPress={() => router.push({ pathname: "/calls/[id]", params: { id: page.id } })} /> : null}

      {page.bookAgain ? <TextLink label={page.bookAgain.label} onPress={() => router.push(`/h/${page.bookAgain!.handle}`)} /> : null}

      {/* "Write to …": only where the server offers it, on the website's own condition and while messages are in the app. */}
      {typeof page.write === "string" && page.write !== "" ? <WriteTo label={page.write} callId={page.id} /> : null}

      {/* (A server from before plans/153: as it offers them.) */}
      {!summary && page.afterEnd ? <TextLink label={page.afterEnd.label} onPress={() => router.push({ pathname: "/ended", params: { call: page.id } })} /> : null}
      {!summary && page.report ? <TextLink label={page.report.label} onPress={toReport} /> : null}
      {!summary ? saying("block") : null}
      {!summary && block ? <Button label={block.label} kind="danger" busy={busy === "block"} disabled={busy !== null} onPress={() => askBlock(block)} /> : null}

      {page.cancelled ? <Sentence parts={page.cancelled} /> : null}

      {/* Asking for a refund (one line, closed until pressed), and a request with its answer. A host's own refund of a payment is under "Details". */}
      {refund ? <RefundBox id={page.id} refund={refund} onSettled={load} show="request" guard={refundGuard} tucked={Boolean(actions && !actions.front)} asked={refundAsked} /> : null}
      {/* Everything the line about the money (beside the call's time, at the top) is worked out from, closed until it is pressed. */}
      {summary ? <TextLink label={`${signs.fold(showDetails)} ${summary.details}`} name={summary.details} onPress={() => setDetailsOpen(!showDetails)} /> : null}
      {/* (Her refund form stays where it is while "Details" is closed, drawing nothing: a refund sent with no clear answer yet keeps its number, so that pressing again can only count once.) */}
      <Details page={page} open={showDetails}>
        {refund ? <RefundBox id={page.id} refund={refund} onSettled={load} show={showDetails ? "payments" : "none"} guard={refundGuard} /> : null}
      </Details>
    </Page>
  );
}

/** Under "Details": who ended the call and how that is charged, a receipt for each payment, the record, and when each of them was connected. */
function Details({ page, open, children }: { page: AppResults; open: boolean; /** The host's own refund of each payment: always kept, whether or not it draws anything. */ children?: ReactNode }) {
  return (
    <>
      {open ? <DetailsTop page={page} /> : null}
      {children}
      {open ? <DetailsRest page={page} /> : null}
    </>
  );
}

function DetailsTop({ page }: { page: AppResults }) {
  return (
    <>
      {page.ended ? (
        <Notice>
          <Sentence parts={page.ended} />
        </Notice>
      ) : null}

      {page.receipts.map((receipt, index) => (
        <Receipt key={index} receipt={receipt} />
      ))}
    </>
  );
}

function DetailsRest({ page }: { page: AppResults }) {
  const colors = useColors();
  const { record, periods } = page;
  // Only what the two people need (the founder, 21 December 2026): a record that is not final or needs review says
  // so, and the time together stands here where no receipt says it. Mostly there is nothing to draw.
  const any = record.label || record.note || record.byHand || record.totals.length > 0 || record.small;
  return (
    <>
      {any ? (
        <Card>
          {record.label ? <Heading>{record.label}</Heading> : null}
          {record.note ? <Words soft>{record.note}</Words> : null}
          {record.byHand ? <Words>{record.byHand}</Words> : null}
          {record.totals.map((total) => (
            <Line key={total.label} label={total.label}>
              {total.value}
            </Line>
          ))}
          {record.small ? <Text style={[styles.small, { color: colors.soft }]}>{record.small}</Text> : null}
        </Card>
      ) : null}

      {/* (A server from before plans/157 still sends when each was connected.) */}
      {periods ? (
        <Card>
          <Heading>{periods.title}</Heading>
          {periods.groups.map((group) => (
            <View key={group.title}>
              <Text style={[styles.small, styles.bold, { color: colors.text }]}>{group.title}</Text>
              {group.stretches.length === 0 ? <Text style={[styles.small, { color: colors.soft }]}>{periods.none}</Text> : null}
              {group.stretches.map((stretch, index) => (
                <Sentence key={index} parts={stretch} soft seconds />
              ))}
            </View>
          ))}
        </Card>
      ) : null}
    </>
  );
}

/** One payment of the call: what was held, charged or used, when the money is taken, the figures, and what was given back. */
function Receipt({ receipt }: { receipt: AppReceipt }) {
  const colors = useColors();
  return (
    <Card>
      <Heading>{receipt.title}</Heading>
      <Words>{receipt.headline}</Words>
      {receipt.toBe ? <Sentence parts={receipt.toBe} /> : null}
      {receipt.small.map((line) => (
        <Words key={line} soft>
          {line}
        </Words>
      ))}
      {receipt.rows.map((row) => (
        <Line key={row.label} label={row.label}>
          <Sentence parts={row.value} />
        </Line>
      ))}
      {receipt.warnings.map((warning) => (
        <Notice key={warning}>{warning}</Notice>
      ))}
      {receipt.givenBack.map((line, index) => (
        <Text key={index} style={[styles.small, { color: colors.text }]}>
          {line}
        </Text>
      ))}
    </Card>
  );
}

/** A label with its figure under it. */
function Line({ label, children }: { label: string; children: ReactNode }) {
  const colors = useColors();
  return (
    <View>
      <Text style={[styles.small, { color: colors.soft }]}>{label}</Text>
      {typeof children === "string" ? <Words>{children}</Words> : children}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: type.title, fontWeight: "700", lineHeight: 32, letterSpacing: -0.3 },
  small: { fontSize: type.small, lineHeight: 20 },
  bold: { fontWeight: "700" },
  underlined: { textDecorationLine: "underline" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  dotIn: { width: 10, height: 10, borderRadius: 5 },
  words: { flex: 1, fontSize: type.body, lineHeight: 22 },
  followLine: { flexDirection: "row", alignItems: "center", gap: 16 },
  top: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  topWords: { flex: 1 },
});
