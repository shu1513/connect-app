import { router } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { AppBooking, AppRequests, AppWaitingOne } from "../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { UNREACHABLE } from "@/lib/api-rules";
import { isBooking, isRequests } from "@/lib/book-rules";
import { useWatch } from "@/lib/here";
import { callsBeforeWords, dateOnly, localTime } from "@/lib/home-rules";
import { earlierOf, noteFieldOf, noteToSend } from "@/lib/proposal-rules";
import { Asker, askBeforeAccepting } from "@/requests/asker";
import { DeclineBox } from "@/requests/decline-box";
import { IdNeeded } from "@/requests/id-needed";
import { Propose } from "@/requests/propose";
import { Button, Card, Heading, Notice, Words } from "@/ui/pieces";
import { type, useColors } from "@/ui/theme";

/**
 * The requests a host has to answer, read from the server, and her answers to them: what the Requests screen
 * (plans/45-phone-apps/07-a-hosts-requests.md) and the box a requested time opens on the home screen's calendar
 * (plans/93-calendar-pop-up.md) share, so the two can never differ. Accept asks once more; Decline does not.
 * "Propose another time" is a small form under the two (plans/69-home-page-in-order.md, decision 4). After any
 * answer the list is read again and shows what really happened, whichever answer won (the website and the phone,
 * or two taps).
 *
 * `askOpening`: the app's opening question, asked again when the server says these requests are not for this
 * person as things stand.
 *
 * `onHome`: for "Requests for you" on the home screen (plans/143-home-rows-say-what-they-are.md, rule B), which
 * draws the requests the home's own answer holds (`groups`) with the same buttons. There this never reads the list:
 * after an answer the home is read again (`reload`), so no row is ever drawn from an older reading kept here. And a
 * request answered there offers nothing more for as long as the screen lives, also when the home could not be read
 * again: nothing answered stays pressable.
 */
export function useRequestList(askOpening: () => unknown, onHome?: { groups: AppRequests["groups"]; reload: () => Promise<unknown> | void }) {
  const [list, setList] = useState<AppRequests | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  /** The request whose "Propose another time" the sentence answers. While that request is still on the list (the proposal was refused), it is said beside its form, far down a long list, not at the top. */
  const [saidAt, setSaidAt] = useState<string | null>(null);
  /** Whether that request was a waiting one ("propose") or one from "Earlier requests" ("invite"): the sentence stands beside the form of its own list only, also when the request has meanwhile moved from the one to the other. */
  const [saidFor, setSaidFor] = useState<"propose" | "invite">("propose");
  const [answering, setAnswering] = useState<string | null>(null);
  /** Requests answered from here: they offer nothing more, also when the list could not be read again yet. */
  const [answered, setAnswered] = useState<readonly string[]>([]);
  /** Whose private note is unfolded: one in the whole list. A list is on show longer than one request's page, so the notes stay folded until asked for, and opening one folds the other. */
  const [noteOpen, setNoteOpen] = useState<string | null>(null);
  const newest = useRef(0);
  const acting = useRef(false);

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

  /** What the list held is not shown again: not while a fresh reading is on its way and not if that reading fails. */
  const forget = useCallback(() => {
    newest.current++;
    setList(null);
    setAnswered([]);
    setProblem(null);
  }, []);

  /**
   * Accept or decline one request, or propose another time for it (`sent`: the day and time, and the time zone the form named).
   * Or, for a request that has ended (plans/155, part 3): invite its person, with the times she marked. Whatever the
   * answer, the list is then read again.
   */
  async function answer(request: { id: string }, step: "accept" | "decline" | "propose" | "invite", sent: Record<string, unknown> = {}) {
    if (acting.current) return;
    acting.current = true;
    // A reading that was still on its way no longer counts.
    newest.current++;
    setAnswering(`${request.id} ${step}`);
    setSaid(null);
    setSaidAt(step === "propose" || step === "invite" ? request.id : null);
    if (step === "propose" || step === "invite") setSaidFor(step);
    // (The form with every time that works sends its times to a step of its own: plans/131, part 3.)
    const done = await ask<AppBooking>(`/api/app/bookings/${request.id}/${step === "propose" && "stretches" in sent ? "propose-times" : step}`, { body: sent });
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
    await (onHome ? onHome.reload() : load());
  }

  /** The sentence about the last answer has been said: the home screen forgets it when it is left. */
  const quiet = useCallback(() => setSaid(null), []);

  /** The sentence belongs beside the form of a request that is still on the list, not at the top. */
  const atForm =
    said !== null &&
    saidAt !== null &&
    !answered.includes(saidAt) &&
    Boolean(saidFor === "invite" ? !onHome && earlierOf(list?.earlier)?.rows.some((row) => row.id === saidAt) : (onHome ? onHome.groups : list?.groups)?.some((group) => group.requests.some((request) => request.id === saidAt)));
  return { list, problem, said, saidAt, atForm, answering, answered, noteOpen, setNoteOpen, load, forget, answer, quiet };
}

export type RequestList = ReturnType<typeof useRequestList>;

/** The line under the asker's name: the minutes and the price, or, for a call now that has no length (plans/85-call-now-pay-after.md), the server's own line. */
function lineOf(request: AppWaitingOne): string {
  return typeof request.line === "string" && request.line !== "" ? request.line : `${request.minutes} minutes, ${request.price}`;
}

/**
 * The people who asked for one time, with what she may do about each. Requests for the same time sit together, so
 * she can compare the people who asked for it. What is shown about each person is decided on the server.
 *
 * `frame`: in a card of its own (the Requests screen), or inside a box that is already there (the calendar's).
 * `onLeave`: called right before a press leads to another screen. A box that lies over the screen puts itself away
 * first, or the other screen would open underneath it.
 */
export function RequestGroup({ group, requests, availableNowOn, frame = true, onLeave }: { group: AppRequests["groups"][number]; requests: RequestList; availableNowOn: boolean; frame?: boolean; onLeave?: () => void }) {
  const colors = useColors();
  const watch = useWatch();
  const { said, saidAt, atForm, answering, answered, noteOpen, setNoteOpen, answer } = requests;
  /** The request whose "Decline" was pressed: the box that asks first is open for it (the founder, 21 December 2026). */
  const [declining, setDeclining] = useState<string | null>(null);
  /** What she has typed in that box, by request: kept when the box closes, so a "no" that could not be sent does not cost her the words. A request that is answered leaves the list, and its words with it. */
  const [declineNotes, setDeclineNotes] = useState<Record<string, string>>({});
  const leave = (go: () => void) => () => {
    onLeave?.();
    go();
  };
  const inside = (
    <>
      <Heading>{localTime(group.startsAt)}</Heading>
      {group.many ? <Words soft>{group.many}</Words> : null}
      {/* Accept ends the other requests for this time at once: so propose first, accept last (choice O3). */}
      {group.requests.map((request) => (
        <View key={request.id} style={[styles.one, { borderTopColor: colors.line }]}>
          {/* Who asks, with no way on: everything that can be done with the request is in this row (plans/141, part 3). */}
          <View style={styles.open}>
            <Asker name={request.name} photoId={request.photoId} accounts={request.accounts} rating={request.rating} ratingWords={request.ratingWords} idConfirmed={request.idConfirmed} line={lineOf(request)} />
          </View>
          {/* She has talked with this person before (plans/100): how often, and when last. Nothing for someone new. */}
          {request.callsBefore > 0 ? (
            <Text style={[styles.small, { color: colors.soft }]}>
              {callsBeforeWords(request.callsBefore)}
              {request.lastCallAt ? ` ${dateOnly(request.lastCallAt)}` : ""}
            </Text>
          ) : null}
          {request.words ? <Text style={[styles.small, { color: colors.text }]}>“{request.words}”</Text> : null}
          {request.note ? (
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: noteOpen === request.id }} accessibilityLabel={`My notes with ${request.name}`} onPress={() => setNoteOpen(noteOpen === request.id ? null : request.id)} style={styles.note}>
              <Text style={[styles.small, { color: colors.accent }]}>{noteOpen === request.id ? "▾" : "▸"} My notes with {request.name}</Text>
              {noteOpen === request.id ? <Text style={[styles.small, { color: colors.soft }]}>{request.note}</Text> : null}
            </Pressable>
          ) : null}
          {request.respondBy ? <Text style={[styles.small, { color: colors.accentDeep }]}>Answer by {localTime(request.respondBy)}</Text> : null}
          {answered.includes(request.id) ? null : request.answer.kind === "booked" ? (
            <>
              {/* In the place of Accept, for a host who has not passed the identity check (plans/82, part 2). */}
              {request.answer.idNeeded ? <IdNeeded needed={request.answer.idNeeded} main before={onLeave} /> : null}
              {/* A call of hers has taken this time: the request stays, without Accept (plans/135). */}
              {request.answer.taken ? <Words>{request.answer.taken}</Words> : null}
              <View style={styles.buttons}>
                {request.answer.accept !== null ? (
                  <View style={styles.button}>
                    <Button label={request.answer.accept} busy={answering === `${request.id} accept`} disabled={answering !== null} onPress={() => askBeforeAccepting(request.answer, watch(), () => void answer(request, "accept"))} />
                  </View>
                ) : null}
                <View style={styles.button}>
                  {/* "Decline" asks first, in a box with the field for her own words (plans/155, rule 30). A server without the box: declined on the press. */}
                  <Button label={request.answer.decline} kind="plain" busy={answering === `${request.id} decline`} disabled={answering !== null} onPress={() => (request.answer.declineSure ? setDeclining(request.id) : void answer(request, "decline"))} />
                </View>
              </View>
              {declining === request.id && request.answer.declineSure ? (
                <DeclineBox
                  sure={request.answer.declineSure}
                  text={declineNotes[request.id] ?? ""}
                  onText={(text) => setDeclineNotes((all) => ({ ...all, [request.id]: text }))}
                  onClose={() => setDeclining(null)}
                  onYes={(text) => {
                    setDeclining(null);
                    void answer(request, "decline", noteToSend(text));
                  }}
                />
              ) : null}
              {/* (A form whose time zone has changed since she chose a time starts again, empty and folded: `key`.) */}
              {request.answer.propose ? <Propose key={request.answer.propose.zone} bookingId={request.id} propose={request.answer.propose} note={noteFieldOf(request.answer.note)} refused={atForm && saidAt === request.id ? said : null} busy={answering === `${request.id} propose`} disabled={answering !== null} onSend={(sent) => void answer(request, "propose", sent)} /> : atForm && saidAt === request.id ? <Notice>{said}</Notice> : null}
            </>
          ) : request.answer.elsewhere ? (
            <>
              <Text style={[styles.small, { color: colors.text }]}>{request.answer.elsewhere}</Text>
              {/* Where a call asked for right now is answered (plans/45-phone-apps/11-available-now.md). */}
              {availableNowOn ? <Button label="Available now" kind="plain" onPress={leave(() => router.push("/now"))} /> : null}
            </>
          ) : null}
        </View>
      ))}
    </>
  );
  return frame ? <Card>{inside}</Card> : <View style={styles.plain}>{inside}</View>;
}

const styles = StyleSheet.create({
  // As a card lays out what is in it.
  plain: { gap: 12 },
  one: { borderTopWidth: 1, paddingTop: 12, gap: 8 },
  open: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  small: { fontSize: type.small, lineHeight: 20 },
  note: { minHeight: 44, justifyContent: "center", gap: 4 },
  buttons: { flexDirection: "row", gap: 12 },
  button: { flex: 1 },
});
