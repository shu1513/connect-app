import { router, useFocusEffect, useLocalSearchParams, usePreventRemove } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { askAt } from "@/ui/ask-box";
import type { AppBooking, AppProposeWeek } from "../../../../src/lib/app-door/types";
import { KeepWeek } from "@/hosting/keep-week";
import { MarkTimes, type MarkedSent } from "@/hosting/mark-times";
import { ask } from "@/lib/api";
import { UNREACHABLE } from "@/lib/api-rules";
import { isBooking } from "@/lib/book-rules";
import { proposeScreenOf, type ProposeAnswer } from "@/lib/calendar-rules";
import { localTime } from "@/lib/home-rules";
import { keepSaid, REQUESTS_SAID } from "@/lib/just-said";
import { useWords } from "@/lib/language";
import { useOpening } from "@/lib/opening";
import { proposalIdOf, timesOf } from "@/lib/proposal-rules";
import { BackLink, Button, Loading, Notice, Page, Problem, Title, Words } from "@/ui/pieces";
import { WhenField } from "@/ui/when";

/** The server's refusals that are about this one request, and say so in their own sentence. Anything else: the opening question is asked again. */
const ABOUT_THIS = ["not_valid", "paused", "not_found", "unreachable"];

/**
 * "Propose another time" for one waiting request, and "Invite" for one that has ended, on a screen of their own
 * (plans/156-propose-in-its-own-box.md; the founder, 21 December 2026). Until then the form unfolded under the
 * request, inside the list, and inside the box over the home screen's calendar.
 *
 * The form itself is what it was. With every time that works (plans/131-propose-all-free-times.md, part 3): her open
 * hours are in it already (green), and a tap adds an hour for this person only (`MarkTimes`). Where the server sends
 * no such calendar (she has no open calendar to show), the one-time form stands: three days of her calendar on which
 * a tap puts the block of the call (`KeepWeek`), and the day-and-time field (plans/102-propose-on-a-calendar.md). An
 * invitation is only ever sent as every time that works: without that calendar one sentence says so.
 *
 * Everything on the screen comes from one answer, asked for when the screen comes to the front, so its numbers are
 * fresh. The app decides nothing: a time that touches a call of hers, one that is too soon, a request that no longer
 * waits, are all refused by the server, in its own sentence, which stands right above the send button. Each form
 * has its calendar's time zone as its `key`: a time chosen under one zone is never sent under another.
 *
 * Sent: the screen she came from is in front again and says what the server said ("Sent. …"). Left with something
 * marked or typed: the app asks first, since the screen takes it along. That question, and what stands when there
 * is nothing to show, are the app's own sentences, in the language in effect (plans/171, part 3, piece 3p).
 */
export default function ProposeScreen() {
  const { refresh: askOpening } = useOpening();
  // ("Leave" is the room's word.)
  const own = useWords("propose-form");
  const { leave } = useWords("room");
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  // (A request's id has the same shape as a proposal's.)
  const id = proposalIdOf(params.id);
  const [form, setForm] = useState<ProposeAnswer | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** The one-time form's day and time ("2026-12-05T17:00"; empty when none was chosen). */
  const [start, setStart] = useState("");
  /** Times are marked, or a note is typed, in the form with every time that works. */
  const [marked, setMarked] = useState(false);
  const [sent, setSent] = useState(false);
  const newest = useRef(0);
  /** The clock of the calendar the screen last showed. */
  const zone = useRef<string | null>(null);

  const read = useCallback(async () => {
    if (!id) return;
    const mine = ++newest.current;
    const answer = await ask<AppProposeWeek>(`/api/app/bookings/${id}/propose-week`, { body: {} });
    if (mine !== newest.current) return;
    const got = answer.ok ? proposeScreenOf(answer.data) : null;
    if (got) {
      // A time chosen on the one-time form belongs to the clock it was chosen on: on another clock it would be another hour.
      if (zone.current !== null && zone.current !== got.week.timeZone) setStart("");
      zone.current = got.week.timeZone;
      setForm(got);
      setProblem(null);
    } else if (!answer.ok && answer.code !== "unreachable") {
      // No longer to be answered this way (someone was faster, or it ran out): the server's sentence, and the way back.
      // What she had chosen went with the form, so leaving asks nothing.
      setStart("");
      setForm(null);
      setProblem(answer.message);
      if (!ABOUT_THIS.includes(answer.code)) void askOpening();
    } else {
      setProblem(answer.ok ? UNREACHABLE : answer.message);
    }
  }, [id, askOpening]);

  // Read when the screen comes to the front. Not while she is marking: the form keeps what was marked, and the
  // server looks at every time again when it is sent.
  useFocusEffect(
    useCallback(() => {
      void read();
    }, [read]),
  );

  const back = useCallback(() => (router.canGoBack() ? router.back() : router.replace("/")), []);
  // Leaving with something that was not sent asks first: the link back, the phone's own way back, and a swipe.
  // While it is being sent the screen stays: the answer ("Sent. …") belongs to the screen she then goes back to.
  const unsent = !sent && (marked || start !== "");
  usePreventRemove(unsent || busy, ({ repeat }) => {
    if (busy) return;
    askAt(own.unsentTitle, own.unsentWords, [
      { text: own.unsentStay, style: "cancel" },
      {
        text: leave,
        style: "destructive",
        onPress: () => {
          setMarked(false);
          setStart("");
          repeat();
        },
      },
    ]);
  });
  // Sent: back to where she came from, once nothing holds the screen back any more. Only while this screen is the one
  // in front: had she accepted a call now in the meantime, "back" would close that call's room. It then waits for her.
  useFocusEffect(
    useCallback(() => {
      if (sent) back();
    }, [sent, back]),
  );

  async function send(body: { start: string; zone: string } | MarkedSent) {
    if (!id || !form || busy || sent) return;
    setBusy(true);
    setSaid(null);
    const step = form.screen.invite ? "invite" : "stretches" in body ? "propose-times" : "propose";
    const done = await ask<AppBooking>(`/api/app/bookings/${id}/${step}`, { body });
    setBusy(false);
    if (done.ok && isBooking(done.data)) {
      keepSaid(REQUESTS_SAID, done.data.notice ?? "", Date.now(), id);
      setSent(true);
      return;
    }
    setSaid(done.ok ? UNREACHABLE : done.message);
    if (!done.ok && !ABOUT_THIS.includes(done.code)) void askOpening();
    // Refused: the form is read again, so it shows what holds now (a time zone that changed starts it again, empty).
    void read();
  }

  if (!id) return <Problem words={own.pageNotFound} onBack={back} />;
  if (!form) return problem ? <Problem words={problem} onRetry={() => void read()} onBack={back} /> : <Loading />;
  const { screen, week } = form;
  const times = form.times ? timesOf(form.times, week.timeZone) : null;
  return (
    <Page>
      <BackLink onBack={back} />
      <Title>{screen.title}</Title>
      <Words soft>
        {screen.asked}
        {localTime(form.askedFor)}
        {/* What follows the moment in a language that puts it first; a server from before piece 3o sends none. */}
        {screen.askedAfter ?? ""}
      </Words>
      {problem ? <Notice>{problem}</Notice> : null}
      {times ? (
        <MarkTimes key={times.timeZone} times={times} busy={busy} disabled={busy || sent} refused={said} note={screen.note} onSend={(marks) => void send(marks)} onDirty={setMarked} />
      ) : screen.one ? (
        <>
          <KeepWeek key={week.timeZone} week={week} start={start} minutes={form.minutes} lengthWords={form.lengthWords} disabled={busy || sent} onStart={setStart} asked={form.asked} askedKey={form.askedKey} opensOn={form.askedFor} />
          <WhenField label={screen.one.start} kind="moment" value={start} onChange={setStart} disabled={busy || sent} />
          <Words soft>{screen.one.hint}</Words>
          {said ? <Notice>{said}</Notice> : null}
          <Button label={screen.one.send} kind="plain" busy={busy} disabled={sent} onPress={() => void send({ start, zone: screen.one!.zone })} />
        </>
      ) : (
        <>
          <Words soft>{own.calendarNotLoaded}</Words>
          {said ? <Notice>{said}</Notice> : null}
        </>
      )}
    </Page>
  );
}
