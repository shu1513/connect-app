import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Text } from "react-native";
import type { AppCards } from "../../../src/lib/app-door/types";
import { say } from "../../../src/lib/home/say";
import { ask, unreachable } from "@/lib/api";
import { whereNext } from "@/lib/api-rules";
import { isCards } from "@/lib/book-rules";
import { useWatch } from "@/lib/here";
import { useLanguage, useWords, wordsNow } from "@/lib/language";
import { useOpening } from "@/lib/opening";
import { BackLink, Button, Card, Heading, Loading, Notice, Page, Problem, Title, Words } from "@/ui/pieces";

/**
 * "My cards" (plans/121-saved-cards.md): the website's page /account/cards on a phone. The cards the person
 * keeps for their calls, the one a new call uses on top, with "Use first" and "Remove". Never more of a card than
 * Stripe's own words for it ("Visa ending 4242"), and every sentence is the server's. A card gets into the list
 * when it is typed for a call; none is typed here.
 *
 * The server answers in the language in effect. The screen's own sentences (what is said when no answer came back,
 * and, for a server from before plans/171, piece 2h, what a screen reader says for a card's buttons) are of the
 * area "cards", in that language too.
 */
export default function CardsScreen() {
  const { refresh: askOpening } = useOpening();
  const own = useWords("cards");
  const language = useLanguage();
  const [page, setPage] = useState<AppCards | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const watch = useWatch();
  /** Only the newest reading counts, and none that was begun before a press was answered. */
  const newest = useRef(0);
  const working = useRef(false);

  const read = useCallback(async () => {
    const mine = ++newest.current;
    const answer = await ask<AppCards>("/api/app/cards");
    if (mine !== newest.current) return;
    if (answer.ok && isCards(answer.data)) {
      setPage(answer.data);
      setProblem(null);
    } else if (!answer.ok && answer.code !== "unreachable") {
      // The server no longer takes this person for who they were: nothing of the list stays on the screen.
      setPage(null);
      setProblem(answer.message);
      void askOpening();
    } else {
      setProblem(unreachable());
    }
  }, [askOpening]);

  useFocusEffect(
    useCallback(() => {
      setSaid(null);
      if (!working.current) void read();
    }, [read]),
  );

  /** "Use first" or "Remove": the server's answer is the list as it stands after, with its sentence. */
  async function step(id: string, name: "first" | "remove") {
    if (working.current) return;
    working.current = true;
    const still = watch();
    setBusy(`${name}:${id}`);
    setSaid(null);
    const answer = await ask<AppCards>(`/api/app/cards/${id}/${name}`, { body: {} });
    // A reading that was under way when the button was pressed may be older than the press: it no longer counts.
    newest.current++;
    if (answer.ok && isCards(answer.data)) {
      setPage(answer.data);
      setProblem(null);
      if (still()) setSaid(answer.data.said ?? null);
    } else if (!answer.ok && whereNext(answer.code) !== "stay") {
      setPage(null);
      setProblem(answer.message);
      void askOpening();
    } else {
      // A refusal is the server's own sentence. No answer, or one that cannot be read, is "not known": the list is read again.
      const refused = !answer.ok && answer.code !== "unreachable";
      await read();
      if (still()) setSaid(refused ? answer.message : wordsNow("cards").app.notKnown);
    }
    working.current = false;
    setBusy(null);
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));
  if (!page) return problem ? <Problem words={problem} onRetry={() => void read()} onBack={back} /> : <Loading />;
  return (
    <Page said={said}>
      <BackLink onBack={back} />
      <Title>{page.title}</Title>
      {said ? <Notice>{said}</Notice> : null}
      {problem ? <Notice>{problem}</Notice> : null}
      <Words soft>{page.cards.length > 0 ? page.intro : page.none}</Words>
      {page.cards.map((card) => (
        <Card key={card.id}>
          <Heading>{card.label}</Heading>
          <Words soft>
            {card.line}
            {card.first ? <Text>{` · ${page.usedFirst}`}</Text> : null}
          </Words>
          {card.first || card.expired ? null : <Button label={page.useFirst} says={card.says?.useFirst ?? say(own.app.useFirstNamed, { card: card.label }, language)} kind="plain" busy={busy === `first:${card.id}`} disabled={busy !== null} onPress={() => void step(card.id, "first")} />}
          <Button label={page.remove} says={card.says?.remove ?? say(own.app.removeNamed, { card: card.label }, language)} kind="plain" busy={busy === `remove:${card.id}`} disabled={busy !== null} onPress={() => void step(card.id, "remove")} />
        </Card>
      ))}
    </Page>
  );
}
