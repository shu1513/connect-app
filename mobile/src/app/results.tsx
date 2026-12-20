import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import type { AppBlocked, AppFollowDone, AppInvitedAfterCall, AppRated, AppReceipt, AppRefund, AppResults } from "../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { UNREACHABLE, whereNext, type Answer } from "@/lib/api-rules";
import { sameId } from "@/lib/book-rules";
import { useWatch } from "@/lib/here";
import { localSpan } from "@/lib/home-rules";
import { forgetKeptFeed } from "@/lib/kept-feed";
import { useOpening } from "@/lib/opening";
import { isRefund } from "@/lib/refund-rules";
import { isInvitedAfterCall, isResults, isRated } from "@/lib/results-rules";
import { useStarsSoon } from "@/lib/stars-soon";
import { Stars, type OpenStars } from "@/results/stars";
import { isBlocked } from "@/lib/room-rules";
import { WriteTo } from "@/messages/write-to";
import { NotePage } from "@/requests/note-page";
import { RefundBox } from "@/results/refund-box";
import { BackLink, Button, Card, Heading, Loading, Notice, Page, Problem, TextLink, Words } from "@/ui/pieces";
import { Sentence } from "@/ui/sentence";
import { type, useColors } from "@/ui/theme";

type Open = OpenStars;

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
 * A rating cannot be changed, so it is asked once more before it is sent; so is a block. After a booked call that
 * one of the two ended with "End call now", "Report" and "Block" stand in front as buttons. (A server from before
 * plans/153 sends no `summary`: "Report" and "Block" are then drawn as it offers them, and the details stand open.)
 */
export default function ResultsScreen() {
  const { call, plain } = useLocalSearchParams<{ call?: string | string[]; plain?: string }>();
  const id = sameId(call);
  // A screen of its own for each call. (`plain`: opened from the screen that stands in for this one when it is refused; see `load`.)
  return <Results key={id} id={id} plain={plain === "1"} />;
}

function Results({ id, plain }: { id: string; plain: boolean }) {
  const colors = useColors();
  const { refresh: askOpening } = useOpening();
  const watch = useWatch();
  const [page, setPage] = useState<AppResults | null>(null);
  /** What the results say about a refund: asked of its own address, beside the page. */
  const [refund, setRefund] = useState<AppRefund | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [gone, setGone] = useState(id === "");
  const [pulling, setPulling] = useState(false);
  /** The stars chosen and not yet sent. */
  const [stars, setStars] = useState<number | null>(null);
  const [busy, setBusy] = useState<"rate" | "invite" | "follow" | "online" | "block" | null>(null);
  /** What the server said about the last step, shown beside the part of the screen it belongs to. */
  const [said, setSaid] = useState<{ about: "rate" | "invite" | "follow" | "block"; words: string } | null>(null);
  /** The three dots, and "Details": closed until pressed. (Null: "Details" as the server says it stands.) */
  const [moreOpen, setMoreOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState<boolean | null>(null);
  /** Every reading gets a number when it is asked for; only the answer to the newest is used. */
  const newest = useRef(0);
  const acting = useRef(false);
  /** One step about a refund at a time, across the two places its box is drawn in. */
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
    const [answer, about] = await Promise.all([ask<AppResults>(`/api/app/calls/${id}/results`), ask<AppRefund>(`/api/app/calls/${id}/refund`)]);
    if (mine !== newest.current) return;
    if (answer.ok && isResults(answer.data) && answer.data.id === id) {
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
        setProblem(about.ok ? UNREACHABLE : about.message);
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
      setProblem(answer.ok ? UNREACHABLE : answer.message);
    }
  }, [id, plain, askOpening]);

  useFocusEffect(
    useCallback(() => {
      // Read again each time the screen is in front: coming back from the three choices or the report form, things may have changed.
      void load();
      return () => {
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
   * the screen at once, as on "People you have talked to": it must not wait for a reading that may not get through.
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
    setSaid({ about, words: heard ?? UNREACHABLE });
    // Something is wrong with the sign-in or this copy of the app: the opening question says what.
    if (!answer.ok && answer.code !== "not_valid" && answer.code !== "unreachable" && answer.code !== "paused" && answer.code !== "not_found") void askOpening();
    await load();
    acting.current = false;
    setBusy(null);
  }

  /** A rating is final: the question is asked once more, in the server's words, and a "yes" only counts while this screen is still the one in front. */
  function askRate(rating: Open) {
    const choice = rating.choices.find((one) => one.stars === stars);
    if (!choice) return;
    const still = watch();
    Alert.alert(rating.title, choice.sure, [
      { text: rating.no, style: "cancel" },
      {
        text: rating.send,
        onPress: () => {
          if (still()) void step<AppRated>("rate", "rate", `${path}/rate`, { stars: choice.stars }, (data) => (isRated(data) ? data.notice : null));
        },
      },
    ]);
  }

  /** Blocking is asked once more, in the server's words. */
  function askBlock(block: NonNullable<AppResults["block"]>) {
    const still = watch();
    Alert.alert(block.label, block.sure, [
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
  if (gone) {
    return (
      <Page title="Not found">
        <Words soft>There is no call here, or it is not yours.</Words>
        <Button label="Back" kind="plain" onPress={back} />
      </Page>
    );
  }
  if (!page) return problem ? <Problem words={problem} onRetry={() => void load()} onBack={back} /> : <Loading />;

  const { rating, follow, block, summary } = page;
  const actions = summary?.actions ?? null;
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
          {summary ? <Text style={[styles.small, { color: colors.soft }]}>{localSpan(summary.when.at, summary.when.minutes)}</Text> : <Sentence parts={page.booked} soft />}
        </View>
        {actions && !actions.front ? (
          <Pressable accessibilityRole="button" accessibilityLabel={summary?.more} accessibilityState={{ expanded: moreOpen }} hitSlop={6} onPress={() => setMoreOpen((open) => !open)} style={[styles.more, { borderColor: colors.line }]}>
            <Text style={[styles.dots, { color: colors.text }]}>⋯</Text>
          </Pressable>
        ) : null}
      </View>
      {actions && !actions.front ? saying("block") : null}
      {actions && !actions.front && moreOpen ? (
        <Card tight>
          <TextLink label={actions.report} onPress={toReport} />
          <Button label={actions.block.label} kind="danger" busy={busy === "block"} disabled={busy !== null} onPress={() => askBlock(actions.block)} />
        </Card>
      ) : null}
      {problem ? <Notice>{problem}</Notice> : null}

      {/* After a booked call that one of the two ended with "End call now": "Report" and "Block" in front, with nothing said under them. */}
      {actions?.front ? (
        <>
          <Button label={actions.report} kind="plain" disabled={busy !== null} onPress={toReport} />
          {saying("block")}
          <Button label={actions.block.label} kind="danger" busy={busy === "block"} disabled={busy !== null} onPress={() => askBlock(actions.block)} />
        </>
      ) : null}

      {/* The stars, when the call can be rated; what was given, once it is. Nothing is said while it cannot be rated. */}
      {/* (For the second or two before the stars are there, "soon": no box and no words. They simply appear.) */}
      {rating?.state === "open" || rating?.state === "given" || said?.about === "rate" ? (
        <Card>
          {saying("rate")}
          {rating?.state === "open" ? (
            <Stars rating={rating} chosen={stars} onChoose={setStars} busy={busy === "rate"} disabled={busy !== null} onSend={() => askRate(rating)} />
          ) : rating?.state === "given" ? (
            <Words>{rating.words}</Words>
          ) : null}
        </Card>
      ) : null}

      {/* For the host, right after a call: inviting this customer to her membership while the call is fresh (plans/124). */}
      {page.invite || said?.about === "invite" ? (
        <Card>
          {saying("invite")}
          {page.invite?.kind === "invite" ? (
            <Button
              label={page.invite.button}
              busy={busy === "invite"}
              disabled={busy !== null}
              onPress={() => void step<AppInvitedAfterCall>("invite", "invite", `${path}/invite`, {}, (data) => (isInvitedAfterCall(data) ? data.notice : null))}
            />
          ) : page.invite ? (
            <Sentence parts={page.invite.words} />
          ) : null}
        </Card>
      ) : null}

      {/* Her notes about this customer, open: a touch writes this call's day on a new line to type under (plans/139, rule 7). */}
      {page.note ? <NotePage path={path} note={page.note} callAt={page.callAt} onRefused={afterNote} /> : null}

      {follow ? (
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

      {/* One line about the money, and under it everything the line is worked out from, closed until it is pressed. */}
      {summary?.money ? <Text style={[styles.money, { color: colors.text }]}>{summary.money}</Text> : null}
      {/* Asking for a refund (one line, closed until pressed), and a request with its answer: under the line about the money. A host's own refund of a payment is under "Details". */}
      {refund ? <RefundBox id={page.id} refund={refund} onSettled={load} show="request" guard={refundGuard} /> : null}
      {summary ? <TextLink label={`${showDetails ? "▾" : "▸"} ${summary.details}`} name={summary.details} onPress={() => setDetailsOpen(!showDetails)} /> : null}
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
  return (
    <>
      <Card>
        <Heading>{page.record.label}</Heading>
        <Words soft>{page.record.note}</Words>
        {page.record.byHand ? <Words>{page.record.byHand}</Words> : null}
        {page.record.totals.map((total) => (
          <Line key={total.label} label={total.label}>
            {total.value}
          </Line>
        ))}
        <Text style={[styles.small, { color: colors.soft }]}>{page.record.small}</Text>
      </Card>

      <Card>
        <Heading>{page.periods.title}</Heading>
        {page.periods.groups.map((group) => (
          <View key={group.title}>
            <Text style={[styles.small, styles.bold, { color: colors.text }]}>{group.title}</Text>
            {group.stretches.length === 0 ? <Text style={[styles.small, { color: colors.soft }]}>{page.periods.none}</Text> : null}
            {group.stretches.map((stretch, index) => (
              <Sentence key={index} parts={stretch} soft seconds />
            ))}
          </View>
        ))}
      </Card>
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
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  dotIn: { width: 10, height: 10, borderRadius: 5 },
  words: { flex: 1, fontSize: type.body, lineHeight: 22 },
  followLine: { flexDirection: "row", alignItems: "center", gap: 16 },
  top: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  topWords: { flex: 1 },
  more: { minWidth: 48, minHeight: 48, borderRadius: 24, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  dots: { fontSize: 22, lineHeight: 26, fontWeight: "700" },
  money: { fontSize: type.body, lineHeight: 24, fontWeight: "700" },
});
