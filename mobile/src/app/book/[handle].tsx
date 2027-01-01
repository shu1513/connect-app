import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { AppBookSent, AppBookSummary } from "../../../../src/lib/app-door/types";
import { ask, unreachable } from "@/lib/api";
import { say } from "../../../../src/lib/home/say";
import { ConfirmIdBox, IdConfirmedLine } from "@/hosts/confirm-id-box";
import { BookingHeading } from "@/hosts/heading";
import { RequestBox } from "@/hosts/request-box";
import { cardFold, chosenKept, chosenTime, foldedPoints, isBookSummary, isId, nowLength, tickedFor } from "@/lib/book-rules";
import { useWatch } from "@/lib/here";
import { localSpan } from "@/lib/home-rules";
import { useLanguage, useWords } from "@/lib/language";
import { useSigns } from "@/ui/signs";
import { chosenLength } from "@/lib/now-rules";
import { useOpening } from "@/lib/opening";
import { askForNotices } from "@/lib/phone-notices";
import { BackLink, Button, Card, Field, Heading, Loading, Notice, Page, Problem, Tick, Words } from "@/ui/pieces";
import { Sentence } from "@/ui/sentence";
import { type, useColors } from "@/ui/theme";
import { markAskedHere } from "@/lib/straight-in";

/** A summary that can be sent: for a time ("ok"), or for a call right now ("now"), which has no time and takes no note. */
type Ready = Extract<AppBookSummary, { kind: "ok" } | { kind: "now" }>;
/** A request as it was sent: what the person saw, and exactly what went to the server. */
type Sent = { shown: Ready; note: string; ticked: boolean; body: Record<string, unknown> };

/**
 * What a customer reads before asking a host for a call at a time, and the button that sends the
 * request (plans/45-phone-apps/06-asking-for-a-call.md). Every word, price and deadline on it is
 * the server's, the same as on the website's page; the app adds nothing up.
 *
 * For a paid call the box about the card must be ticked here, before anything is sent: the tick
 * travels with the request, with the version of the words it was given for. Nothing is held or
 * charged by sending.
 *
 * The same screen asks for a call right now, with a host who is available now
 * (plans/45-phone-apps/11-available-now.md, decision 7): an instant request is a request with
 * other clocks. It is opened with `now=1` and a length, reads and sends at the address for calls
 * now, and shows the same things without a time and without a note. Where a call now has no length and
 * is paid for after the call (plans/85-call-now-pay-after.md), it is opened with `now=1` alone: the
 * server's summary then says so (`payAfter`), no length is shown and none is sent.
 *
 * The screen's own sentences (the few that are not the server's) are in the language in effect (plans/171,
 * piece 2g; the area "booking"), for a time and for a call right now alike.
 */
export default function BookScreen() {
  const params = useLocalSearchParams<{ handle?: string | string[]; start?: string | string[]; length?: string | string[]; now?: string | string[]; kept?: string | string[]; old?: string | string[] }>();
  // Only a handle of plain letters is asked for; anything else leads to no page.
  const handle = typeof params.handle === "string" && /^[A-Za-z0-9_-]+$/.test(params.handle) ? params.handle : "";
  const now = params.now === "1";
  const nowLength = now ? chosenLength(params.length) : null;
  // A time the host keeps for this person (plans/45-phone-apps/15b): its id alone says when it is and how long.
  const kept = params.now === "1" ? null : chosenKept(params.kept);
  const time = params.now === "1" || kept ? null : chosenTime(params.start, params.length);
  // A time (one the host keeps for this person, or one from a link) is asked for with the box that stands under her
  // calendar: the card on the same screen, and no box to tick (plans/121-saved-cards.md, plans/122-book-on-the-calendar.md).
  // A call right now keeps the screen below, and so does `old=1`: what the box leads to when the server's answer
  // has no card part (a server from before).
  if (!now && params.old !== "1" && handle && (time || kept)) return <WithBox key={`${handle} ${time?.start} ${time?.length} ${kept}`} handle={handle} time={time} kept={kept} />;
  // A screen of its own for each host and each time: nothing typed or ticked for one is left standing for another.
  return <OneSummary key={`${handle} ${time?.start} ${time?.length} ${now} ${nowLength} ${kept}`} handle={handle} time={time} now={now} nowLength={nowLength} kept={kept} />;
}

/** A time asked for on a screen of its own: the request box, which here also names the host, the time and the price. */
function WithBox({ handle, time, kept }: { handle: string; time: { start: string; length: number } | null; kept: string | null }) {
  const back = () => (router.canGoBack() ? router.back() : router.replace(`/h/${handle}`));
  return (
    <Page>
      <BackLink onBack={back} />
      <RequestBox handle={handle} time={time} kept={kept} whole onBack={back} />
    </Page>
  );
}

function OneSummary({ handle, time, now, nowLength, kept }: { handle: string; time: { start: string; length: number } | null; now: boolean; nowLength: number | null; kept: string | null }) {
  const colors = useColors();
  const signs = useSigns();
  // The screen's own sentences, and the small ones every screen says alike, in the language in effect.
  const book = useWords("booking");
  const app = useWords("app");
  const hostPage = useWords("host-page");
  const { refresh: askOpening, opening } = useOpening();
  const me = opening.kind === "ready" ? (opening.start.me?.id ?? null) : null;
  const watch = useWatch();
  const [summary, setSummary] = useState<AppBookSummary | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  const [note, setNote] = useState("");
  // The points under "Full details" (plans/75-easier-to-use.md, part 6): folded until the person opens them.
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [cardTermsOpen, setCardTermsOpen] = useState(false);
  // What the box about the card was ticked for (book-rules.ts): the tick holds only while exactly that is on the screen.
  const [agreedTo, setAgreedTo] = useState<string | null>(null);
  const terms = tickedFor(summary);
  const ticked = terms !== null && agreedTo === terms;
  const [said, setSaid] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  /**
   * A request that was sent without an answer coming back: it may have arrived. Until the server has said what
   * became of it, the screen shows exactly what was sent and nothing on it can be changed; trying again sends the
   * very same request, so the two can only ever be one request, on the terms the person saw.
   */
  const [unsure, setUnsure] = useState<Sent | null>(null);
  /** A request that is on its way right now. From the moment the button is pressed, what is being sent is shown and cannot be changed. */
  const [onItsWay, setOnItsWay] = useState<Sent | null>(null);
  /** The request this screen made, once the server has said so: the form is then done with. */
  const [made, setMade] = useState<string | null>(null);
  const frozen = useRef(false);
  const newest = useRef(0);
  const busy = useRef(false);
  /**
   * The key that makes a request sent twice count once: the one the newest summary brought (a key
   * only makes a request for half a day, so an old one is not kept). A second tap, and trying
   * again after the connection failed, are still the same one request: while a sending is
   * unsettled the summary is not read again, and what is sent again is exactly what was sent.
   */
  const key = useRef<string | null>(null);
  /** This screen showed the ID check just before (plans/200, rule 6): the form then says, in green, that it is confirmed. */
  const [fromCheck, setFromCheck] = useState(false);
  const path = `/api/app/hosts/${handle}/${now ? "now" : "book"}`;

  const load = useCallback(async () => {
    // While a sending is unsettled, or done, the summary is not read again: what was sent stays on the screen.
    if (frozen.current) return;
    const mine = ++newest.current;
    if (!handle || (!time && !now && !kept)) {
      setGone(true);
      return;
    }
    const answer = await ask<AppBookSummary>(kept ? `${path}?kept=${kept}` : time ? `${path}?length=${time.length}&start=${encodeURIComponent(time.start)}` : nowLength ? `${path}?length=${nowLength}` : path);
    if (mine !== newest.current || frozen.current) return;
    if (answer.ok && isBookSummary(answer.data)) {
      if (answer.data.kind === "ok" || answer.data.kind === "now") key.current = answer.data.requestKey;
      const now = tickedFor(answer.data);
      // A tick is for what was on the screen when it was given. If that is no longer what is shown, the tick is gone
      // for good: it does not come back when the same terms come back.
      setAgreedTo((was) => (was !== null && was === now ? was : null));
      if (answer.data.kind === "confirm_id" && answer.data.id) setFromCheck(true);
      setSummary(answer.data);
      setProblem(null);
      setGone(false);
    } else if (!answer.ok && answer.code === "not_found") {
      setSummary(null);
      setAgreedTo(null);
      setGone(true);
    } else if (!answer.ok && answer.code !== "unreachable") {
      // Not for this person as things stand (paused, signed out, this copy too old): the sentence, and the opening question says where they belong.
      setSummary(null);
      setAgreedTo(null);
      setGone(false);
      setProblem(answer.message);
      // The opening question is asked for a pause too: the host's page behind this screen then says it at its top.
      void askOpening();
    } else {
      // Not reached: said beside what is on the screen.
      setGone(false);
      setProblem(answer.ok ? unreachable() : answer.message);
    }
  }, [handle, time, now, nowLength, kept, path, askOpening]);

  // When the screen comes to the front: a request this screen has made is opened (its answer may have come while
  // another screen was in front); otherwise the summary is read, also on coming back from the ID check.
  useFocusEffect(
    useCallback(() => {
      if (made) router.replace(`/bookings/${made}`);
      else void load();
    }, [load, made]),
  );

  const back = () => (router.canGoBack() ? router.back() : router.replace(handle ? `/h/${handle}` : "/"));

  /** Sends a request, or (`again`) sends an unsettled one once more exactly as it was. */
  async function send(what: Sent, again: boolean) {
    if (busy.current) return;
    busy.current = true;
    const still = watch();
    // From here until the server has answered, the summary is not read again and nothing on the screen can be changed.
    frozen.current = true;
    setOnItsWay(what);
    setSending(true);
    setSaid(null);
    const answer = await ask<AppBookSent>(path, { body: what.body });
    if (answer.ok && isId(answer.data.id)) {
      // Done. The request's own screen takes this one's place: "back" from there leads to the host's page, not to a
      // form already sent. If the person has left this screen meanwhile, nothing is moved now; the request is
      // opened when they come back to it, and until then the form is not shown again.
      frozen.current = true;
      // (A call now: this is the phone he asked on, the one whose wait turns into this call. plans/151, part 3.)
      if (now) markAskedHere(answer.data.id);
      setUnsure(null);
      setMade(answer.data.id);
      if (still()) {
        router.replace(`/bookings/${answer.data.id}`);
        // A request was sent: one of the two moments the app asks whether it may send notifications (once). Only
        // for the person who is still on this screen; one who has left it is not asked on another.
        if (me) void askForNotices("customer", me);
      }
    } else if (!answer.ok && again && answer.code !== "not_valid" && answer.code !== "not_found") {
      // An unsettled request was sent again and turned away at the door (paused, signed out, this copy too old),
      // before the server looked whether the first sending had arrived. What became of it is still not known: what
      // was sent stays on the screen as it is, to be tried again.
      setSaid(answer.message);
      void askOpening();
    } else if (!answer.ok && answer.code !== "unreachable") {
      // The server's own sentence, and with it the certainty that no request was made (one that had been made is
      // answered as made, whatever else has changed). The form is live again.
      frozen.current = false;
      setUnsure(null);
      setSaid(answer.message);
      // The server has used this key up with its "no": whatever is sent next is a new request, with a new key
      // (the next summary brings one).
      key.current = null;
      if (answer.code === "not_found") {
        // The page is gone: nothing of it stays on the screen to be sent again.
        newest.current++;
        setSummary(null);
        setAgreedTo(null);
        setGone(true);
      } else if (answer.code === "not_valid") {
        // What the form shows is read again: the price or the time may have changed.
        await load();
      } else {
        // Not for this person as things stand (paused, signed out, this copy too old). Nothing of the form stays
        // to be sent again: the sentence is shown, and the opening question says where the person belongs.
        newest.current++;
        setSummary(null);
        setAgreedTo(null);
        // Said in the place of the page, and nowhere else: when the page can be read again, the sentence goes with it.
        setSaid(null);
        setProblem(answer.message);
        void askOpening();
      }
    } else {
      // It may or may not have arrived.
      frozen.current = true;
      setUnsure(what);
      setSaid(answer.ok ? unreachable() : answer.message);
    }
    busy.current = false;
    setOnItsWay(null);
    setSending(false);
  }

  /** The request as the form stands now. What the summary showed goes back as it is; the tick only as the box stands for exactly these terms. */
  function fromForm(ready: Ready): Sent | null {
    if (!key.current) return null;
    const tick = ready.cardTerms ? { cardTerms: ticked, cardTermsVersion: ready.cardTermsVersion } : {};
    // A call right now is sent with its length alone: it has no time yet, and takes no note. One that is paid for
    // after the call has no length either, and none is sent (plans/85-call-now-pay-after.md).
    const body = ready.kind === "now" ? { ...(ready.payAfter ? {} : { length: ready.minutes }), requestKey: key.current, ...tick, seen: ready.seen } : { start: ready.startsAt, length: ready.minutes, note, requestKey: key.current, ...tick, seen: ready.seen, ...(ready.kept ? { kept: ready.kept } : {}) };
    return { shown: ready, note: ready.kind === "now" ? "" : note, ticked, body };
  }

  if (made) {
    return (
      <Page title={book.app.myRequest}>
        <Words>{book.app.made}</Words>
        <Button label={book.app.openRequest} onPress={() => router.replace(`/bookings/${made}`)} />
      </Page>
    );
  }

  const sentView = unsure ?? onItsWay;
  if (sentView) {
    // What is being sent, or was sent without an answer coming back: all of it, exactly as the person saw it when
    // they pressed the button. Nothing here can be changed until the server has said what became of it.
    const was = sentView.shown;
    return (
      // The warning that the request may have arrived is at the top: the page goes there when it appears.
      <Page said={unsure ? (said ?? unreachable()) : null}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.5} style={[styles.title, { color: colors.text }]}>
          {was.title}
        </Text>
        <BookingHeading heading={was.heading} />
        {unsure ? (
          <Notice>
            {said ?? unreachable()}
            {"\n\n"}
            {book.app.maybeArrivedAsShown}
          </Notice>
        ) : null}
        <Card>
          <When summary={was} />
          <Words>
            <Text style={styles.bold}>{was.price}</Text>
          </Words>
        </Card>
        <Card>
          <Heading>{was.pointsTitle}</Heading>
          {was.points.map((point, index) => (
            <Sentence key={index} parts={point} lead="• " />
          ))}
        </Card>
        {was.kind === "ok" || was.cardTerms ? (
          <Card>
            {was.kind === "ok" ? (
              <View>
                <Text style={[styles.label, { color: colors.soft }]}>{book.app.myNote}</Text>
                <Words>{sentView.note.trim() ? sentView.note : book.app.noNote}</Words>
              </View>
            ) : null}
            {was.cardTerms ? (
              <View>
                <Text style={[styles.label, { color: colors.soft }]}>{sentView.ticked ? book.app.ticked : book.app.notTicked}</Text>
                <Words soft>{was.cardTerms}</Words>
              </View>
            ) : null}
          </Card>
        ) : null}
        {unsure ? <Button label={app.tryAgain} busy={sending} onPress={() => void send(unsure, true)} /> : <Button label={was.button} busy onPress={() => {}} />}
      </Page>
    );
  }

  if (gone) {
    return (
      <Page title={hostPage.notFound}>
        {said ? <Notice>{said}</Notice> : null}
        <Words soft>{hostPage.notHere}</Words>
        <Button label={app.back} kind="plain" onPress={back} />
      </Page>
    );
  }
  if (!summary) return problem ? <Problem words={problem} onRetry={() => void load()} onBack={back} /> : <Loading />;

  if (summary.kind !== "ok" && summary.kind !== "now") {
    return (
      <Page said={said}>
        <BackLink onBack={back} />
        {/* (The ID box has no title.) */}
        {summary.kind === "confirm_id" && summary.id ? null : (
          <Text accessibilityRole="header" maxFontSizeMultiplier={1.5} style={[styles.title, { color: colors.text }]}>
            {summary.title}
          </Text>
        )}
        {problem ? <Notice>{problem}</Notice> : null}
        {said ? <Notice>{said}</Notice> : null}
        {summary.kind === "gone" ? <Button label={summary.button} onPress={back} /> : null}
        {summary.kind === "own" ? <Words>{summary.words}</Words> : null}
        {summary.kind === "taken" ? (
          <>
            <Words>{summary.words}</Words>
            <Button label={summary.button} kind="plain" onPress={() => router.replace("/")} />
          </>
        ) : null}
        {/* The ID check comes first: its box, as under a chosen time (plans/200). A server from before sends none: its words, and the way to the ID screen. */}
        {summary.kind === "confirm_id" && summary.id ? <ConfirmIdBox box={summary.id} onRead={load} whole /> : null}
        {summary.kind === "confirm_id" && !summary.id ? (
          <>
            <Words>{summary.words}</Words>
            <Words soft>{summary.small}</Words>
            <Button label={summary.button} onPress={() => router.push("/identity")} />
          </>
        ) : null}
      </Page>
    );
  }

  // One line is in view (two for a time kept for the person) and the others are one press away, word for word (a call
  // right now is not folded). What is in view stands as plain lines; a list that is not folded keeps its dots.
  const points = foldedPoints(summary);
  const lead = points.folded.length > 0 ? "" : "• ";
  // The tick box in two parts (plans/120): two sentences beside the box, the rest one press away under "Card terms".
  // A server from before sends the wording whole, and it is shown whole. The tick stands for all of it either way.
  const fold = cardFold(summary);
  return (
    // What a press was answered with is said at the top, and the page goes there: said beside the button it lay
    // below the screen's edge, and the button seemed to do nothing (plans/61-walk-findings.md).
    <Page said={said}>
      <BackLink onBack={back} />
      {fromCheck && summary.confirmed ? <IdConfirmedLine words={summary.confirmed} /> : null}
      <Text accessibilityRole="header" maxFontSizeMultiplier={1.5} style={[styles.title, { color: colors.text }]}>
        {summary.title}
      </Text>
      <BookingHeading heading={summary.heading} />
      {problem ? <Notice>{problem}</Notice> : null}
      {said ? <Notice>{said}</Notice> : null}

      <Card>
        <When summary={summary} />
        <Words>
          <Text style={styles.bold}>{summary.price}</Text>
        </Words>
        {/* The grey line "A live, private one-on-one video call. It is not recorded. …" (`summary.what`) stood here; the
            founder took it off the screen on 14 December 2026 (plans/120, decision 16). The server still sends it. */}
      </Card>

      <Card>
        <Heading>{summary.pointsTitle}</Heading>
        {points.view.map((point, index) => (
          <Sentence key={index} parts={point} lead={lead} />
        ))}
        {/* Whether she offers calls as a business or as a private person is under "Full details" too, after the points: nobody has to read it, and it is
            there before the person says yes (the founder, 13 December 2026; src/components/seller-line.tsx says why it is not left to the Terms). */}
        {points.folded.length > 0 || summary.seller ? (
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: detailsOpen }} accessibilityLabel={book.fullDetails} onPress={() => setDetailsOpen(!detailsOpen)} style={styles.fold}>
            {/* Underlined, as on the website: it is a thing to press, not a fourth point. */}
            <Words>
              {signs.fold(detailsOpen)} <Text style={styles.link}>{book.fullDetails}</Text>
            </Words>
          </Pressable>
        ) : null}
        {detailsOpen ? points.folded.map((point, index) => <Sentence key={index} parts={point} lead="• " />) : null}
        {detailsOpen && summary.seller ? <Words soft>{summary.seller}</Words> : null}
      </Card>

      {summary.kind === "ok" ? <Field label={summary.note.label} value={note} onChangeText={setNote} maxLength={summary.note.max} multiline numberOfLines={3} textAlignVertical="top" /> : null}
      {summary.cardTerms ? (
        <Tick
          label={fold ? fold.beside : summary.cardTerms}
          checked={ticked}
          onChange={(now) => {
            setAgreedTo(now ? terms : null);
            setSaid(null);
          }}
        />
      ) : null}
      {summary.cardTerms && fold ? (
        <>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: cardTermsOpen }} accessibilityLabel={fold.title} onPress={() => setCardTermsOpen(!cardTermsOpen)} style={styles.fold}>
            <Words>
              {signs.fold(cardTermsOpen)} <Text style={styles.link}>{fold.title}</Text>
            </Words>
          </Pressable>
          {cardTermsOpen ? <Words soft>{fold.more}</Words> : null}
        </>
      ) : null}
      {summary.idLine ? <Words soft>{summary.idLine}</Words> : null}
      <Button
        label={summary.button}
        busy={sending}
        onPress={() => {
          const what = fromForm(summary);
          if (what) void send(what, false);
          // No key at hand (the last one was used up, and the summary could not be read since): read it now.
          else void load();
        }}
      />
    </Page>
  );
}

/**
 * When the call is: the time asked for; or, for a call right now, its length alone. The time stands without the word
 * "When" and without the same moment in the host's time zone, and the price without the word "Price" (the founder,
 * 14 December 2026: nobody should have to read what they can see; plans/120).
 */
function When({ summary }: { summary: Ready }) {
  const colors = useColors();
  const book = useWords("booking");
  const hostPage = useWords("host-page");
  const language = useLanguage();
  if (summary.kind === "now") {
    // No length to show: the call goes on until one of the two ends it (plans/85-call-now-pay-after.md).
    if (summary.payAfter) return null;
    return (
      // "Length" is the word her page has over the same choice (the area "host-page"); the length in words comes
      // from the server, in the reader's language (plans/171, piece 2j). Only a server from before that piece sends
      // none: the screen then writes it as it always did, like the rest of what such a server sends.
      <View>
        <Text style={[styles.label, { color: colors.soft }]}>{hostPage.nowLength}</Text>
        <Words>
          <Text style={styles.bold}>{nowLength(summary) ?? `${summary.minutes} minutes`}</Text>
        </Words>
      </View>
    );
  }
  return (
    <Words>
      {/* (The length in brackets stays on one line: every space in it is one that does not break.) */}
      <Text style={styles.bold}>{localSpan(summary.startsAt, summary.minutes)}</Text> {say(book.minutesInBrackets, { minutes: summary.minutes }, language).replace(/ /g, "\u00a0")}
    </Words>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: type.title, fontWeight: "700", lineHeight: 32, letterSpacing: -0.3 },
  label: { fontSize: type.small, lineHeight: 20 },
  bold: { fontWeight: "700" },
  fold: { minHeight: 44, justifyContent: "center" },
  link: { textDecorationLine: "underline" },
});
