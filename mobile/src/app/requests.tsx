import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AppState, View } from "react-native";
import { localTime } from "@/lib/home-rules";
import { earlierOf, proposedOf } from "@/lib/proposal-rules";
import { useOpening } from "@/lib/opening";
import { blocksSent } from "@/lib/requests-fresh";
import { EarlierRequests } from "@/requests/earlier";
import { RequestGroup, useRequestList } from "@/requests/list";
import { BackLink, Card, Heading, Loading, Notice, Page, Problem, TextLink, Title, Words } from "@/ui/pieces";

/**
 * The requests a host has to answer (plans/45-phone-apps/07-a-hosts-requests.md): the website's
 * list on a phone. Requests for the same time sit together, so she can compare the people who
 * asked for it. Accept and Decline ask once more. "Propose another time" opens a screen of its own
 * (plans/156-propose-in-its-own-box.md); back here, this list says what was sent. After any answer the list is
 * read again and shows what really happened, whichever answer won (the website and the phone, or two taps).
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
  const { list, problem, said, load, forget, hear } = requests;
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
      // Back from the screen of "Propose another time": what the server said there.
      hear();
      void load();
      const listener = AppState.addEventListener("change", (state) => {
        if (state === "active") void load();
      });
      const timer = refreshSeconds ? setInterval(() => (AppState.currentState === "active" ? void load() : undefined), refreshSeconds * 1000) : null;
      return () => {
        listener.remove();
        if (timer) clearInterval(timer);
      };
    }, [load, forget, hear, refreshSeconds]),
  );

  async function pull() {
    setPulling(true);
    await load();
    setPulling(false);
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));
  const proposed = list ? proposedOf(list.proposed) : null;
  const earlier = list ? earlierOf(list.earlier) : null;
  // Times a customer proposed for a booked call are not on this list (plans/143-home-rows-say-what-they-are.md, rule A):
  // they are on that call, under "Upcoming calls" on the home screen. The title counts only requests.
  if (!list) return problem ? <Problem words={problem} onRetry={() => void load()} onBack={back} /> : <Loading />;
  return (
    <Page refreshing={pulling} onRefresh={() => void pull()} said={said}>
      <BackLink onBack={back} />
      <Title>{list.title}</Title>
      {problem ? <Notice>{problem}</Notice> : null}
      {list.intro.map((line, index) => (
        <Words key={index} soft>
          {line}
        </Words>
      ))}
      {said ? <Notice>{said}</Notice> : null}
      {list.empty ? <Words soft>{list.empty}</Words> : null}
      {list.groups.map((group) => (
        <RequestGroup key={group.startsAt} group={group} requests={requests} availableNowOn={availableNowOn} />
      ))}
      {/* "Times I proposed" (plans/131, part 3): what she sent and the person has not answered yet. Each opens its own screen, where it can be taken back. */}
      {proposed ? (
        <Card>
          <Heading>{proposed.title}</Heading>
          {proposed.rows.map((row) => (
            <View key={row.id} style={{ gap: 2 }}>
              <Words>
                {row.words}
                {localTime(row.until)}
                {row.after ?? "."}
              </Words>
              <TextLink label={row.open} onPress={() => router.push({ pathname: "/proposals/[id]", params: { id: row.id } })} />
            </View>
          ))}
        </Card>
      ) : null}
      {/* "Earlier requests" (plans/155, part 3): the people whose request ended without a call, each with "Invite". */}
      {earlier ? <EarlierRequests earlier={earlier} requests={requests} /> : null}
    </Page>
  );
}
