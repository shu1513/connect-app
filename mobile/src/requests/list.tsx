import { router } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { AppBooking, AppRequests, AppWaitingOne } from "../../../src/lib/app-door/types";
import { type HostRequestsWords, requestLineSaid } from "../../../src/lib/home/host-requests-words";
import { notesWithSaid } from "../../../src/lib/home/person-words";
import { sentenceParts } from "../../../src/lib/home/sentence-parts";
import { ask, unreachable } from "@/lib/api";
import { isBooking, isRequests } from "@/lib/book-rules";
import { useWatch } from "@/lib/here";
import { localTime } from "@/lib/home-rules";
import { REQUESTS_SAID, takeSaid } from "@/lib/just-said";
import { useLanguage, useWords } from "@/lib/language";
import { useSigns } from "@/ui/signs";
import { noteToSend } from "@/lib/proposal-rules";
import { Asker, askBeforeAccepting, CallsBefore } from "@/requests/asker";
import { DeclineBox } from "@/requests/decline-box";
import { AcceptSetup } from "@/requests/accept-setup";
import { IdNeeded } from "@/requests/id-needed";
import { Button, Card, Heading, Words } from "@/ui/pieces";
import { type, useColors } from "@/ui/theme";

/**
 * The requests a host has to answer, read from the server, and her answers to them: what the Requests screen
 * (plans/45-phone-apps/07-a-hosts-requests.md) and the box a requested time opens on the home screen's calendar
 * (plans/93-calendar-pop-up.md) share, so the two can never differ. Accept asks once more, and so does Decline, in
 * a box with the field for her own words. "Propose another time" opens a screen of its own
 * (plans/156-propose-in-its-own-box.md, `app/propose/[id].tsx`), which sends by itself; what the server said there
 * is said here when this list is in front again (`hear`). After any answer the list is read again and shows what
 * really happened, whichever answer won (the website and the phone, or two taps).
 *
 * `askOpening`: the app's opening question, asked again when the server says these requests are not for this
 * person as things stand.
 *
 * `onHome`: for "Requests for me" on the home screen (plans/143-home-rows-say-what-they-are.md, rule B), which
 * draws the requests the home's own answer holds (`groups`) with the same buttons. There this never reads the list:
 * after an answer the home is read again (`reload`), so no row is ever drawn from an older reading kept here. And a
 * request answered there offers nothing more for as long as the screen lives, also when the home could not be read
 * again: nothing answered stays pressable.
 */
export function useRequestList(askOpening: () => unknown, onHome?: { groups: AppRequests["groups"]; reload: () => Promise<unknown> | void }) {
  const [list, setList] = useState<AppRequests | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  /** The sentence is about times she sent from the screen of "Propose another time" or "Invite": on the home screen the way to "Times I proposed" then stays under it. */
  const [saidSent, setSaidSent] = useState(false);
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
      setProblem(answer.ok ? unreachable() : answer.message);
    }
  }, [askOpening]);

  /** What the list held is not shown again: not while a fresh reading is on its way and not if that reading fails. */
  const forget = useCallback(() => {
    newest.current++;
    setList(null);
    setAnswered([]);
    setProblem(null);
  }, []);

  /** Accept or decline one request (`sent`: her own words with a "no"). Whatever the answer, the list is then read again. */
  async function answer(request: { id: string }, step: "accept" | "decline", sent: Record<string, unknown> = {}) {
    if (acting.current) return;
    acting.current = true;
    // A reading that was still on its way no longer counts.
    newest.current++;
    setAnswering(`${request.id} ${step}`);
    setSaid(null);
    setSaidSent(false);
    const done = await ask<AppBooking>(`/api/app/bookings/${request.id}/${step}`, { body: sent });
    if (done.ok && isBooking(done.data)) {
      setSaid(done.data.notice);
      setAnswered((before) => [...before, request.id]);
    }
    else if (!done.ok && (done.code === "not_valid" || done.code === "paused" || done.code === "not_found" || done.code === "unreachable")) setSaid(done.message);
    else if (!done.ok) {
      setSaid(done.message);
      void askOpening();
    } else setSaid(unreachable());
    acting.current = false;
    setAnswering(null);
    await (onHome ? onHome.reload() : load());
  }

  /** The sentence about the last answer has been said: the home screen forgets it when it is left. */
  const quiet = useCallback(() => {
    setSaid(null);
    setSaidSent(false);
  }, []);

  /**
   * What the screen of "Propose another time" was answered with a moment ago ("Sent. …"): said here once, by the
   * list that comes to the front first. The request it was about offers nothing more, also when the list cannot be
   * read again just now.
   */
  const hear = useCallback(() => {
    const taken = takeSaid(REQUESTS_SAID);
    if (taken === null) return;
    setSaid(taken.words || null);
    setSaidSent(true);
    const about = taken.about;
    if (about !== null) setAnswered((before) => [...before, about]);
  }, []);

  /** Opens that screen for one request. The sentence about the answer before it goes: the next "Sent. …" is then new, and the list shows it from the top again. */
  const propose = useCallback(
    (id: string) => {
      quiet();
      router.push({ pathname: "/propose/[id]", params: { id } });
    },
    [quiet],
  );
  /** Reads again what is on show: after the one button of a host who cannot accept yet, whose stand may have changed at Stripe. */
  const reload = () => (onHome ? onHome.reload() : load());
  return { list, problem, said, saidSent, answering, answered, noteOpen, setNoteOpen, load, reload, forget, answer, quiet, hear, propose };
}

export type RequestList = ReturnType<typeof useRequestList>;

/**
 * The line under the asker's name: the server's own line, in the language the app asked for (plans/171, part 3,
 * piece 3o). A server from before that piece sends it only for a call now that has no length
 * (plans/85-call-now-pay-after.md): for every other request the app then says the minutes and the price itself.
 */
function lineOf(request: AppWaitingOne, words: Pick<HostRequestsWords, "line" | "lineFree">, language: string): string {
  return typeof request.line === "string" && request.line !== "" ? request.line : requestLineSaid(words, request.minutes, request.price, language);
}

/**
 * The people who asked for one time, with what she may do about each. Requests for the same time sit together, so
 * she can compare the people who asked for it. What is shown about each person is decided on the server.
 *
 * `frame`: in a card of its own (the Requests screen), or inside a box that is already there (the calendar's).
 * `onLeave`: called right before a press leads to another screen. A box that lies over the screen puts itself away
 * first, or the other screen would open underneath it.
 *
 * What the app says by itself here ("Answer by …", "3 calls before, the last on …", "My notes with Anna", the way
 * to "Available now") is in the language in effect (plans/171, part 3, piece 3o), each from the area that wrote it
 * first; the rest is the server's.
 */
export function RequestGroup({ group, requests, availableNowOn, frame = true, onLeave }: { group: AppRequests["groups"][number]; requests: RequestList; availableNowOn: boolean; frame?: boolean; onLeave?: () => void }) {
  const colors = useColors();
  const signs = useSigns();
  const watch = useWatch();
  const said = useWords("host-requests");
  const person = useWords("person");
  const availableNow = useWords("host-card").availableNow;
  const language = useLanguage();
  const { answering, answered, noteOpen, setNoteOpen, answer, reload } = requests;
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
            <Asker name={request.name} photoId={request.photoId} accounts={request.accounts} rating={request.rating} ratingWords={request.ratingWords} idConfirmed={request.idConfirmed} line={lineOf(request, said, language)} amount={request.amount} />
          </View>
          {/* She has talked with this person before (plans/100): how often, and when last. Nothing for someone new. */}
          {request.callsBefore > 0 ? <CallsBefore calls={request.callsBefore} lastCallAt={request.lastCallAt} /> : null}
          {request.words ? <Text style={[styles.small, { color: colors.text }]}>“{request.words}”</Text> : null}
          {request.note ? (
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: noteOpen === request.id }} accessibilityLabel={notesWithSaid(person, request.name, language)} onPress={() => setNoteOpen(noteOpen === request.id ? null : request.id)} style={styles.note}>
              <Text style={[styles.small, { color: colors.accent }]}>{signs.fold(noteOpen === request.id)} {notesWithSaid(person, request.name, language)}</Text>
              {noteOpen === request.id ? <Text style={[styles.small, { color: colors.soft }]}>{request.note}</Text> : null}
            </Pressable>
          ) : null}
          {request.respondBy ? <Text style={[styles.small, { color: colors.accentDeep }]}>{sentenceParts(said.answerBy, {}, { when: request.respondBy }, language).map((part) => (typeof part === "string" ? part : "time" in part ? localTime(part.time) : part.bold))}</Text> : null}
          {answered.includes(request.id) ? null : request.answer.kind === "booked" ? (
            <>
              {/* In the place of Accept, for a host who cannot accept yet (plans/82, part 2; plans/176, parts 2 and 3):
                  the one button for her ID check and her payouts, or for the one that is left. The line about an ID
                  check stays only where that button does not start one (a check under way, or no tries left). */}
              {request.answer.idNeeded && (!request.answer.setup || request.answer.setup.does === "payouts") ? <IdNeeded needed={request.answer.idNeeded} main={!request.answer.setup} before={onLeave} /> : null}
              {/* Over that button, what it is for; and the button is green, as on the website (the founder, 29 December 2026). */}
              {request.answer.setup ? <Words>{said.toAcceptCall}</Words> : null}
              {request.answer.setup ? <AcceptSetup setup={request.answer.setup} good disabled={answering !== null} onDone={reload} /> : null}
              {/* A call of hers has taken this time: the request stays, without Accept (plans/135). */}
              {request.answer.taken ? <Words>{request.answer.taken}</Words> : null}
              <View style={styles.buttons}>
                {request.answer.accept !== null && !request.answer.setup ? (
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
              {/* On a screen of its own (plans/156): the list stays as it is, and a box that lies over the screen puts itself away first. */}
              {request.answer.propose ? <Button label={request.answer.propose.label} kind="plain" disabled={answering !== null} onPress={leave(() => requests.propose(request.id))} /> : null}
            </>
          ) : request.answer.elsewhere ? (
            <>
              <Text style={[styles.small, { color: colors.text }]}>{request.answer.elsewhere}</Text>
              {/* Where a call asked for right now is answered (plans/45-phone-apps/11-available-now.md). */}
              {availableNowOn ? <Button label={availableNow} kind="plain" onPress={leave(() => router.push("/now"))} /> : null}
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
