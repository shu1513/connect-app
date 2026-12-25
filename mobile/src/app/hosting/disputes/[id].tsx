import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Text, View } from "react-native";
import type { AppDispute, AppDisputeChosen } from "../../../../../src/lib/app-door/types";
import { ask, unreachable } from "@/lib/api";
import { afterChoosing, isDispute, sameDisputeId } from "@/lib/dispute-rules";
import { useWatch } from "@/lib/here";
import { useWords } from "@/lib/language";
import { useOpening } from "@/lib/opening";
import { BackLink, Button, Card, Heading, Loading, Notice, Page, Problem, TextLink, Title, Words } from "@/ui/pieces";
import { Sentence } from "@/ui/sentence";
import { useColors } from "@/ui/theme";

type Choice = "fight" | "give_back";

/**
 * "A bank dispute" (plans/45-phone-apps/16c-a-bank-disputes-page.md): one bank dispute of a host,
 * as the website's page tells her: what it is about, where it stands, the two buttons while she
 * may choose, and what happened afterwards.
 *
 * Every sentence is the server's, and so is whether the buttons are there: the app holds no rule
 * about a dispute and never decides by its own clock. Whenever this screen comes to the front it
 * asks the server afresh. A press asks once more, sends her choice, says what the server
 * answered, and reads the dispute again: what stands on the screen afterwards is whatever that
 * reading says.
 *
 * Every time on it comes written out by the server, for the time zone saved on her account and
 * naming that zone: the screen has one zone (plans/58-one-time-zone-on-a-screen.md).
 *
 * The one sentence the app says by itself is the screen's name while nothing has arrived, in the
 * person's language (the area "dispute-titles"; plans/171, piece 4h).
 */
export default function DisputeScreen() {
  const { id: given } = useLocalSearchParams<{ id?: string | string[] }>();
  const id = sameDisputeId(given);
  // A screen of its own for each dispute.
  return <OneDispute key={id} id={id} />;
}

function OneDispute({ id }: { id: string }) {
  const { refresh: askOpening } = useOpening();
  const colors = useColors();
  const titles = useWords("dispute-titles");
  const [page, setPage] = useState<AppDispute | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  // One of the two buttons was pressed and the app is asking once more: this choice cannot be changed afterwards.
  const [asking, setAsking] = useState<Choice | null>(null);
  const [sending, setSending] = useState(false);
  const [pulling, setPulling] = useState(false);
  const watch = useWatch();
  const newest = useRef(0);
  const busy = useRef(false);
  const path = `/api/app/hosting/disputes/${id}`;

  /**
   * Asks how this dispute stands. `afresh` when the screen comes to the front: what was shown before is taken
   * down while the answer is on its way. `afterPress`: if Connect cannot be reached now, the screen is left alone
   * and "not reached" is given back, so that the press decides what becomes of it. Gives back what was read, or null.
   */
  const read = useCallback(
    async (afresh = false, afterPress = false): Promise<AppDispute | null | "not reached"> => {
      const mine = ++newest.current;
      if (afresh) {
        setPage(null);
        setProblem(null);
      }
      const answer = await ask<AppDispute>(path);
      if (mine !== newest.current) return null;
      // The question was about the buttons that were on the screen: with a new reading it is asked anew.
      setAsking(null);
      if (answer.ok && isDispute(answer.data) && answer.data.id === id) {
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

  /** The press after "are you sure": sends her choice, says what came back, and reads the dispute again. */
  async function choose(choice: Choice) {
    // Two quick presses are one request.
    if (busy.current) return;
    busy.current = true;
    const still = watch();
    setSending(true);
    setSaid(null);
    const answer = await ask<AppDisputeChosen>(`${path}/choose`, { body: { choice } });
    // Whatever came back, or nothing: what the server now says is what the screen shows.
    const now = await read(false, true);
    const words = afterChoosing(answer, now === "not reached" ? "not reached" : now?.choose ? "buttons" : "no buttons", unreachable());
    // How things stand now could not be read: the old screen, with its buttons, is taken down, whatever the press
    // answered. Her choice may be saved, or her time may be over. What the press answered is still said, and the
    // screen offers to try reading again.
    if (now === "not reached") {
      setPage(null);
      setProblem(unreachable());
    }
    // Said once the screen shows how things stand now, and only on the visit the press was made in.
    if (still()) setSaid(words);
    busy.current = false;
    setSending(false);
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/hosting/earnings"));
  const asked = asking && page?.choose ? (page.choose.options.find((option) => option.choice === asking) ?? null) : null;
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
      <Title>{page?.title ?? titles.dispute}</Title>
      {said ? <Notice>{said}</Notice> : null}
      {page ? (
        <>
          <Words>{page.about}</Words>
          <Card>
            {page.facts.map((fact) => (
              <Sentence key={fact.label} lead={`${fact.label}: `} parts={fact.words} />
            ))}
          </Card>
          {page.choose ? (
            <Card>
              <Heading>{page.choose.title}</Heading>
              <Sentence parts={page.choose.words} />
              {asked ? (
                // Asked once more, in the page, with the same paragraph: a touch by mistake must not decide this.
                <>
                  <Sentence parts={[{ bold: asked.label }]} />
                  <Words>{asked.words}</Words>
                  <Button label={asked.label} busy={sending} onPress={() => void choose(asked.choice)} />
                  <Button label={page.choose.no} kind="plain" disabled={sending} onPress={() => setAsking(null)} />
                </>
              ) : (
                page.choose.options.map((option) => (
                  <View key={option.choice}>
                    <Sentence parts={[{ bold: option.label }]} />
                    <Words soft>{option.words}</Words>
                    <Button label={option.label} kind="plain" onPress={() => setAsking(option.choice)} />
                  </View>
                ))
              )}
            </Card>
          ) : null}
          {page.answered.map((line, index) => (
            <Sentence key={index} parts={line} />
          ))}
          {page.means.map((line, index) =>
            line.linkFirst ? (
              // A paragraph that begins with the word that leads to her earnings (a translation may put it first).
              <Words key={index}>
                <Text accessibilityRole="link" style={{ color: colors.accent, textDecorationLine: "underline" }} onPress={() => router.push("/hosting/earnings")}>
                  {line.linkFirst.link}
                </Text>
                {line.linkFirst.after}
              </Words>
            ) : line.earnings ? (
              // One word of this paragraph leads to her earnings screen, where the website's leads to her Hosting page.
              <Words key={index}>
                {line.words}
                <Text accessibilityRole="link" style={{ color: colors.accent, textDecorationLine: "underline" }} onPress={() => router.push("/hosting/earnings")}>
                  {line.earnings.link}
                </Text>
                {line.earnings.after}
              </Words>
            ) : (
              <Words key={index}>{line.words}</Words>
            ),
          )}
          <Words soft>{page.write}</Words>
          {page.takeBacks ? (
            // Money taken back from her for this dispute: each entry leads to that take-back's own screen (part 16b).
            <Card>
              <Heading>{page.takeBacks.title}</Heading>
              <Words soft>{page.takeBacks.words}</Words>
              {page.takeBacks.entries.map((entry) => (
                <View key={entry.id}>
                  <Sentence parts={[{ bold: entry.amount }]} />
                  <TextLink label={entry.read} onPress={() => router.push({ pathname: "/hosting/owed/[id]", params: { id: entry.id } })} />
                </View>
              ))}
            </Card>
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
