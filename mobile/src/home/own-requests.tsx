import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, StyleSheet, Text, View } from "react-native";
import { askAt } from "@/ui/ask-box";
import type { AppBooking, AppHome, AppOwnRequest, AppWaitingChoice } from "../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import type { Answer } from "@/lib/api-rules";
import { isBooking } from "@/lib/book-rules";
import { useWatch } from "@/lib/here";
import { say } from "../../../src/lib/home/say";
import { clockWords, localSpan, localTime } from "@/lib/home-rules";
import { useLanguage, useWords } from "@/lib/language";
import { secondsLeft } from "@/lib/now-rules";
import { choicesBesides, choicesOf, ownRequestsOf, type SetAsideRow, upcomingOf, waitsGone, waitsOf } from "@/lib/request-rules";
import { Card, Heading, Notice } from "@/ui/pieces";
import { Photo } from "@/ui/photo";
import { RowPress } from "./row-press";
import { type, useColors } from "@/ui/theme";
import { askedHere, markStraightIn, takeAskedHere } from "@/lib/straight-in";

/**
 * "Upcoming calls" on the home screen (plans/141-requests-on-the-home-page.md, part 3): the next few calls, soonest
 * first, each with "Open", the way to the call's page. It draws what the server sent and decides nothing; a server
 * from before the plan sends none, and no box is drawn.
 *
 * A call the other person proposed to move has a second line (plans/143-home-rows-say-what-they-are.md, rule A):
 * "Ben Ortiz asks to move this call", itself the link that opens the proposal's screen. "Open" stays beside
 * the call. The server sends such a call also when it is later than the soonest few.
 *
 * What the rows show is the server's, said in the asker's language. What this screen says by itself, for someone
 * who listens to it, is of the area "home", in the language in effect (plans/171, part 2, piece 2c).
 */
export function UpcomingCalls({ upcoming }: { upcoming: AppHome["upcoming"] }) {
  const colors = useColors();
  const home = useWords("home");
  const language = useLanguage();
  const box = upcomingOf(upcoming);
  if (!box || box.calls.length === 0) return null;
  return (
    <Card>
      <Heading>{box.title}</Heading>
      <View>
        {box.calls.map((call, index) => (
          <RowPress key={call.id} label={say(home.openCallWith, { name: call.name }, language)} onPress={() => router.push({ pathname: "/calls/[id]", params: { id: call.id } })} style={[styles.row, { borderTopColor: colors.line }, index === 0 ? styles.first : null]}>
            <Photo photoId={call.photoId} name={call.name} small />
            <View style={styles.words}>
              <Text style={[styles.name, { color: colors.text }]}>{call.name}</Text>
              {/* A call that is paid for afterwards has no booked end: only its start. */}
              <Text style={[styles.small, { color: colors.text }]}>{call.minutes === null ? localTime(call.startsAt) : localSpan(call.startsAt, call.minutes)}</Text>
              {call.hosting ? <Text style={[styles.small, { color: colors.soft }]}>{box.hosting}</Text> : null}
              {call.move ? (
                // The sentence itself is the link to the times (the founder, 17 December 2026): no "See the times" beside it.
                <Pressable accessibilityRole="link" accessibilityLabel={call.move.words} onPress={() => router.push({ pathname: "/proposals/[id]", params: { id: call.move!.id } })} style={styles.move} hitSlop={4}>
                  <Text style={[styles.small, { color: colors.accent, textDecorationLine: "underline" }]}>{call.move.words}</Text>
                </Pressable>
              ) : null}
            </View>
          </RowPress>
        ))}
      </View>
      {box.more ? <Text style={[styles.small, { color: colors.soft }]}>{box.more}</Text> : null}
    </Card>
  );
}

/**
 * "My requests" on the home screen (plans/141, part 3): the requests this person sent that are still alive, and
 * under them the ones that got a "no" in the last 24 hours. What can be done with a request is in its row, as on
 * the website's home page:
 *
 *  - one that waits for the host: "Pending" after its date and time, and "Open", the way to the request's own
 *    screen, where "Cancel request" is (plans/143-home-rows-say-what-they-are.md, rules C1 and C2). Where the server
 *    sends no "Open" (a call asked for right now, a request whose details are withheld, a server from before that
 *    plan): "Cancel request" in the row, small and grey, with a question first;
 *  - one whose card is not saved: "Finish", the way to the card step (the request's own screen);
 *  - a member's booking that waits for its month's payment: "Finish booking";
 *  - a call asked for right now: the wait, counted down, and the call's page by itself when the host accepts;
 *  - one that got a "no": how it ended, for a day, with no link (plans/142).
 * On top of them: what waits for the person's own choice (`ChoiceRows`).
 *
 * `onChanged`: the home screen reads the server again. `refused`: the home screen's own handler for an answer that
 * says "this person may not be here" (use-home.ts).
 */
export function YourRequests({ requests, apart = null, onChanged, refused }: { requests: AppHome["ownRequests"]; /** The times hosts set aside for the person that have rows of their own on the screen (set-aside.tsx): those are not drawn here too. */ apart?: SetAsideRow[] | null; onChanged: () => Promise<unknown> | void; refused: (answer: Answer<unknown>) => boolean }) {
  const colors = useColors();
  const home = useWords("home");
  const language = useLanguage();
  const box = ownRequestsOf(requests);
  const watch = useWatch();
  /** The request whose step is under way. */
  const [busy, setBusy] = useState<string | null>(null);
  /** What the server said about the last step. Gone when the home screen is left. */
  const [said, setSaid] = useState<string | null>(null);
  /** Whether the home screen is still the one in front, without a break: only then does it lead into a call by itself. */
  const inFront = useRef<() => boolean>(() => false);
  /** The waits for a call right now that the list held at the last reading, while the home screen stayed in front. */
  const waited = useRef<string[]>([]);
  useFocusEffect(
    useCallback(() => {
      inFront.current = watch();
      return () => {
        setSaid(null);
        // A wait is followed only while this screen stays in front: someone who left it (and may have opened the
        // call from a notification meanwhile) is not taken into that call a second time on coming back.
        waited.current = [];
      };
    }, [watch]),
  );
  /** The calls this screen has led into already: each one once, whichever reading saw it first. */
  const led = useRef(new Set<string>());
  const lead = useCallback((callId: string, bookingId: string, front: () => boolean = inFront.current) => {
    if (led.current.has(callId) || !front()) return;
    led.current.add(callId);
    // On the phone he asked on, his wait turns into the call (plans/151, part 3). Anywhere else he is signed in:
    // the call's screen, with "Go to the call", as before.
    if (takeAskedHere(bookingId)) {
      markStraightIn(callId);
      router.push({ pathname: "/room/[id]", params: { id: callId } });
    } else router.push({ pathname: "/calls/[id]", params: { id: callId } });
  }, []);

  // A wait for a call right now that has left the list between two readings of the home screen (the host answered,
  // and the minute's reading came first): the request is asked about once, so a "yes" still leads into the call.
  const waiting = waitsOf(box?.rows ?? []).join(",");
  useEffect(() => {
    const still = waiting === "" ? [] : waiting.split(",");
    const gone = waitsGone(waited.current, still);
    waited.current = still;
    // The answer counts only for the stay on this screen it was asked in: someone who left meanwhile and came back is not led anywhere.
    const front = inFront.current;
    for (const id of gone) {
      void ask<AppBooking>(`/api/app/bookings/${id}`).then((answer) => {
        if (answer.ok && isBooking(answer.data) && answer.data.id === id && answer.data.role === "customer" && answer.data.call) lead(answer.data.call.id, id, front);
      });
    }
  }, [waiting, lead]);

  /** A step on one request: cancelling it, or carrying a member's booking on. Then the home screen is read again, and the server's sentence is said. */
  async function send(id: string, step: "take-back" | "finish") {
    if (busy) return;
    setBusy(id);
    setSaid(null);
    const answer = await ask<AppBooking>(`/api/app/bookings/${id}/${step}`, { body: {} });
    if (refused(answer)) return setBusy(null);
    const words = answer.ok ? (isBooking(answer.data) ? answer.data.notice : null) : answer.message;
    await onChanged();
    setSaid(words);
    setBusy(null);
  }

  function cancel(row: AppOwnRequest) {
    if (!row.cancel || busy) return;
    // Sent only while this screen is still the one the question was asked on.
    const still = watch();
    askAt(row.cancel.title, row.cancel.words, [
      { text: row.cancel.no, style: "cancel" },
      { text: row.cancel.yes, style: "destructive", onPress: () => (still() ? void send(row.id, "take-back") : undefined) },
    ]);
  }

  // A time a host set aside that has a row of its own near the top is not here too.
  const choices = choicesBesides(choicesOf(box?.choices), apart);
  const shown = box !== null && (box.rows.length > 0 || box.ended.length > 0 || choices.length > 0);
  if (!shown && !said) return null;
  return (
    <>
      {said ? <Notice>{said}</Notice> : null}
      {shown ? (
        <Card>
          <Heading>{box.title}</Heading>
          <View>
            <ChoiceRows choices={choices} />
            {box.rows.map((row, index) => (
              // A request that waits is opened by a press anywhere on its row (plans/143, rule C1; the founder, 23 December 2026): its own screen shows it, told that the row led there, and "Cancel request" is on it.
              <RowPress key={row.id} label={row.open ? say(home.openRequestTo, { name: row.name, when: localTime(row.startsAt) }, language) : undefined} onPress={row.open ? () => router.push({ pathname: "/bookings/[id]", params: { id: row.id, open: "1" } }) : undefined} style={[styles.row, { borderTopColor: colors.line }, index === 0 && choices.length === 0 ? styles.first : null]}>
                {/* The host's small picture beside her name (the founder, 23 December 2026). A server from before sends none, and none is drawn. */}
                {row.photoId !== undefined ? <Photo photoId={row.photoId} name={row.name} small /> : null}
                <View style={styles.words}>
                  <Text style={[styles.name, { color: colors.text }]}>{row.name}</Text>
                  {row.now ? (
                    <NowWait id={row.id} lead={lead} onAnswered={onChanged} />
                  ) : (
                    <Text style={[styles.small, { color: colors.text }]}>
                      {localTime(row.startsAt)}
                      {/* A request that waits for the host's answer says so after its time (plans/143, rule C2; the founder, 17 December 2026). */}
                      {row.pending ? ` · ${row.pending}` : ""}
                    </Text>
                  )}
                  {/* The two rare other standings say what is to do. */}
                  {row.line ? <Text style={[styles.small, { color: colors.soft }]}>{row.line}</Text> : null}
                </View>
                {row.open ? null : row.cancel ? (
                  // Small grey words, not a button (the founder, 16 December 2026): cancelling is not what the row is for.
                  <Pressable accessibilityRole="button" accessibilityLabel={say(home.stepNamed, { step: row.cancel.label, name: row.name, about: localTime(row.startsAt) }, language)} accessibilityState={{ disabled: busy !== null, busy: busy === row.id }} disabled={busy !== null} onPress={() => cancel(row)} style={styles.end} hitSlop={4}>
                    <Text style={[styles.small, { color: colors.soft, textDecorationLine: "underline" }]}>{row.cancel.label}</Text>
                  </Pressable>
                ) : row.card ? (
                  <Pressable accessibilityRole="link" accessibilityLabel={say(home.finishRequestTo, { name: row.name }, language)} onPress={() => router.push({ pathname: "/bookings/[id]", params: { id: row.id } })} style={styles.end} hitSlop={4}>
                    <Text style={[styles.small, { color: colors.accent, textDecorationLine: "underline" }]}>{row.card}</Text>
                  </Pressable>
                ) : row.finish ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={say(home.stepNamed, { step: row.finish, name: row.name, about: localTime(row.startsAt) }, language)} accessibilityState={{ disabled: busy !== null, busy: busy === row.id }} disabled={busy !== null} onPress={() => void send(row.id, "finish")} style={styles.end} hitSlop={4}>
                    <Text style={[styles.small, { color: colors.accent, textDecorationLine: "underline" }]}>{row.finish}</Text>
                  </Pressable>
                ) : null}
              </RowPress>
            ))}
            {box.ended.map((ended, index) => (
              <View key={ended.id} style={[styles.row, { borderTopColor: colors.line }, index === 0 && box.rows.length === 0 && choices.length === 0 ? styles.first : null]}>
                {ended.photoId !== undefined ? <Photo photoId={ended.photoId} name={ended.name} small /> : null}
                <View style={styles.words}>
                  <Text style={[styles.name, { color: colors.text }]}>{ended.name}</Text>
                  <Text style={[styles.small, { color: colors.text }]}>{localTime(ended.startsAt)}</Text>
                  <Text style={[styles.small, { color: colors.soft }]}>{ended.words}</Text>
                </View>
              </View>
            ))}
          </View>
        </Card>
      ) : null}
    </>
  );
}

/**
 * What waits for the person's own choice (plans/142-what-waits-is-on-top.md, rule C), as the top rows of a list: times
 * someone proposed, with the way to the screen for choosing, and a time a host keeps for them, with the way to its
 * booking screen. The server decides which rows there are; this draws them. `line`: the colour of the line between
 * rows, for a box that is not a plain card.
 */
export function ChoiceRows({ choices, line }: { choices: AppWaitingChoice[]; line?: string }) {
  const colors = useColors();
  const home = useWords("home");
  const language = useLanguage();
  return (
    <>
      {choices.map((choice, index) => {
        const words = `${choice.before}${choice.at ? localTime(choice.at) : ""}${choice.after}`;
        const open = () => (choice.kind === "kept" ? router.push({ pathname: "/book/[handle]", params: { handle: choice.handle!, kept: choice.id } }) : router.push({ pathname: "/proposals/[id]", params: { id: choice.id } }));
        return (
          <View key={choice.id} style={[styles.row, { borderTopColor: line ?? colors.line }, index === 0 ? styles.first : null]}>
            {/* Only a row of the person's own requests is sent a photo: it is the host's. */}
            {choice.photoId !== undefined ? <Photo photoId={choice.photoId} name={choice.name} small /> : null}
            <View style={styles.words}>
              <Text style={[styles.name, { color: colors.text }]}>{choice.name}</Text>
              <Text style={[styles.small, { color: colors.text }]}>{words}</Text>
            </View>
            <Pressable accessibilityRole="link" accessibilityLabel={say(home.stepNamed, { step: choice.button, name: choice.name, about: words }, language)} onPress={open} style={styles.end} hitSlop={4}>
              <Text style={[styles.small, { color: colors.accent, textDecorationLine: "underline" }]}>{choice.button}</Text>
            </Pressable>
          </View>
        );
      })}
    </>
  );
}

/**
 * The wait of a call asked for right now, in its row: how long the host still has, counted from the server's own
 * clock, and what to do meanwhile, in the server's words. The row asks the request itself every couple of seconds
 * (as often as the server says). When the host accepts, the call's page opens by itself; on any other end, the home
 * screen is read again and the row goes.
 */
function NowWait({ id, lead, onAnswered }: { id: string; lead: (callId: string, bookingId: string) => void; onAnswered: () => Promise<unknown> | void }) {
  const colors = useColors();
  const [page, setPage] = useState<AppBooking | null>(null);
  const [readAt, setReadAt] = useState(0);
  const [tick, setTick] = useState(0);
  /** One question at a time; and none once the wait is known to be over. */
  const asking = useRef(false);
  const over = useRef(false);
  /** The countdown stood on the screen since the home screen last came to the front: only then does a "yes" lead into the call by itself. */
  const watched = useRef(false);
  const read = useCallback(async () => {
    if (asking.current || over.current) return;
    asking.current = true;
    const answer = await ask<AppBooking>(`/api/app/bookings/${id}`);
    asking.current = false;
    if (answer.ok && isBooking(answer.data) && answer.data.id === id) {
      if (answer.data.countdown) {
        watched.current = true;
        setPage(answer.data);
        setReadAt(Date.now());
        return;
      }
      over.current = true;
      // (Someone who comes back to the home screen after the answer is not taken anywhere: the call is on the screen, with its way in.)
      // (She may accept before this wait was read a first time: he asked on this phone a moment ago, so it still leads in.)
      if ((watched.current || askedHere(id)) && answer.data.role === "customer" && answer.data.call) lead(answer.data.call.id, id);
      void onAnswered();
    } else if (!answer.ok && answer.code !== "unreachable") {
      // No such request any more, or the person may not be here: the home screen's own reading says which.
      over.current = true;
      void onAnswered();
    }
  }, [id, lead, onAnswered]);
  const seconds = page?.refreshSeconds ?? 2;
  // While the home screen is in front: now, as often as the server says, and on coming back to the app.
  useFocusEffect(
    useCallback(() => {
      void read();
      const timer = setInterval(() => (AppState.currentState === "active" ? void read() : undefined), seconds * 1000);
      const listener = AppState.addEventListener("change", (state) => (state === "active" ? void read() : undefined));
      return () => {
        clearInterval(timer);
        listener.remove();
        watched.current = false;
      };
    }, [read, seconds]),
  );
  useEffect(() => {
    const timer = setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const countdown = page?.countdown;
  if (!countdown) return null;
  const left = secondsLeft(countdown.by, countdown.now, Math.max(tick, readAt) - readAt);
  return (
    <Text accessibilityLiveRegion="polite" style={[styles.small, { color: colors.text }]}>
      {left > 0 ? `${countdown.before}${clockWords(left)}${countdown.after}` : countdown.up}
      {countdown.words}
    </Text>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 12, paddingVertical: 12, borderTopWidth: 1, alignItems: "center" },
  first: { borderTopWidth: 0, paddingTop: 4 },
  words: { flex: 1, gap: 2 },
  name: { fontSize: type.body, fontWeight: "700", lineHeight: 22 },
  small: { fontSize: type.small, lineHeight: 20 },
  end: { minHeight: 44, justifyContent: "center" },
  // The line about a move, which is a link: tall enough for a finger.
  move: { minHeight: 32, justifyContent: "center", alignItems: "flex-start" },
});
