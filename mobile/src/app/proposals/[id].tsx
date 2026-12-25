import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AppState } from "react-native";
import type { AppProposal } from "../../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { UNREACHABLE } from "@/lib/api-rules";
import { OpenTimes } from "@/hosts/open-times";
import { RequestBox } from "@/hosts/request-box";
import { localSpan, phoneZone } from "@/lib/home-rules";
import { useWords } from "@/lib/language";
import { useOpening } from "@/lib/opening";
import { saidFor } from "@/lib/just-said";
import { hostNoteOf, isProposal, proposalIdOf } from "@/lib/proposal-rules";
import { HostNoteLine } from "@/requests/host-note";
import { BackLink, Button, Card, Loading, Notice, Page, Problem, TextLink, Title, Words } from "@/ui/pieces";

/**
 * One proposal of other times (plans/131-propose-all-free-times.md, part 3): the website's page /proposals/[id] on
 * a phone. The one who was asked chooses on the calendar every call is booked on (`OpenTimes`, plans/122): the days
 * with a time to choose are green, a day's times stand under the calendar, in the phone's own time zone; and
 * "None of these work". The one who sent it sees how it stands, and can take it back.
 *
 * What stands under the chosen time: for a proposal that answers a request, the booking box, with the price and
 * the card, as on a host's page. For a call that is already booked, which needs no card step, one line and one
 * button; the press moves the call.
 *
 * Which times there are, who may do what and every sentence are the server's, said in the language the app asks
 * with (plans/171, part 3, piece 3p); it decides again at each press. The screen is read again whenever it comes to
 * the front, and after every step.
 */
export default function ProposalScreen() {
  const { refresh: askOpening } = useOpening();
  // What the screen says with nothing from the server to show.
  const own = useWords("propose-form");
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = proposalIdOf(params.id);
  const [page, setPage] = useState<AppProposal | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  /** What was just done: the sentence a step answered with, or the one the form that led here handed on ("Sent. …"). */
  const [said, setSaid] = useState<string | null>(() => saidFor(id));
  // The phone's time zone and the clock, as they were when the times were last read: the calendar groups its days by them.
  const [zone, setZone] = useState(phoneZone);
  const [clock, setClock] = useState(() => Date.now());
  const [busy, setBusy] = useState<"choose" | "none" | "take-back" | null>(null);
  const [pulling, setPulling] = useState(false);
  const newest = useRef(0);
  const acting = useRef(false);

  const read = useCallback(async () => {
    if (!id || acting.current) return;
    const mine = ++newest.current;
    const answer = await ask<AppProposal>(`/api/app/proposals/${id}`);
    if (mine !== newest.current) return;
    if (answer.ok && isProposal(answer.data)) {
      setPage(answer.data);
      setProblem(null);
      setZone(phoneZone());
      setClock(Date.now());
    } else if (!answer.ok && answer.code !== "unreachable") {
      setPage(null);
      setProblem(answer.message);
      void askOpening();
    } else {
      setProblem(answer.ok ? UNREACHABLE : answer.message);
    }
  }, [id, askOpening]);

  useFocusEffect(
    useCallback(() => {
      void read();
      const listener = AppState.addEventListener("change", (state) => {
        if (state === "active") void read();
      });
      return () => listener.remove();
    }, [read]),
  );

  /** One step, answered with the proposal as it stands afterwards. Refused: the server's sentence, and a fresh reading. */
  async function act(step: "choose" | "none" | "take-back", body: Record<string, string> = {}) {
    if (!id || acting.current) return;
    acting.current = true;
    newest.current++;
    setBusy(step);
    setSaid(null);
    const done = await ask<AppProposal>(`/api/app/proposals/${id}/${step}`, { body });
    acting.current = false;
    setBusy(null);
    if (done.ok && isProposal(done.data)) {
      setPage(done.data);
      setProblem(null);
      setSaid(done.data.notice);
      return;
    }
    setSaid(done.ok ? UNREACHABLE : done.message);
    void read();
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));
  if (!id) return <Problem words={own.pageNotFound} onBack={back} />;
  if (!page) return problem ? <Problem words={problem} onRetry={() => void read()} onBack={back} /> : <Loading />;

  const link = page.link;
  const { book, move } = page;
  return (
    <Page
      refreshing={pulling}
      onRefresh={() => {
        setPulling(true);
        setSaid(null);
        void read().finally(() => setPulling(false));
      }}
    >
      <BackLink onBack={back} />
      <Title>{page.title}</Title>
      {problem ? <Notice>{problem}</Notice> : null}
      {said ? <Notice>{said}</Notice> : null}
      {/* Her own words with these times (plans/155, part 4), for the person who chooses. */}
      {hostNoteOf(page.note) ? <HostNoteLine note={hostNoteOf(page.note)!} /> : null}
      {page.lines.map((line, index) => (
        <Words key={index}>
          {line.words}
          {line.at ? localSpan(line.at, line.minutes) : ""}
          {line.after ?? ""}
        </Words>
      ))}
      {page.noStarts ? <Words>{page.noStarts}</Words> : null}

      {page.starts.length > 0 ? (
        <Card>
          <OpenTimes
            starts={page.starts}
            zone={zone}
            now={clock}
            under={(start) =>
              book ? (
                // A request's time is asked for in the booking box, with its price and the card. A box of its own for each time.
                <RequestBox key={start} handle={book.handle} time={null} kept={null} proposal={{ id: page.id, start }} />
              ) : move ? (
                // A booked call: no card step and no words to agree to again. One line and the one button.
                <>
                  <Words>
                    {move.line}
                    {localSpan(start, page.minutes)}
                    {/* What follows the time is the server's too; one from before that sends none, and means a full stop. */}
                    {move.after ?? "."} {move.same}
                  </Words>
                  <Button label={move.button} busy={busy === "choose"} disabled={busy !== null} onPress={() => void act("choose", { start })} />
                </>
              ) : null
            }
          />
        </Card>
      ) : null}

      {page.none ? <Button label={page.none.button} kind="plain" busy={busy === "none"} disabled={busy !== null} onPress={() => void act("none")} /> : null}
      {page.takeBack ? <Button label={page.takeBack.button} kind="plain" busy={busy === "take-back"} disabled={busy !== null} onPress={() => void act("take-back")} /> : null}

      {link ? (
        <TextLink
          label={link.label}
          onPress={() => {
            if (link.call) router.push({ pathname: "/calls/[id]", params: { id: link.call } });
            else if (link.booking) router.push({ pathname: "/bookings/[id]", params: { id: link.booking } });
            else if (link.handle) router.push({ pathname: "/h/[handle]", params: { handle: link.handle } });
          }}
        />
      ) : null}
    </Page>
  );
}
