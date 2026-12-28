import { router, useFocusEffect } from "expo-router";
import { Fragment, useCallback, useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { AppEarnings, AppEarningsCollected } from "../../../../src/lib/app-door/types";
import { ask, unreachable } from "@/lib/api";
import { isEarnings, saidAfterPress, waitingFoldLabel, waitingFolds } from "@/lib/earnings-rules";
import { useWatch } from "@/lib/here";
import { useWords } from "@/lib/language";
import { useSigns } from "@/ui/signs";
import { useOpening } from "@/lib/opening";
import { BackLink, Button, Card, Loading, Notice, Page, Problem, TextLink, Title, Words } from "@/ui/pieces";
import { Sentence } from "@/ui/sentence";

/**
 * "My earnings" (plans/45-phone-apps/16-a-hosts-earnings.md): what a host has earned and not
 * collected yet, the button to collect it, and what her last collection really did, as the
 * website's Hosting page shows it.
 *
 * Every amount and every sentence is the server's, in her language
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3i); nothing about money is worked out on the
 * phone, and the screen types no sentence of its own. Whenever this screen comes to the front it asks the server afresh. A press sends the
 * number that came with the button, says what the server answered, and reads everything again:
 * what stands on the screen afterwards is whatever that reading says.
 *
 * Every time on it comes written out by the server, for the time zone saved on her account and
 * naming that zone: the screen has one zone (plans/58-one-time-zone-on-a-screen.md).
 */
export default function HostEarningsScreen() {
  const signs = useSigns();
  const { refresh: askOpening } = useOpening();
  // Until the server's answer is here, the screen's name is the Hosting screen's row that led to it.
  const title = useWords("hosting").app.earnings;
  const [page, setPage] = useState<AppEarnings | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  // "Collect earnings" was pressed once and the app is asking once more: a touch by mistake must not move money.
  const [asking, setAsking] = useState(false);
  const [sending, setSending] = useState(false);
  // A long list under "Not ready yet" is folded until she opens it (plans/63-three-small-decisions.md).
  const [listOpen, setListOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [pulling, setPulling] = useState(false);
  const watch = useWatch();
  const newest = useRef(0);
  const busy = useRef(false);

  /**
   * Asks how her earnings stand. `afresh` when the screen comes to the front: what was shown before is taken
   * down while the answer is on its way, so an amount from an earlier visit never stands beside the button.
   */
  const read = useCallback(async (afresh = false) => {
    const mine = ++newest.current;
    if (afresh) {
      setPage(null);
      setProblem(null);
    }
    const answer = await ask<AppEarnings>("/api/app/hosting/earnings");
    if (mine !== newest.current) return;
    // The question is about the amounts that were on the screen: with a new reading it is asked anew.
    setAsking(false);
    if (answer.ok && isEarnings(answer.data)) {
      setPage(answer.data);
      setProblem(null);
    } else {
      // What was shown before may no longer be so: it is not left standing as if it were.
      setPage(null);
      setProblem(answer.ok ? unreachable() : answer.message);
      if (!answer.ok && answer.code !== "unreachable") void askOpening();
    }
  }, [askOpening]);

  useFocusEffect(
    useCallback(() => {
      // What an earlier visit's press answered belongs to that visit.
      setSaid(null);
      void read(true);
    }, [read]),
  );

  /** The press after "are you sure": sends the collection's number, says what came back, and reads again. */
  async function collect(id: string, notKnown: string, seen?: string) {
    // Two quick presses are one request. (The same number is one collection in any case.)
    if (busy.current) return;
    busy.current = true;
    const still = watch();
    setSending(true);
    setSaid(null);
    // The server sends the shares before it answers, which can take longer than the app usually waits.
    const answer = await ask<AppEarningsCollected>("/api/app/hosting/earnings/collect", { body: seen ? { collectionId: id, seen } : { collectionId: id }, slow: true });
    const words = saidAfterPress(answer, notKnown);
    // Whatever came back, or nothing: what the server now says is what the screen shows.
    await read();
    // Said once the screen shows how things stand now, and only on the visit the press was made in.
    if (still()) setSaid(words);
    busy.current = false;
    setSending(false);
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/hosting"));
  const box = page?.box ?? null;
  const fold = box?.waiting?.fold;
  const folded = waitingFolds(box?.waiting?.lines.length ?? 0, fold);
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
      <Title>{page?.title ?? title}</Title>
      {said ? <Notice>{said}</Notice> : null}
      {page ? (
        <>
          {page.lastKnown ? <Notice>{page.lastKnown}</Notice> : null}
          {page.none ? <Words>{page.none}</Words> : null}
          {box ? (
            <>
              {/* The rules are folded behind one button (the founder, 21 December 2026: less to read). A server from before sends no button: they stand open. */}
              {box.rulesFold && box.rules.length > 0 ? <Button label={box.rulesFold} kind="plain" onPress={() => setRulesOpen((open) => !open)} /> : null}
              {!box.rulesFold || rulesOpen
                ? box.rules.map((one) => (
                    <Words key={one} soft>
                      {one}
                    </Words>
                  ))
                : null}
              <Sentence parts={box.ready} />
              {box.why ? <Sentence parts={box.why} soft /> : null}
              {box.collect ? (
                asking ? (
                  // Asked once more, in the page, with the same sentence and its amounts.
                  <Card>
                    <Words>{box.collect.words}</Words>
                    {/* The question and its "yes" are the server's. A server from before sends neither: the button's own name then stands under the sentence. */}
                    {box.collect.sure ? <Words>{box.collect.sure}</Words> : null}
                    <Button label={box.collect.yes ?? box.collect.button} busy={sending} onPress={() => void collect(box.collect!.id, box.collect!.notKnown, box.collect!.seen)} />
                    <Button label={box.collect.no} kind="plain" disabled={sending} onPress={() => setAsking(false)} />
                  </Card>
                ) : (
                  <>
                    <Words>{box.collect.words}</Words>
                    <Button label={box.collect.button} onPress={() => setAsking(true)} />
                  </>
                )
              ) : null}
            </>
          ) : null}
          {/* Only when the payout account is the reason she cannot collect. */}
          {page.toPayouts ? <Button label={page.toPayouts} kind="plain" onPress={() => router.push("/hosting/payouts")} /> : null}
          {box ? (
            <>
              {box.waiting ? (
                <Card>
                  <Sentence parts={box.waiting.words} />
                  {/* The total always stands. More than six lines are folded behind one button, as on the website. */}
                  {folded && fold ? (
                    <Pressable accessibilityRole="button" accessibilityState={{ expanded: listOpen }} accessibilityLabel={waitingFoldLabel(listOpen, fold)} onPress={() => setListOpen(!listOpen)} style={styles.fold}>
                      <Words>
                        {signs.fold(listOpen)} {waitingFoldLabel(listOpen, fold)}
                      </Words>
                    </Pressable>
                  ) : null}
                  {(folded && !listOpen ? [] : box.waiting.lines).map((line, index) => (
                    <Fragment key={index}>
                      {line.callId ? (
                        // A call's line leads to that call's results.
                        <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: "/results", params: { call: line.callId! } })}>
                          <Sentence parts={line.words} />
                        </Pressable>
                      ) : (
                        <Sentence parts={line.words} />
                      )}
                      {/* A line that a bank dispute holds back leads to that dispute's screen (part 16c). Nothing leads anywhere from "Other earnings". */}
                      {line.dispute ? <TextLink label={line.dispute.read} onPress={() => router.push({ pathname: "/hosting/disputes/[id]", params: { id: line.dispute!.id } })} /> : null}
                    </Fragment>
                  ))}
                </Card>
              ) : null}
              {box.last ? <Sentence parts={box.last} /> : null}
              {box.owed ? (
                // Money she owes back, or that was taken back: each entry in the server's sentence, with the way to its own screen.
                <Card>
                  <Sentence parts={[{ bold: box.owed.title }]} />
                  {box.owed.entries.map((entry) => (
                    <View key={entry.id}>
                      <Sentence parts={entry.words} />
                      <TextLink label={entry.read} onPress={() => router.push({ pathname: "/hosting/owed/[id]", params: { id: entry.id } })} />
                    </View>
                  ))}
                </Card>
              ) : null}
              {box.disputes ? (
                // Her bank disputes: those that are open, and the latest that are over. Each entry leads to its own screen (part 16c).
                <Card>
                  <Sentence parts={[{ bold: box.disputes.title }]} />
                  {box.disputes.entries.map((entry) => (
                    <Pressable key={entry.id} accessibilityRole="link" onPress={() => router.push({ pathname: "/hosting/disputes/[id]", params: { id: entry.id } })}>
                      <Words>{entry.about}</Words>
                      {/* The amount and where it stands: the server's whole sentence (plans/171, piece 4h). A server from before sends the two alone. */}
                      <Words soft>{entry.line ?? `${entry.amount}: ${entry.where}`}</Words>
                    </Pressable>
                  ))}
                </Card>
              ) : null}
              <Words soft>{box.after}</Words>
            </>
          ) : null}
          {page.statement ? <Words soft>{page.statement}</Words> : null}
        </>
      ) : problem ? (
        <Problem words={problem} onRetry={() => void read()} />
      ) : (
        <Loading />
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  fold: { minHeight: 44, justifyContent: "center" },
});
