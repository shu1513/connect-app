import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AppState, View } from "react-native";
import { localTime } from "@/lib/home-rules";
import { proposedOf } from "@/lib/proposal-rules";
import { choicesOf } from "@/lib/request-rules";
import { ChoiceRows } from "@/home/own-requests";
import { useOpening } from "@/lib/opening";
import { blocksSent } from "@/lib/requests-fresh";
import { RequestGroup, useRequestList } from "@/requests/list";
import { BackLink, Card, Heading, Loading, Notice, Page, Problem, TextLink, Title, Words } from "@/ui/pieces";

/**
 * The requests a host has to answer (plans/45-phone-apps/07-a-hosts-requests.md): the website's
 * list on a phone. Requests for the same time sit together, so she can compare the people who
 * asked for it. Accept asks once more; Decline does not. "Propose another time" is a small form
 * under the two (plans/69-home-page-in-order.md, decision 4). After any answer the list is read again
 * and shows what really happened, whichever answer won (the website and the phone, or two taps).
 *
 * What is shown about each person is decided on the server. The list asks again by itself while
 * it is in front: a request for a call right now needs its answer within minutes.
 *
 * Reading the list, answering, and how one time's people are drawn are in `requests/list.tsx`, shared
 * with the box a requested time opens on the home screen's calendar (plans/93-calendar-pop-up.md).
 */
export default function RequestsScreen() {
  const { opening, refresh: askOpening } = useOpening();
  const availableNowOn = opening.kind === "ready" && opening.start.switches.availableNow;
  const requests = useRequestList(askOpening);
  const { list, problem, said, atForm, load, forget } = requests;
  const [pulling, setPulling] = useState(false);
  /** How many blocks had been sent when this list was last emptied or first shown (see lib/requests-fresh.ts). */
  const blocksSeen = useRef(blocksSent());
  const refreshSeconds = list?.refreshSeconds ?? null;

  useFocusEffect(
    useCallback(() => {
      // Someone was blocked from a request's screen since this list was read: what it held is not shown again,
      // not while the fresh reading is on its way and not if that reading fails.
      if (blocksSent() !== blocksSeen.current) {
        blocksSeen.current = blocksSent();
        forget();
      }
      void load();
      const listener = AppState.addEventListener("change", (state) => {
        if (state === "active") void load();
      });
      const timer = refreshSeconds ? setInterval(() => (AppState.currentState === "active" ? void load() : undefined), refreshSeconds * 1000) : null;
      return () => {
        listener.remove();
        if (timer) clearInterval(timer);
      };
    }, [load, forget, refreshSeconds]),
  );

  async function pull() {
    setPulling(true);
    await load();
    setPulling(false);
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));
  const proposed = list ? proposedOf(list.proposed) : null;
  // Times a customer proposed for a booked call, which wait for her choice (plans/142): on top, and counted in the title.
  const choices = choicesOf(list?.withChoices?.choices);
  const counted = choices.length > 0 && typeof list?.withChoices?.title === "string" ? list.withChoices.title : null;
  if (!list) return problem ? <Problem words={problem} onRetry={() => void load()} onBack={back} /> : <Loading />;
  return (
    <Page refreshing={pulling} onRefresh={() => void pull()}>
      <BackLink onBack={back} />
      <Title>{counted ?? list.title}</Title>
      {problem ? <Notice>{problem}</Notice> : null}
      {list.intro.map((line, index) => (
        <Words key={index} soft>
          {line}
        </Words>
      ))}
      {said && !atForm ? <Notice>{said}</Notice> : null}
      {choices.length > 0 ? (
        <Card>
          <ChoiceRows choices={choices} />
        </Card>
      ) : null}
      {list.empty && choices.length === 0 ? <Words soft>{list.empty}</Words> : null}
      {list.groups.map((group) => (
        <RequestGroup key={group.startsAt} group={group} requests={requests} availableNowOn={availableNowOn} />
      ))}
      {/* "Times you proposed" (plans/131, part 3): what she sent and the person has not answered yet. Each opens its own screen, where it can be taken back. */}
      {proposed ? (
        <Card>
          <Heading>{proposed.title}</Heading>
          {proposed.rows.map((row) => (
            <View key={row.id} style={{ gap: 2 }}>
              <Words>
                {row.words}
                {localTime(row.until)}.
              </Words>
              <TextLink label={row.open} onPress={() => router.push({ pathname: "/proposals/[id]", params: { id: row.id } })} />
            </View>
          ))}
        </Card>
      ) : null}
    </Page>
  );
}
