import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { AppCall, AppHome } from "../../../src/lib/app-door/types";
import { countdownWords, localTime, notHeldWords, startLine } from "@/lib/home-rules";
import { Photo } from "@/ui/photo";
import { Button } from "@/ui/pieces";
import { type, useColors } from "@/ui/theme";
import { AboutLines } from "./call-row";

/** While the hold on the customer's card is missing, the home screen asks the server again this often. */
const NOT_HELD_ASK_AGAIN_MS = 10_000;

/**
 * The card of the next call (plans/36, and plans/45-phone-apps/04-the-home-page.md): who, when,
 * for how long, and how long until its room can be entered. It is on the home screen only while
 * the server says the call is urgent (plans/69-home-page-in-order.md, decision 1).
 *
 * The countdown follows the server's clock: the server sends its own time with the page, and from
 * there this only counts the time that passes. It never decides by itself that a room is open. At
 * zero it says "Checking…" and asks the server again (`onDue`); "The room is open" is shown only
 * from the server's own answer. The home page never opens a room: the way in is the call's own
 * page (parts 08 and 09), which decides who may enter.
 *
 * A call whose price is not held on the customer's card yet has no countdown and no open room here: nobody can
 * enter it, so the card says who is waiting for what.
 */
export function NextCall({ call, next, serverNow, onDue }: { call: AppCall; next: NonNullable<AppHome["next"]>; serverNow: string; onDue: () => void }) {
  const colors = useColors();
  const drawnAt = Date.parse(serverNow);
  // How much time has passed since the answer came, by a steady counter that does not jump when the phone's clock is changed.
  // It is kept together with the answer it was counted from: when a newer answer comes, the time counted on the
  // older one is not added to it, not even for a moment.
  const [counted, setCounted] = useState({ from: drawnAt, passed: 0 });
  useEffect(() => {
    const startedAt = performance.now();
    const timer = setInterval(() => setCounted({ from: drawnAt, passed: performance.now() - startedAt }), 1000);
    return () => clearInterval(timer);
  }, [drawnAt]);
  const now = drawnAt + (counted.from === drawnAt ? counted.passed : 0);

  const opensAt = Date.parse(next.opensAt);
  const startsAt = Date.parse(call.startsAt);
  const endsAt = Date.parse(call.endsAt);
  // The room should be open by now and the server has not said so yet, or the call's booked end has
  // passed: the server is asked once for each, for this answer.
  // Also once when the phone's count has reached the booked start while this answer is from before it: only the
  // server's own time says that the start has come (plans/61-walk-findings.md).
  const due = now >= endsAt ? "ended" : !call.open && now >= opensAt ? "opened" : call.open && now >= startsAt && drawnAt < startsAt ? "started" : null;
  const asked = useRef<string | null>(null);
  useEffect(() => {
    if (!due) return;
    const key = `${call.id}:${due}:${serverNow}`;
    if (asked.current === key) return;
    asked.current = key;
    onDue();
  }, [due, call.id, serverNow, onDue]);

  // The price of the call is not held on the customer's card yet: nobody can enter, so the card says who waits for
  // what, in the website's own words, in place of the countdown and of "The room is open". Meanwhile the server is
  // asked again every few seconds, so that the card does not go on saying "waiting" after the card was confirmed.
  const notHeld = next.notPaid && due !== "ended" ? notHeldWords(call.hosting, call.name) : null;
  const waitsForHold = notHeld !== null;
  // (`onDue` is a new function each time the screen is drawn: the timer keeps the latest one and is not started anew for it.)
  const askAgain = useRef(onDue);
  useEffect(() => {
    askAgain.current = onDue;
  }, [onDue]);
  useEffect(() => {
    if (!waitsForHold) return;
    const timer = setInterval(() => askAgain.current(), NOT_HELD_ASK_AGAIN_MS);
    return () => clearInterval(timer);
  }, [waitsForHold]);

  const words = countdownWords((opensAt - now) / 1000);
  const earlyMinutes = Math.round((startsAt - opensAt) / 60_000);
  return (
    <View style={[styles.card, { backgroundColor: call.open ? colors.notice : colors.surface, borderColor: call.open ? colors.noticeLine : colors.line }]}>
      {/* From the booked start on, by the server's own time, the heading says only that the time has come: the room and the payment are the lines below to say. */}
      <Text style={[styles.label, { color: colors.accentDeep }]}>{drawnAt < startsAt ? "Your call starts soon" : "It is time for your call"}</Text>
      <View style={styles.who}>
        <Photo photoId={call.photoId} name={call.name} />
        <View style={styles.whoWords}>
          <Text style={[styles.name, { color: colors.text }]}>{call.name}</Text>
          <Text style={[styles.small, { color: colors.soft }]}>
            {localTime(call.startsAt)} · {call.minutes} minutes
          </Text>
          <Text style={[styles.small, { color: colors.soft }]}>
            {call.payment}
            {call.hosting ? " · You host this call" : ""}
          </Text>
        </View>
      </View>
      {/* A piece of its own for each call: a note that was opened for one call is closed again when another call takes this place. */}
      {call.about ? <AboutLines key={call.id} name={call.name} about={call.about} /> : null}
      {due === "ended" ? (
        <Text style={[styles.small, { color: colors.soft }]}>Checking…</Text>
      ) : notHeld ? (
        <View>
          <Text style={[styles.open, { color: colors.text }]}>{notHeld.title}</Text>
          <Text style={[styles.small, { color: colors.soft }]}>{notHeld.small}</Text>
        </View>
      ) : call.open ? (
        <View>
          <Text style={[styles.open, { color: colors.text }]}>The room is open</Text>
          <Text style={[styles.small, { color: colors.soft }]}>{startLine(startsAt, drawnAt, now)}</Text>
        </View>
      ) : (
        <View>
          {words ? (
            <>
              <Text style={[styles.small, { color: colors.soft }]}>You can enter</Text>
              <Text accessibilityRole="timer" style={[words.everySecond ? styles.big : styles.mid, { color: colors.text }]}>
                {words.everySecond ? `in ${words.text}` : words.text}
              </Text>
            </>
          ) : (
            <Text style={[styles.small, { color: colors.soft }]}>Checking…</Text>
          )}
          <Text style={[styles.small, { color: colors.soft }]}>The room opens {earlyMinutes} minutes before the start.</Text>
        </View>
      )}
      {/* The call's own page: the card step, cancelling, and the way into the room. Only the customer can do something about a missing hold, so only theirs is a main button. */}
      <Button label={notHeld?.button ?? "Open this call"} kind={notHeld?.button ? "main" : "plain"} onPress={() => router.push({ pathname: "/calls/[id]", params: { id: call.id } })} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 24, padding: 20, gap: 12 },
  label: { fontSize: type.small, fontWeight: "700" },
  who: { flexDirection: "row", gap: 12, alignItems: "center" },
  whoWords: { flex: 1, gap: 2 },
  name: { fontSize: 20, fontWeight: "800", lineHeight: 26 },
  small: { fontSize: type.small, lineHeight: 20 },
  open: { fontSize: 18, fontWeight: "700", lineHeight: 26 },
  big: { fontSize: 40, fontWeight: "800", lineHeight: 48, fontVariant: ["tabular-nums"] },
  mid: { fontSize: 24, fontWeight: "800", lineHeight: 32 },
});
