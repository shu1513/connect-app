import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { clockWords } from "@/lib/home-rules";
import { useNow } from "@/lib/now";
import { secondsLeft } from "@/lib/now-rules";
import { Asker } from "@/requests/asker";
import { Button, Card, Words } from "@/ui/pieces";
import { type, useColors } from "@/ui/theme";

/**
 * The people asking a host for a call right now, each with Accept, Decline, and Decline and block: the same piece
 * on the "Available now" screen and in the box that comes up over any other screen
 * (plans/89-available-now-everywhere.md, decision 15; first plans/45-phone-apps/11-available-now.md).
 *
 * Everything on it is the server's: the people, the words, and every clock (counted down from the server's own
 * "now"). "Decline and block" is asked about once more on the card itself, in the server's words: the question
 * belongs to that request, and goes when the request goes. Accepting leads to the call's page.
 *
 * `still`: for a screen, its watch (`useWatch`): accepting only leads on while that screen is still the one in
 * front. The box has none: it stands over whatever is in front.
 */
export function NowRequests({ watch }: { watch?: () => () => boolean }) {
  const colors = useColors();
  const { read, blockAgain, answer } = useNow();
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
  // Still on the phone's screen when an answer comes back (somebody else may have signed in meanwhile).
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

  /** Accept, decline, or decline and block. Accepting leads to the call's page. */
  async function reply(id: string, step: "accept" | "decline" | "block") {
    const still = watch?.();
    setSure(null);
    setBusy(`${id} ${step}`);
    const callId = await answer(id, step);
    if (there.current) setBusy(null);
    if (callId && there.current && (!still || still())) router.push({ pathname: "/calls/[id]", params: { id: callId } });
  }

  return (
    <>
      {blockAgain ? <Button label={now.words.blockAgain} kind="danger" busy={busy === `${blockAgain} block`} disabled={busy !== null} onPress={() => void reply(blockAgain, "block")} /> : null}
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
            <Button label={now.words.block} kind="danger" busy={busy === `${request.id} block`} disabled={busy !== null} onPress={() => setSure(request.id)} />
            {sure === request.id ? (
              <View style={styles.sure}>
                <Words>{request.blockSure}</Words>
                <Button label={now.words.blockYes} kind="danger" disabled={busy !== null} onPress={() => void reply(request.id, "block")} />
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
