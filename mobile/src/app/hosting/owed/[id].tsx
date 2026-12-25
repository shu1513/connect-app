import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useRef, useState } from "react";
import type { AppOwed, AppOwedObjected } from "../../../../../src/lib/app-door/types";
import { ask, unreachable } from "@/lib/api";
import { sameId } from "@/lib/book-rules";
import { useWatch } from "@/lib/here";
import { useWords } from "@/lib/language";
import { useOpening } from "@/lib/opening";
import { afterObjecting, isOwed } from "@/lib/owed-rules";
import { BackLink, Button, Field, Loading, Notice, Page, Problem, TextLink, Title, Words } from "@/ui/pieces";
import { Sentence } from "@/ui/sentence";

/**
 * "Money owed back" (plans/45-phone-apps/16b-money-owed-back.md): one amount a host owes back,
 * after a refund or after a lost bank dispute, as the website tells her, and the button "I think
 * this is wrong".
 *
 * Every sentence is the server's; the app holds no rule about money, and it does not judge what
 * she types. Whenever this screen comes to the front it asks the server afresh. A press sends her
 * text, says what the server answered, and reads the take-back again: what stands on the screen
 * afterwards is whatever that reading says.
 *
 * Every time on it comes written out by the server, for the time zone saved on her account and
 * naming that zone: the screen has one zone (plans/58-one-time-zone-on-a-screen.md).
 *
 * The one sentence the app says by itself is the screen's name while nothing has arrived, in the
 * person's language (the area "dispute-titles"; plans/171, piece 4h).
 */
export default function OwedScreen() {
  const { id: given } = useLocalSearchParams<{ id?: string | string[] }>();
  const id = sameId(given);
  // A screen of its own for each take-back.
  return <OneOwed key={id} id={id} />;
}

function OneOwed({ id }: { id: string }) {
  const { refresh: askOpening } = useOpening();
  const titles = useWords("dispute-titles");
  const [page, setPage] = useState<AppOwed | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  // What she is typing. It stays through a press that did not go through, and through leaving and coming back.
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [pulling, setPulling] = useState(false);
  const watch = useWatch();
  const newest = useRef(0);
  const busy = useRef(false);
  const path = `/api/app/hosting/owed/${id}`;

  /**
   * Asks how this take-back stands. `afresh` when the screen comes to the front: what was shown before is taken
   * down while the answer is on its way. `afterPress`: if Connect cannot be reached now, the screen is left alone
   * and "not reached" is given back, so that the press decides what becomes of it. Gives back what was read, or null.
   */
  const read = useCallback(
    async (afresh = false, afterPress = false): Promise<AppOwed | null | "not reached"> => {
      const mine = ++newest.current;
      if (afresh) {
        setPage(null);
        setProblem(null);
      }
      const answer = await ask<AppOwed>(path);
      if (mine !== newest.current) return null;
      if (answer.ok && isOwed(answer.data) && answer.data.id === id) {
        setPage(answer.data);
        setProblem(null);
        return answer.data;
      }
      if (afterPress && !answer.ok && answer.code === "unreachable") return "not reached";
      // What was shown before may no longer be so: it is not left standing as if it were.
      setPage(null);
      setProblem(answer.ok ? unreachable() : answer.message);
      if (!answer.ok && answer.code !== "unreachable" && answer.code !== "not_found") void askOpening();
      return null;
    },
    [askOpening, id, path],
  );

  useFocusEffect(
    useCallback(() => {
      // What an earlier visit's press answered belongs to that visit.
      setSaid(null);
      void read(true);
    }, [read]),
  );

  /** "I think this is wrong": sends what she typed, says what came back, and reads the take-back again. */
  async function object() {
    // Two quick presses are one request.
    if (busy.current) return;
    busy.current = true;
    const still = watch();
    setSending(true);
    setSaid(null);
    const answer = await ask<AppOwedObjected>(`${path}/object`, { body: { objection: text } });
    // Whatever came back, or nothing: what the server now says is what the screen shows.
    const now = await read(false, true);
    const after = afterObjecting(answer, now === "not reached" ? "not reached" : now?.object ? "box" : "no box", unreachable());
    // Connect has her objection, and how things stand now could not be read: the old screen, with its day and its
    // box, is taken down. The confirmation is said, and the screen offers to try reading again.
    if (now === "not reached" && !after.keepScreen) {
      setPage(null);
      setProblem(unreachable());
    }
    if (!after.keepText) setText("");
    // Said once the screen shows how things stand now, and only on the visit the press was made in.
    if (still()) setSaid(after.said);
    busy.current = false;
    setSending(false);
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/hosting/earnings"));
  return (
    <Page
      said={said}
      refreshing={pulling}
      onRefresh={() => {
        // Not while a press is under way: its own reading must be the newest.
        if (busy.current) return;
        setPulling(true);
        void read().finally(() => setPulling(false));
      }}
    >
      <BackLink onBack={back} />
      <Title>{page?.title ?? titles.owed}</Title>
      {said ? <Notice>{said}</Notice> : null}
      {page ? (
        <>
          {page.lines.map((line, index) => (
            <Sentence key={index} parts={line} />
          ))}
          {page.write ? <Words soft>{page.write}</Words> : null}
          {/* After a lost bank dispute: the way to that dispute's own screen (part 16c). */}
          {page.dispute ? <TextLink label={page.dispute.read} onPress={() => router.push({ pathname: "/hosting/disputes/[id]", params: { id: page.dispute!.id } })} /> : null}
          {page.object ? (
            <>
              <Field label={page.object.label} value={text} onChangeText={setText} multiline maxLength={page.object.max} editable={!sending} />
              {/* The button does nothing while the box is empty; the server judges everything else. */}
              <Button label={page.object.button} busy={sending} disabled={text.trim() === ""} onPress={() => void object()} />
            </>
          ) : null}
        </>
      ) : problem ? (
        <Problem
          words={problem}
          onRetry={() => {
            // Not while a press is under way: its own reading must be the newest, or what it found out would be lost.
            if (busy.current) return;
            void read();
          }}
        />
      ) : (
        <Loading />
      )}
    </Page>
  );
}
