import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert, AppState, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import type { AppNowRequest } from "../../../src/lib/app-door/types";
import { useWatch } from "@/lib/here";
import { clockWords } from "@/lib/home-rules";
import { useNow } from "@/lib/now";
import { secondsLeft } from "@/lib/now-rules";
import { Asker } from "@/requests/asker";
import { IdNeeded } from "@/requests/id-needed";
import { BackLink, Button, Card, Heading, Loading, Notice, Page, Problem, Title, Words } from "@/ui/pieces";
import { type, useColors } from "@/ui/theme";

/**
 * "Available now" for a host (plans/45-phone-apps/11-available-now.md, decisions 1, 3 and 6): the
 * slide (one switch, on or off, with no time to choose: plans/84-available-now-slide.md), the line
 * under it that says what keeps it on, and the people asking for a call right now, each with
 * Accept, Decline, and Decline and block.
 *
 * Everything on it is the server's: the words, whether it is on, whether this phone started the
 * period that runs, and every clock (counted down from the server's own "now"). Keeping the
 * period alive is not this screen's work but the app's (lib/now.tsx): it goes on while the app is
 * at the front, whichever screen is shown. This screen only asks again while it is in front and
 * the app's own "still here" is not already bringing fresh answers.
 */
export default function AvailableNowScreen() {
  const colors = useColors();
  const watch = useWatch();
  const { read, problem, lapsed, said, blockAgain, look, set, answer } = useNow();
  const [busy, setBusy] = useState<string | null>(null);
  /** Whose private note is unfolded: the notes stay folded until asked for, as on the list of requests. */
  const [noteOpen, setNoteOpen] = useState<string | null>(null);
  const [pulling, setPulling] = useState(false);
  // The phone's own count of the seconds gone by: only ever used for "how long since the server answered".
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const now = read?.now ?? null;
  // (Came with calls now that are paid for afterwards, plans/85: a server from before it sends none.)
  const payAfter = Array.isArray(now?.payAfter) ? now.payAfter.filter((words): words is string => typeof words === "string" && words !== "") : [];
  // While this phone keeps its own period alive, each "still here" already brings the screen as it stands.
  const keeping = Boolean(now?.on?.mine);
  const refreshSeconds = now && !keeping ? now.refreshSeconds : null;
  useFocusEffect(
    useCallback(() => {
      void look();
      const timer = refreshSeconds ? setInterval(() => (AppState.currentState === "active" ? void look() : undefined), refreshSeconds * 1000) : null;
      return () => {
        if (timer) clearInterval(timer);
      };
    }, [look, refreshSeconds]),
  );

  async function pull() {
    setPulling(true);
    await look();
    setPulling(false);
  }

  async function turn(on: boolean) {
    setBusy("switch");
    await set(on);
    setBusy(null);
  }

  /** Accept, decline, or decline and block. Accepting leads to the call's page, if this screen is still the one in front. */
  async function reply(id: string, step: "accept" | "decline" | "block") {
    const still = watch();
    setBusy(`${id} ${step}`);
    const callId = await answer(id, step);
    setBusy(null);
    if (callId && still()) router.push({ pathname: "/calls/[id]", params: { id: callId } });
  }

  /** Blocking is asked about once more, in the server's words. A "yes" only counts while this screen is still in front. */
  function askBeforeBlocking(request: AppNowRequest, words: { block: string; blockYes: string; blockNo: string }) {
    const still = watch();
    Alert.alert(words.block, request.blockSure, [
      { text: words.blockNo, style: "cancel" },
      {
        text: words.blockYes,
        style: "destructive",
        onPress: () => {
          if (still()) void reply(request.id, "block");
        },
      },
    ]);
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));
  if (!read || !now) return problem ? <Problem words={problem} onRetry={() => void look()} onBack={back} /> : <Loading />;
  const sinceRead = tick - read.at;
  return (
    <Page refreshing={pulling} onRefresh={() => void pull()}>
      <BackLink onBack={back} />
      <Title>{now.title}</Title>
      <Words soft>{now.intro}</Words>
      {problem ? <Notice>{problem}</Notice> : null}
      {said ? <Notice>{said}</Notice> : null}
      {blockAgain ? <Button label={now.words.blockAgain} kind="danger" busy={busy === `${blockAgain} block`} disabled={busy !== null} onPress={() => void reply(blockAgain, "block")} /> : null}

      {now.cannot ? (
        <Card>
          <Words>{now.cannot}</Words>
        </Card>
      ) : (
        <View style={[styles.on, now.on ? { backgroundColor: colors.notice, borderColor: colors.noticeLine } : { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <View style={styles.onHead}>
            <View style={styles.onWords}>
              {now.on ? <View style={styles.dot} /> : null}
              <View style={styles.heading}>
                <Heading>{now.on ? now.on.heading : now.off.heading}</Heading>
              </View>
            </View>
            {/* The slide. Greyed out for a host who has not passed the identity check, with the way to it below (plans/82, part 2). */}
            <Switch accessibilityLabel={now.slide} value={now.on !== null} disabled={busy !== null || (now.on === null && now.idNeeded !== null)} onValueChange={(on) => void turn(on)} trackColor={{ false: colors.edge, true: colors.good }} />
          </View>
          {/* This phone's own period has ended without her sliding it off here: said, with the slide to switch on again just above. */}
          {!now.on && lapsed ? <Notice>{now.lapsed}</Notice> : null}
          {now.on ? <Words>{now.on.line}</Words> : <Words soft>{now.off.words}</Words>}
          {!now.on && now.idNeeded ? <IdNeeded needed={now.idNeeded} /> : null}
        </View>
      )}

      {/* A call now that is paid for after the call (plans/85-call-now-pay-after.md, decisions 11 and 18): what she is told
          beforehand, always on this screen: she carries the loss, and the card fee comes out of her share on every payment. */}
      {payAfter.length > 0 ? (
        <Card>
          {payAfter.map((words, index) => (
            <Words key={index} soft={index > 0}>
              {words}
            </Words>
          ))}
        </Card>
      ) : null}

      <Heading>{now.requests.heading}</Heading>
      {now.requests.list.length === 0 ? <Words soft>{now.requests.empty}</Words> : null}
      {now.requests.list.map((request) => {
        const left = secondsLeft(request.respondBy, now.serverNow, sinceRead);
        return (
          <Card key={request.id}>
            <Asker name={request.name} photoId={request.photoId} rating={request.rating} ratingWords={request.ratingWords} idConfirmed={request.idConfirmed} line={request.line} />
            {request.note ? (
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: noteOpen === request.id }} accessibilityLabel={`Your private note about ${request.name}`} onPress={() => setNoteOpen(noteOpen === request.id ? null : request.id)} style={styles.note}>
                <Text style={[styles.small, { color: colors.accent }]}>{noteOpen === request.id ? "▾ Your note" : "▸ Your note"}</Text>
                {noteOpen === request.id ? <Text style={[styles.small, { color: colors.soft }]}>{request.note}</Text> : null}
              </Pressable>
            ) : null}
            <Text style={[styles.small, { color: colors.accentDeep }]}>
              {left > 0 ? `${now.words.answerBefore}${clockWords(left)}${now.words.answerAfter}` : now.words.timeUp}
              {now.words.hint}
            </Text>
            <Button label={now.words.accept} busy={busy === `${request.id} accept`} disabled={busy !== null} onPress={() => void reply(request.id, "accept")} />
            <Button label={now.words.decline} kind="plain" busy={busy === `${request.id} decline`} disabled={busy !== null} onPress={() => void reply(request.id, "decline")} />
            <Button label={now.words.block} kind="danger" busy={busy === `${request.id} block`} disabled={busy !== null} onPress={() => askBeforeBlocking(request, now.words)} />
          </Card>
        );
      })}
    </Page>
  );
}

const styles = StyleSheet.create({
  on: { borderWidth: 1, borderRadius: 24, padding: 20, gap: 8 },
  onHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 44 },
  onWords: { flexDirection: "row", alignItems: "center", gap: 8, flex: 1 },
  heading: { flex: 1 },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: "#16a34a" },
  small: { fontSize: type.small, lineHeight: 20 },
  note: { minHeight: 44, justifyContent: "center", gap: 4 },
});
