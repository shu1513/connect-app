import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { AppMemberBook, AppMemberBooked } from "../../../../src/lib/app-door/types";
import { say } from "../../../../src/lib/home/say";
import { ask, unreachable } from "@/lib/api";
import { ConfirmIdBox, IdConfirmedLine } from "@/hosts/confirm-id-box";
import { BookingHeading } from "@/hosts/heading";
import { chosenTime } from "@/lib/book-rules";
import { useWatch } from "@/lib/here";
import { localSpan } from "@/lib/home-rules";
import { useLanguage, useWords } from "@/lib/language";
import { useSigns } from "@/ui/signs";
import { isMemberBook, isMemberBooked } from "@/lib/membership-rules";
import { useOpening } from "@/lib/opening";
import { BackLink, Button, Card, Heading, Loading, NotFound, Notice, Page, Problem, Words } from "@/ui/pieces";
import { Sentence } from "@/ui/sentence";
import { type, useColors } from "@/ui/theme";

type Ready = Extract<AppMemberBook, { kind: "ok" }>;

/**
 * What a member reads before booking a call from their membership's time, and the button that
 * books it (plans/45-phone-apps/13-memberships.md, decisions 6 and 9). Every word and figure is
 * the server's, the same as on the website's page: what the call uses of the month, that a first
 * booking takes a month's held money, and what ending the call oneself costs.
 *
 * The booking goes back with the version of those words exactly as the server gave it. If the
 * words have changed meanwhile the server books nothing and says so; the summary is then read
 * again, with the new words to read and the button to press again. The app holds no copy of the
 * words and no version of its own.
 *
 * The few lines the screen says by itself are in the reader's language (plans/171, part 4, piece 4c): its own
 * three (the area "member-book-app", which names no membership), and the ones it shares with the request box
 * and a host's screen ("Full details", "(30 minutes)", "Try again", the line under "Not found").
 */
export default function MemberBookScreen() {
  const params = useLocalSearchParams<{ handle?: string | string[]; start?: string | string[]; length?: string | string[] }>();
  const handle = typeof params.handle === "string" && /^[A-Za-z0-9_-]+$/.test(params.handle) ? params.handle : "";
  const time = chosenTime(params.start, params.length);
  // A screen of its own for each host and each time.
  return <OneSummary key={`${handle} ${time?.start} ${time?.length}`} handle={handle} time={time} />;
}

function OneSummary({ handle, time }: { handle: string; time: { start: string; length: number } | null }) {
  const colors = useColors();
  const signs = useSigns();
  const language = useLanguage();
  const own = useWords("member-book-app");
  const book = useWords("booking");
  const app = useWords("app");
  // The line under "Not found" is a host's screen's own (a sentence stands once): the area "host-page".
  const { notHere } = useWords("host-page");
  const { refresh: askOpening } = useOpening();
  const watch = useWatch();
  const [summary, setSummary] = useState<AppMemberBook | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  // "Full details": closed until the person opens it. It holds whether the host is a business or a private person (as on the website).
  const [detailsOpen, setDetailsOpen] = useState(false);
  /**
   * A booking that was sent without an answer coming back: it may have been made, and a month's money may have
   * been taken for it. Until the server has said what became of it, the screen shows exactly what was sent;
   * trying again sends the very same booking, so the two can only ever be one.
   */
  const [unsure, setUnsure] = useState<{ shown: Ready; body: Record<string, unknown> } | null>(null);
  /** The booking this screen made, once the server has said so. */
  const [made, setMade] = useState<string | null>(null);
  /** This screen showed the ID check just before (plans/200, rule 6): the booking then says, in green, that it is confirmed. */
  const [fromCheck, setFromCheck] = useState(false);
  const frozen = useRef(false);
  const newest = useRef(0);
  const busy = useRef(false);
  const path = `/api/app/hosts/${handle}/member-book`;

  const load = useCallback(async () => {
    // While a sending is unsettled, or done, the summary is not read again: what was sent stays on the screen.
    if (frozen.current) return;
    const mine = ++newest.current;
    if (!handle || !time) {
      setGone(true);
      return;
    }
    const answer = await ask<AppMemberBook>(`${path}?length=${time.length}&start=${encodeURIComponent(time.start)}`);
    if (mine !== newest.current || frozen.current) return;
    if (answer.ok && isMemberBook(answer.data)) {
      if (answer.data.kind === "confirm_id" && answer.data.id) setFromCheck(true);
      setSummary(answer.data);
      setProblem(null);
      setGone(false);
    } else if (!answer.ok && answer.code === "not_found") {
      setSummary(null);
      setGone(true);
    } else if (!answer.ok && answer.code !== "unreachable") {
      // Not for this person as things stand (paused, switched off for the apps, signed out): the server's sentence.
      setSummary(null);
      setGone(false);
      setProblem(answer.message);
      if (answer.code !== "paused" && answer.code !== "switched_off") void askOpening();
    } else {
      setGone(false);
      setProblem(answer.ok ? unreachable() : answer.message);
    }
  }, [handle, time, path, askOpening]);

  useFocusEffect(
    useCallback(() => {
      if (made) router.replace(`/bookings/${made}`);
      else void load();
    }, [load, made]),
  );

  const back = () => (router.canGoBack() ? router.back() : router.replace(handle ? `/h/${handle}` : "/"));

  /** Books, or (`again`) sends an unsettled booking once more exactly as it was. */
  async function send(what: { shown: Ready; body: Record<string, unknown> }, again: boolean) {
    if (busy.current) return;
    busy.current = true;
    const still = watch();
    frozen.current = true;
    setSending(true);
    setSaid(null);
    const answer = await ask<AppMemberBooked>(path, { body: what.body });
    if (answer.ok && isMemberBooked(answer.data)) {
      // The booking exists, whatever became of it (booked, waiting for its month's payment, or ended): its own
      // screen says which, in the server's words, and takes this one's place.
      setUnsure(null);
      setMade(answer.data.id);
      if (still()) router.replace(`/bookings/${answer.data.id}`);
    } else if (!answer.ok && answer.code !== "unreachable" && !(again && answer.code !== "not_valid" && answer.code !== "not_found")) {
      // Refused, in the server's own sentence: nothing was booked ("the words changed", the time is gone, not
      // enough time left). The summary is read again, with what holds now.
      frozen.current = false;
      setUnsure(null);
      setSaid(answer.message);
      if (answer.code === "not_found") {
        setSummary(null);
        setGone(true);
      } else {
        await load();
      }
    } else {
      // It may or may not have been made. Never said as booked, never as refused.
      setUnsure(what);
      setSaid(answer.ok ? unreachable() : answer.message);
    }
    busy.current = false;
    setSending(false);
  }

  if (made) {
    return (
      <Page title={own.made}>
        <Button label={own.open} onPress={() => router.replace(`/bookings/${made}`)} />
      </Page>
    );
  }
  if (gone) return <NotFound words={notHere} onBack={back} />;
  if (!summary) return problem ? <Problem words={problem} onRetry={() => void load()} onBack={back} /> : <Loading />;
  if (summary.kind === "gone") {
    return (
      <Page title={summary.title}>
        {said ? <Notice>{said}</Notice> : null}
        <Button label={summary.button} kind="plain" onPress={back} />
      </Page>
    );
  }
  // The ID check comes first: its box, with no title, as under a chosen time (plans/200, rule 9).
  if (summary.kind === "confirm_id" && summary.id) {
    return (
      <Page>
        <BackLink onBack={back} />
        {problem ? <Notice>{problem}</Notice> : null}
        <ConfirmIdBox box={summary.id} onRead={load} whole />
      </Page>
    );
  }
  // (A server from before plans/200 sends no box: its words, and the way to the ID screen.)
  if (summary.kind === "confirm_id") {
    return (
      <Page title={summary.title}>
        <Words>{summary.words}</Words>
        <Words soft>{summary.small}</Words>
        <Button label={summary.button} onPress={() => router.push("/identity")} />
      </Page>
    );
  }

  const shown = unsure?.shown ?? summary;
  return (
    <Page>
      {unsure ? null : <BackLink onBack={back} />}
      {fromCheck && shown.confirmed ? <IdConfirmedLine words={shown.confirmed} /> : null}
      <Text accessibilityRole="header" maxFontSizeMultiplier={1.5} style={[styles.title, { color: colors.text }]}>
        {shown.title}
      </Text>
      <BookingHeading heading={shown.heading} />
      {problem ? <Notice>{problem}</Notice> : null}
      {unsure ? (
        <Notice>
          {said ?? unreachable()}
          {"\n\n"}
          {own.unsure}
        </Notice>
      ) : said ? (
        <Notice>{said}</Notice>
      ) : null}
      <Card>
        <View>
          <Words>
            <Text style={styles.bold}>{localSpan(shown.startsAt, shown.minutes)}</Text> {say(book.minutesInBrackets, { minutes: shown.minutes }, language).replace(/ /g, "\u00a0")}{shown.membersOnly ? ` · ${shown.membersOnly}` : ""}
          </Words>
        </View>
        <View>
          <Text style={[styles.label, { color: colors.soft }]}>{shown.paid.label}</Text>
          <Words>
            <Text style={styles.bold}>{shown.paid.words}</Text>
          </Words>
        </View>
      </Card>
      <Card>
        <Heading>{shown.pointsTitle}</Heading>
        {shown.points.map((point, index) => (
          <Sentence key={index} parts={point} lead="• " />
        ))}
        {shown.seller ? (
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: detailsOpen }} accessibilityLabel={book.fullDetails} onPress={() => setDetailsOpen(!detailsOpen)} style={styles.fold}>
            <Words>
              {signs.fold(detailsOpen)} <Text style={styles.link}>{book.fullDetails}</Text>
            </Words>
          </Pressable>
        ) : null}
        {detailsOpen && shown.seller ? <Words soft>{shown.seller}</Words> : null}
      </Card>
      {unsure ? (
        <Button label={app.tryAgain} busy={sending} onPress={() => void send(unsure, true)} />
      ) : (
        <Button
          label={shown.button}
          busy={sending}
          onPress={() =>
            // What the summary showed goes back exactly as it was given: the time, the price and the cancelling rule, the
            // version of the words, and the key that makes two sendings one booking.
            void send({ shown, body: { start: shown.startsAt, length: shown.minutes, requestKey: shown.requestKey, wordsVersion: shown.wordsVersion, seen: shown.seen } }, false)
          }
        />
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: type.title, fontWeight: "700", lineHeight: 32, letterSpacing: -0.3 },
  label: { fontSize: type.small, lineHeight: 20 },
  bold: { fontWeight: "700" },
  fold: { minHeight: 44, justifyContent: "center" },
  link: { textDecorationLine: "underline" },
});
