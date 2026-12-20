import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { clockWords } from "@/lib/home-rules";
import { useNow } from "@/lib/now";
import { secondsLeft } from "@/lib/now-rules";
import { Asker } from "@/requests/asker";
import { Button, Card, Words } from "@/ui/pieces";
import { type, useColors } from "@/ui/theme";
import { markStraightIn, stayedHere } from "@/lib/straight-in";

/**
 * The people asking a host for a call right now, each with Accept, Decline, and Decline and block: the same piece
 * on the "Available now" screen and in the box that comes up over any other screen
 * (plans/89-available-now-everywhere.md, decision 15; first plans/45-phone-apps/11-available-now.md).
 *
 * Everything on it is the server's: the people, the words, and every clock (counted down from the server's own
 * "now"). "Decline and block" is asked about once more on the card itself, in the server's words: the question
 * belongs to that request, and goes when the request goes. Accepting leads to the call's page.
 *
 * `watch`: says, when the answer to "Accept" is in, whether to go on to the call. For a screen, its own watch
 * (`useWatch`): only while that screen is still the one in front. For the box: as long as the same person is signed
 * in, also when the box itself has gone meanwhile (the request it showed is answered, so it closes).
 *
 * While any step is under way (hers here, or the slide on the screen behind), every button waits: the app takes one
 * step at a time, and a second press would be dropped without a word.
 */
export function NowRequests({ watch }: { watch: () => () => boolean }) {
  const colors = useColors();
  const { read, blockAgain, working, answer } = useNow();
  const [busy, setBusy] = useState<string | null>(null);
  /** Whose private note is unfolded: the notes stay folded until asked for, as on the list of requests. */
  const [noteOpen, setNoteOpen] = useState<string | null>(null);
  /** The request she pressed "Decline and block" on, waiting for her yes. */
  const [sure, setSure] = useState<string | null>(null);
  // The phone's own count of the seconds gone by: only ever used for "how long since the server answered".
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  // Still drawn when an answer comes back: only then is there a button left to stop turning.
  const there = useRef(true);
  useEffect(() => {
    there.current = true;
    return () => {
      there.current = false;
    };
  }, []);

  const now = read?.now ?? null;
  if (!read || !now) return null;
  const sinceRead = tick - read.at;
  const waiting = working || busy !== null;

  /** Accept, decline, or decline and block. Accepting leads into the call. */
  async function reply(id: string, step: "accept" | "decline" | "block") {
    const still = watch();
    // (An app put away between her press and the server's answer: the room shows "Join".)
    const here = stayedHere();
    setSure(null);
    setBusy(`${id} ${step}`);
    const callId = await answer(id, step);
    if (there.current) setBusy(null);
    // Her press on "Accept" is the call being answered: straight into its room (plans/151, part 3).
    if (callId && still()) {
      if (here()) markStraightIn(callId);
      router.push({ pathname: "/room/[id]", params: { id: callId } });
    }
  }

  return (
    <>
      {blockAgain ? <Button label={now.words.blockAgain} kind="danger" busy={busy === `${blockAgain} block`} disabled={waiting} onPress={() => void reply(blockAgain, "block")} /> : null}
      {now.requests.list.map((request) => {
        const left = secondsLeft(request.respondBy, now.serverNow, sinceRead);
        return (
          <Card key={request.id}>
            <Asker name={request.name} photoId={request.photoId} accounts={request.accounts} rating={request.rating} ratingWords={request.ratingWords} idConfirmed={request.idConfirmed} line={request.line} />
            {request.note ? (
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: noteOpen === request.id }} accessibilityLabel={`My notes with ${request.name}`} onPress={() => setNoteOpen(noteOpen === request.id ? null : request.id)} style={styles.note}>
                <Text style={[styles.small, { color: colors.accent }]}>{noteOpen === request.id ? "▾" : "▸"} My notes with {request.name}</Text>
                {noteOpen === request.id ? <Text style={[styles.small, { color: colors.soft }]}>{request.note}</Text> : null}
              </Pressable>
            ) : null}
            <Text style={[styles.small, { color: colors.accentDeep }]}>
              {/* Only the clock: nothing to read while it rings (the founder, 19 December 2026). */}
              {(left > 0 ? `${now.words.answerBefore}${clockWords(left)}${now.words.answerAfter}` : now.words.timeUp).trim()}
            </Text>
            <Button label={now.words.accept} busy={busy === `${request.id} accept`} disabled={waiting} onPress={() => void reply(request.id, "accept")} />
            <Button label={now.words.decline} kind="plain" busy={busy === `${request.id} decline`} disabled={waiting} onPress={() => void reply(request.id, "decline")} />
            <Button label={now.words.block} kind="danger" busy={busy === `${request.id} block`} disabled={waiting} onPress={() => setSure(request.id)} />
            {sure === request.id ? (
              <View style={styles.sure}>
                <Words>{request.blockSure}</Words>
                <Button label={now.words.blockYes} kind="danger" disabled={waiting} onPress={() => void reply(request.id, "block")} />
                <Button label={now.words.blockNo} kind="plain" onPress={() => setSure(null)} />
              </View>
            ) : null}
          </Card>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  small: { fontSize: type.small, lineHeight: 20 },
  note: { minHeight: 44, justifyContent: "center", gap: 4 },
  sure: { gap: 8 },
});
