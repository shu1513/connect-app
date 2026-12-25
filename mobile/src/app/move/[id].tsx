import { router, useFocusEffect, useLocalSearchParams, usePreventRemove } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { askAt } from "@/ui/ask-box";
import type { AppMoveForm, AppMoveSent } from "../../../../src/lib/app-door/types";
import { MarkTimes, type MarkedSent } from "@/hosting/mark-times";
import { ask } from "@/lib/api";
import { UNREACHABLE } from "@/lib/api-rules";
import { localSpan, localTime } from "@/lib/home-rules";
import { keepSaid } from "@/lib/just-said";
import { useWords } from "@/lib/language";
import { useOpening } from "@/lib/opening";
import { isMoveForm, isMoveSent, proposalIdOf } from "@/lib/proposal-rules";
import { BackLink, Loading, Notice, Page, Problem, TextLink, Title, Words } from "@/ui/pieces";

/**
 * "Propose another time" for a call that is already booked (plans/131-propose-all-free-times.md, part 3): the
 * website's page /calls/[id]/move on a phone, for either of the call's two people. The host sees her own days: her
 * open hours are part of what she offers, and she can add times. The customer sees the host's open hours in green,
 * on his own clock, and marks when he is free.
 *
 * Nothing changes about the call here: it moves only when the other person chooses a time. The server decides what
 * can be sent; once it is sent, the proposal's own screen follows, which says how it stands and can take it back.
 *
 * The server's sentences come in the language the app asks with; the question before leaving is the app's own, in
 * the language in effect (plans/171, part 3, piece 3p).
 */
export default function MoveCallScreen() {
  const { refresh: askOpening } = useOpening();
  // The app's own sentences here: the question before leaving, and what stands when there is nothing to show. ("Leave" is the room's word.)
  const own = useWords("propose-form");
  const { leave } = useWords("room");
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  // (A call's id has the same shape as a proposal's.)
  const id = proposalIdOf(params.id);
  const [form, setForm] = useState<AppMoveForm | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** Times are marked that leaving the screen would lose. */
  const [marked, setMarked] = useState(false);
  /** Sent: the proposal's own screen takes this one's place, once nothing holds this one back any more. */
  const [sentTo, setSentTo] = useState<string | null>(null);
  const newest = useRef(0);
  /** Whether this screen is the one in front. */
  const here = useRef(false);

  const read = useCallback(async () => {
    if (!id) return;
    const mine = ++newest.current;
    const answer = await ask<AppMoveForm>(`/api/app/calls/${id}/move`);
    if (mine !== newest.current) return;
    if (answer.ok && isMoveForm(answer.data)) {
      setForm(answer.data);
      setProblem(null);
    } else if (!answer.ok && answer.code !== "unreachable") {
      setForm(null);
      setProblem(answer.message);
      void askOpening();
    } else {
      setProblem(answer.ok ? UNREACHABLE : answer.message);
    }
  }, [id, askOpening]);

  // Read when the screen comes to the front. Not while she is marking: the form keeps what was marked, and the
  // server looks at every time again when it is sent.
  useFocusEffect(
    useCallback(() => {
      here.current = true;
      void read();
      return () => {
        here.current = false;
      };
    }, [read]),
  );

  async function send(sent: MarkedSent) {
    if (!id || busy) return;
    setBusy(true);
    setSaid(null);
    const done = await ask<AppMoveSent>(`/api/app/calls/${id}/move`, { body: sent });
    setBusy(false);
    if (done.ok && isMoveSent(done.data)) {
      // The proposal's own screen takes this one's place: "back" from there leads to the call, not to a form that was sent.
      // Only while this screen is still the one in front: an answer that comes late must not take another screen's place.
      if (here.current) {
        keepSaid(done.data.proposal, done.data.notice);
        setSentTo(done.data.proposal);
      }
      return;
    }
    setSaid(done.ok ? UNREACHABLE : done.message);
    // Refused: the form is read again, so it shows what holds now (a time zone that changed starts it again, empty).
    void read();
  }

  // Leaving with marked times that were not sent asks first (plans/156): the link back, the phone's own way back, and a swipe.
  usePreventRemove(marked && sentTo === null, ({ repeat }) =>
    askAt(own.unsentTitle, own.unsentWords, [
      { text: own.unsentStay, style: "cancel" },
      {
        text: leave,
        style: "destructive",
        onPress: () => {
          setMarked(false);
          repeat();
        },
      },
    ]),
  );
  useEffect(() => {
    if (sentTo !== null) router.replace({ pathname: "/proposals/[id]", params: { id: sentTo } });
  }, [sentTo]);

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));
  if (!id) return <Problem words={own.pageNotFound} onBack={back} />;
  if (!form) return problem ? <Problem words={problem} onRetry={() => void read()} onBack={back} /> : <Loading />;
  return (
    <Page>
      <BackLink onBack={back} />
      <Title>{form.title}</Title>
      {problem ? <Notice>{problem}</Notice> : null}
      <Words>
        {form.nowAt.words}
        {localSpan(form.nowAt.startsAt, form.nowAt.minutes)}
        {/* What follows the time is the server's too; one from before that sends none, and means a full stop. */}
        {form.nowAt.after ?? "."}
      </Words>
      {form.refused ? <Words>{form.refused}</Words> : null}
      {form.until ? (
        <Words soft>
          {form.until.words}
          {localTime(form.until.at)}
          {form.until.after ?? "."}
        </Words>
      ) : null}
      {said ? <Notice>{said}</Notice> : null}
      {/* The clock the calendar runs on is the form's key: a time marked under one time zone is never sent under another. */}
      {form.times ? <MarkTimes key={form.times.timeZone} times={form.times} busy={busy} disabled={false} onSend={(sent) => void send(sent)} onDirty={setMarked} /> : null}
      <TextLink label={form.back} onPress={back} />
    </Page>
  );
}
