import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import type { AppMembershipList } from "../../../../src/lib/app-door/types";
import { ask, unreachable } from "@/lib/api";
import { useWords } from "@/lib/language";
import { isMembershipList } from "@/lib/membership-rules";
import { useOpening } from "@/lib/opening";
import { BackLink, Button, Card, Heading, Loading, Notice, Page, Problem, Title, Words } from "@/ui/pieces";

/**
 * A person's own memberships (plans/45-phone-apps/13-memberships.md, decision 2): the way to each
 * of them, whatever is switched on for the apps. Someone whose membership renews must always find
 * it here, to see what they pay for and to cancel. It shows what the server says and decides nothing.
 */
export default function MembershipsScreen() {
  // "Open", the button of a row, is the home page's word for the same button (the area "home"); the list itself is sent by the server.
  const { open } = useWords("home");
  const { refresh: askOpening } = useOpening();
  const [list, setList] = useState<AppMembershipList | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [pulling, setPulling] = useState(false);
  const newest = useRef(0);

  const load = useCallback(async () => {
    const mine = ++newest.current;
    const answer = await ask<AppMembershipList>("/api/app/memberships");
    if (mine !== newest.current) return;
    if (answer.ok && isMembershipList(answer.data)) {
      setList(answer.data);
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

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function pull() {
    setPulling(true);
    await load();
    setPulling(false);
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));
  if (!list) return problem ? <Problem words={problem} onRetry={() => void load()} onBack={back} /> : <Loading />;
  return (
    <Page refreshing={pulling} onRefresh={() => void pull()}>
      <BackLink onBack={back} />
      <Title>{list.title}</Title>
      {problem ? <Notice>{problem}</Notice> : null}
      {list.empty ? <Words soft>{list.empty}</Words> : null}
      {list.memberships.map((one) => (
        <Card key={one.id}>
          <Heading>{one.title}</Heading>
          <Words soft>{one.standing}</Words>
          <Button label={open} kind="plain" onPress={() => router.push({ pathname: "/memberships/[id]", params: { id: one.id } })} />
        </Card>
      ))}
    </Page>
  );
}
