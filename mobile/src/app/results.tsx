import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import type { AppBlocked, AppFollowDone, AppInvitedAfterCall, AppRated, AppReceipt, AppRefund, AppResults } from "../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { UNREACHABLE, whereNext, type Answer } from "@/lib/api-rules";
import { sameId } from "@/lib/book-rules";
import { useWatch } from "@/lib/here";
import { forgetKeptFeed } from "@/lib/kept-feed";
import { useOpening } from "@/lib/opening";
import { isRefund } from "@/lib/refund-rules";
import { isInvitedAfterCall, isResults, isRated } from "@/lib/results-rules";
import { isBlocked } from "@/lib/room-rules";
import { WriteTo } from "@/messages/write-to";
import { DatedNotes } from "@/requests/dated-notes";
import { NoteBox } from "@/requests/note-box";
import { RefundBox } from "@/results/refund-box";
import { BackLink, Button, Card, Heading, Loading, Notice, Page, Problem, TextLink, Words } from "@/ui/pieces";
import { Sentence } from "@/ui/sentence";
import { type, useColors } from "@/ui/theme";

type Open = Extract<NonNullable<AppResults["rating"]>, { state: "open" }>;

/**
 * The screen after a call (plans/45-phone-apps/10-after-a-call.md): how long the two talked, a
 * receipt for each payment of the call, the rating, the follow box, the host's private note, the
 * refund box (asked of its own address: plans/45-phone-apps/10b-refunds.md), and the ways on. Which of the call's two people is reading, and everything they are shown, is
 * decided on the server: every sentence, figure and label here is the server's, and the app works
 * nothing out about money or time.
 *
 * A rating cannot be changed, so it is asked once more before it is sent. "Report" and "Block"
 * are the screen of three choices for a call that took place or was ended; a cancelled call has
 * no such screen, so for it the report form and the block step are opened from here.
 */
export default function ResultsScreen() {
  const { call } = useLocalSearchParams<{ call?: string | string[] }>();
  const id = sameId(call);
  // A screen of its own for each call.
  return <Results key={id} id={id} />;
}

function Results({ id }: { id: string }) {
  const colors = useColors();
  const { refresh: askOpening } = useOpening();
  const watch = useWatch();
  const [page, setPage] = useState<AppResults | null>(null);
  /** What the results say about a refund: asked of its own address, beside the page. */
  const [refund, setRefund] = useState<AppRefund | null>(null);
  /** How many readings of the page have come in: what the note box goes by. */
  const [reads, setReads] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const [gone, setGone] = useState(id === "");
  const [pulling, setPulling] = useState(false);
  /** The stars chosen and not yet sent. */
  const [stars, setStars] = useState<number | null>(null);
  const [busy, setBusy] = useState<"rate" | "invite" | "follow" | "online" | "block" | null>(null);
  /** What the server said about the last step, shown beside the part of the screen it belongs to. */
  const [said, setSaid] = useState<{ about: "rate" | "invite" | "follow" | "block"; words: string } | null>(null);
  /** Every reading gets a number when it is asked for; only the answer to the newest is used. */
  const newest = useRef(0);
  const acting = useRef(false);
  const path = `/api/app/calls/${id}`;

  const load = useCallback(async () => {
    if (!id) return;
    const mine = ++newest.current;
    const [answer, about] = await Promise.all([ask<AppResults>(`/api/app/calls/${id}/results`), ask<AppRefund>(`/api/app/calls/${id}/refund`)]);
    if (mine !== newest.current) return;
    if (answer.ok && isResults(answer.data) && answer.data.id === id) {
      setPage(answer.data);
      setReads((count) => count + 1);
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
      setPage(null);
      setProblem(answer.message);
      void askOpening();
    } else {
      setProblem(answer.ok ? UNREACHABLE : answer.message);
    }
  }, [id, askOpening]);

  useFocusEffect(
    useCallback(() => {
      // Read again each time the screen is in front: coming back from the three choices or the report form, things may have changed.
      void load();
      return () => {
        newest.current++;
      };
    }, [load]),
  );

  async function pull() {
    setPulling(true);
    await load();
    setPulling(false);
  }

  /**
   * After a step of the notepad or of the notes with a date. A refusal that says "this person may not be here" (the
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

  /** Blocking is asked once more, in the server's words. (Only on a call with no screen of three choices.) */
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

  const { rating, follow, block } = page;
  // (Came with calls now that are paid for afterwards, plans/85: a server from before it sends none.)
  const payOwed = page.payOwed && typeof page.payOwed.label === "string" && page.payOwed.label !== "" ? page.payOwed.label : null;
  const saying = (about: "rate" | "invite" | "follow" | "block") => (said?.about === about ? <Notice>{said.words}</Notice> : null);
  const followWords = (data: AppFollowDone) => (typeof data.words === "string" ? data.words : null);
  return (
    <Page refreshing={pulling} onRefresh={() => void pull()}>
      <BackLink onBack={back} />
      <View>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.5} style={[styles.title, { color: colors.text }]}>
          {page.title}
        </Text>
        <Text style={[styles.small, { color: colors.soft }]}>
          {page.who} {page.roleWords}
        </Text>
      </View>
      <Sentence parts={page.booked} soft seconds />
      {problem ? <Notice>{problem}</Notice> : null}

      {rating || said?.about === "rate" ? (
        <Card>
          {saying("rate")}
          {rating?.state === "open" ? (
            <>
              <Heading>{rating.title}</Heading>
              <Words soft>{rating.hint}</Words>
              <View accessibilityRole="radiogroup" accessibilityLabel={rating.title}>
                {rating.choices.map((choice) => {
                  const chosen = stars === choice.stars;
                  return (
                    <Pressable key={choice.stars} accessibilityRole="radio" accessibilityState={{ selected: chosen, checked: chosen }} accessibilityLabel={choice.label} onPress={() => setStars(choice.stars)} style={styles.row}>
                      <View style={[styles.dot, { borderColor: chosen ? colors.accent : colors.edge }]}>{chosen ? <View style={[styles.dotIn, { backgroundColor: colors.accent }]} /> : null}</View>
                      <Text style={[styles.words, { color: colors.text }]}>{choice.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <Button label={rating.send} busy={busy === "rate"} disabled={busy !== null || stars === null} onPress={() => askRate(rating)} />
            </>
          ) : rating ? (
            <Words soft={rating.state !== "given"}>{rating.words}</Words>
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

      {page.note ? <NoteBox path={path} note={page.note} reading={reads} onSettled={afterNote} /> : null}
      {/* Her notes with a date about this customer, under the notepad as on the website (plans/69-home-page-in-order.md, decision 3). */}
      {page.datedNotes ? <DatedNotes path={path} notes={page.datedNotes} onSettled={afterNote} /> : null}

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

      {page.ended ? (
        <Notice>
          <Sentence parts={page.ended} />
        </Notice>
      ) : null}

      {/* What is owed for a call now that was paid for afterwards is paid on the call's page (plans/85-call-now-pay-after.md, decision 8). */}
      {payOwed ? <Button label={payOwed} onPress={() => router.push({ pathname: "/calls/[id]", params: { id: page.id } })} /> : null}

      {page.bookAgain ? <TextLink label={page.bookAgain.label} onPress={() => router.push(`/h/${page.bookAgain!.handle}`)} /> : null}

      {/* "Write to …": only where the server offers it, on the website's own condition and while messages are in the app. */}
      {typeof page.write === "string" && page.write !== "" ? <WriteTo label={page.write} callId={page.id} /> : null}

      {page.afterEnd ? <TextLink label={page.afterEnd.label} onPress={() => router.push({ pathname: "/ended", params: { call: page.id } })} /> : null}
      {page.report ? <TextLink label={page.report.label} onPress={() => router.push({ pathname: "/report", params: { call: page.id } })} /> : null}
      {saying("block")}
      {block ? <Button label={block.label} kind="danger" busy={busy === "block"} disabled={busy !== null} onPress={() => askBlock(block)} /> : null}

      {page.cancelled ? <Sentence parts={page.cancelled} /> : null}

      {refund ? <RefundBox id={page.id} refund={refund} onSettled={load} /> : null}

      {page.receipts.map((receipt, index) => (
        <Receipt key={index} receipt={receipt} />
      ))}
      {page.free ? <Words soft>{page.free}</Words> : null}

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
    </Page>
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
});
