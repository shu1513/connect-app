import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AppState, Pressable, StyleSheet, Text, View } from "react-native";
import type { AppBooking, AppRequests, AppWaitingOne } from "../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { UNREACHABLE } from "@/lib/api-rules";
import { isBooking, isRequests } from "@/lib/book-rules";
import { useWatch } from "@/lib/here";
import { localTime } from "@/lib/home-rules";
import { useOpening } from "@/lib/opening";
import { blocksSent } from "@/lib/requests-fresh";
import { Asker, askBeforeAccepting } from "@/requests/asker";
import { IdNeeded } from "@/requests/id-needed";
import { Propose } from "@/requests/propose";
import { BackLink, Button, Card, Heading, Loading, Notice, Page, Problem, Title, Words } from "@/ui/pieces";
import { type, useColors } from "@/ui/theme";

/**
 * The requests a host has to answer (plans/45-phone-apps/07-a-hosts-requests.md): the website's
 * list on a phone. Requests for the same time sit together, so she can compare the people who
 * asked for it. Accept asks once more; Decline does not. "Propose another time" is a small form
 * under the two (plans/69-home-page-in-order.md, decision 4). After any answer the list is read again
 * and shows what really happened, whichever answer won (the website and the phone, or two taps).
 *
 * What is shown about each person is decided on the server. The list asks again by itself while
 * it is in front: a request for a call right now needs its answer within minutes.
 */
/** The line under the asker's name: the minutes and the price, or, for a call now that has no length (plans/85-call-now-pay-after.md), the server's own line. */
function lineOf(request: AppWaitingOne): string {
  return typeof request.line === "string" && request.line !== "" ? request.line : `${request.minutes} minutes, ${request.price}`;
}

export default function RequestsScreen() {
  const colors = useColors();
  const watch = useWatch();
  const { opening, refresh: askOpening } = useOpening();
  const availableNowOn = opening.kind === "ready" && opening.start.switches.availableNow;
  const [list, setList] = useState<AppRequests | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  /** The request whose "Propose another time" the sentence answers. While that request is still on the list (the proposal was refused), it is said beside its form, far down a long list, not at the top. */
  const [saidAt, setSaidAt] = useState<string | null>(null);
  const [answering, setAnswering] = useState<string | null>(null);
  /** Requests answered from this screen: they offer nothing more, also when the list could not be read again yet. */
  const [answered, setAnswered] = useState<readonly string[]>([]);
  /** Whose private note is unfolded. A list is on show longer than one request's page: the notes stay folded until asked for. */
  const [noteOpen, setNoteOpen] = useState<string | null>(null);
  const [pulling, setPulling] = useState(false);
  const newest = useRef(0);
  const acting = useRef(false);
  /** How many blocks had been sent when this list was last emptied or first shown (see lib/requests-fresh.ts). */
  const blocksSeen = useRef(blocksSent());
  const refreshSeconds = list?.refreshSeconds ?? null;

  const load = useCallback(async () => {
    if (acting.current) return;
    const mine = ++newest.current;
    const answer = await ask<AppRequests>("/api/app/requests");
    if (mine !== newest.current) return;
    if (answer.ok && isRequests(answer.data)) {
      setList(answer.data);
      // The list as it stands now no longer holds what was answered.
      setAnswered([]);
      setProblem(null);
    } else if (!answer.ok && answer.code !== "unreachable") {
      // Not for this person as things stand: the sentence, and the opening question says where they belong.
      setList(null);
      setProblem(answer.message);
      void askOpening();
    } else {
      setProblem(answer.ok ? UNREACHABLE : answer.message);
    }
  }, [askOpening]);

  useFocusEffect(
    useCallback(() => {
      // Someone was blocked from a request's screen since this list was read: what it held is not shown again,
      // not while the fresh reading is on its way and not if that reading fails.
      if (blocksSent() !== blocksSeen.current) {
        blocksSeen.current = blocksSent();
        newest.current++;
        setList(null);
        setAnswered([]);
        setProblem(null);
      }
      void load();
      const listener = AppState.addEventListener("change", (state) => {
        if (state === "active") void load();
      });
      const timer = refreshSeconds ? setInterval(() => (AppState.currentState === "active" ? void load() : undefined), refreshSeconds * 1000) : null;
      return () => {
        listener.remove();
        if (timer) clearInterval(timer);
      };
    }, [load, refreshSeconds]),
  );

  async function pull() {
    setPulling(true);
    await load();
    setPulling(false);
  }

  /** Accept or decline one request, or propose another time for it (`sent`: the day and time, and the time zone the form named). Whatever the answer, the list is then read again. */
  async function answer(request: AppWaitingOne, step: "accept" | "decline" | "propose", sent: Record<string, string> = {}) {
    if (acting.current) return;
    acting.current = true;
    // A reading that was still on its way no longer counts.
    newest.current++;
    setAnswering(`${request.id} ${step}`);
    setSaid(null);
    setSaidAt(step === "propose" ? request.id : null);
    const done = await ask<AppBooking>(`/api/app/bookings/${request.id}/${step}`, { body: sent });
    if (done.ok && isBooking(done.data)) {
      setSaid(done.data.notice);
      setAnswered((before) => [...before, request.id]);
    }
    else if (!done.ok && (done.code === "not_valid" || done.code === "paused" || done.code === "not_found" || done.code === "unreachable")) setSaid(done.message);
    else if (!done.ok) {
      setSaid(done.message);
      void askOpening();
    } else setSaid(UNREACHABLE);
    acting.current = false;
    setAnswering(null);
    await load();
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));
  const atForm = said !== null && saidAt !== null && !answered.includes(saidAt) && Boolean(list?.groups.some((group) => group.requests.some((request) => request.id === saidAt)));
  if (!list) return problem ? <Problem words={problem} onRetry={() => void load()} onBack={back} /> : <Loading />;
  return (
    <Page refreshing={pulling} onRefresh={() => void pull()}>
      <BackLink onBack={back} />
      <Title>{list.title}</Title>
      {problem ? <Notice>{problem}</Notice> : null}
      {list.intro.map((line, index) => (
        <Words key={index} soft>
          {line}
        </Words>
      ))}
      {said && !atForm ? <Notice>{said}</Notice> : null}
      {list.empty ? <Words soft>{list.empty}</Words> : null}
      {list.groups.map((group) => (
        <Card key={group.startsAt}>
          <Heading>{localTime(group.startsAt)}</Heading>
          {group.many ? <Words soft>{group.many}</Words> : null}
          {/* Accept ends the other requests for this time at once: so propose first, accept last (choice O3). */}
          {group.proposeFirst ? <Words soft>{group.proposeFirst}</Words> : null}
          {group.requests.map((request) => (
            <View key={request.id} style={[styles.one, { borderTopColor: colors.line }]}>
              <Pressable accessibilityRole="link" accessibilityLabel={`${request.name}, ${lineOf(request)}. Open this request.`} onPress={() => router.push({ pathname: "/bookings/[id]", params: { id: request.id } })} style={styles.open}>
                <Asker name={request.name} photoId={request.photoId} rating={request.rating} ratingWords={request.ratingWords} idConfirmed={request.idConfirmed} line={lineOf(request)} />
                <Text style={[styles.small, { color: colors.accent }]}>›</Text>
              </Pressable>
              {request.words ? <Text style={[styles.small, { color: colors.text }]}>“{request.words}”</Text> : null}
              {request.note ? (
                <Pressable accessibilityRole="button" accessibilityState={{ expanded: noteOpen === request.id }} accessibilityLabel={`Your private note about ${request.name}`} onPress={() => setNoteOpen(noteOpen === request.id ? null : request.id)} style={styles.note}>
                  <Text style={[styles.small, { color: colors.accent }]}>{noteOpen === request.id ? "▾ Your note" : "▸ Your note"}</Text>
                  {noteOpen === request.id ? <Text style={[styles.small, { color: colors.soft }]}>{request.note}</Text> : null}
                </Pressable>
              ) : null}
              {request.respondBy ? <Text style={[styles.small, { color: colors.accentDeep }]}>Answer by {localTime(request.respondBy)}</Text> : null}
              {answered.includes(request.id) ? null : request.answer.kind === "booked" ? (
                <>
                  {/* In the place of Accept, for a host who has not passed the identity check (plans/82, part 2). */}
                  {request.answer.idNeeded ? <IdNeeded needed={request.answer.idNeeded} main /> : null}
                  <View style={styles.buttons}>
                    {request.answer.accept !== null ? (
                      <View style={styles.button}>
                        <Button label={request.answer.accept} busy={answering === `${request.id} accept`} disabled={answering !== null} onPress={() => askBeforeAccepting(request.answer, watch(), () => void answer(request, "accept"))} />
                      </View>
                    ) : null}
                    <View style={styles.button}>
                      <Button label={request.answer.decline} kind="plain" busy={answering === `${request.id} decline`} disabled={answering !== null} onPress={() => void answer(request, "decline")} />
                    </View>
                  </View>
                  {/* (A form whose time zone has changed since she chose a time starts again, empty and folded: `key`.) */}
                  {request.answer.propose ? <Propose key={request.answer.propose.zone} propose={request.answer.propose} busy={answering === `${request.id} propose`} disabled={answering !== null} onSend={(sent) => void answer(request, "propose", sent)} /> : null}
                  {atForm && saidAt === request.id ? <Notice>{said}</Notice> : null}
                </>
              ) : request.answer.elsewhere ? (
                <>
                  <Text style={[styles.small, { color: colors.text }]}>{request.answer.elsewhere}</Text>
                  {/* Where a call asked for right now is answered (plans/45-phone-apps/11-available-now.md). */}
                  {availableNowOn ? <Button label="Available now" kind="plain" onPress={() => router.push("/now")} /> : null}
                </>
              ) : null}
            </View>
          ))}
        </Card>
      ))}
    </Page>
  );
}

const styles = StyleSheet.create({
  one: { borderTopWidth: 1, paddingTop: 12, gap: 8 },
  open: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  small: { fontSize: type.small, lineHeight: 20 },
  note: { minHeight: 44, justifyContent: "center", gap: 4 },
  buttons: { flexDirection: "row", gap: 12 },
  button: { flex: 1 },
});
