import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AppState } from "react-native";
import type { AppFollowers } from "../../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { UNREACHABLE } from "@/lib/api-rules";
import { useOpening } from "@/lib/opening";
import { isFollowers } from "@/lib/people-rules";
import { Asker } from "@/requests/asker";
import { BackLink, Card, Heading, Loading, Notice, Page, Problem, TextLink, Title, Words } from "@/ui/pieces";

/**
 * "Your followers" (plans/98-your-followers.md, part 2): the website's page /host/followers on a
 * phone. How many people follow this host, and a card for each, the newest first: the photo, the
 * name and the day the follow began. For a follower who asked her for a call, also what stands
 * beside a request of theirs, and her own note about them, which opens with a touch.
 *
 * Who is on the list, what a card holds and every sentence are the server's. The app is never
 * sent a follower's account id: a card has none, and a page is asked for by its number. Nothing
 * here can be changed. The list is asked for again whenever the screen comes to the front and
 * when the person comes back to the app.
 */
export default function HostFollowersScreen() {
  const { refresh: askOpening } = useOpening();
  const [page, setPage] = useState<AppFollowers | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [pulling, setPulling] = useState(false);
  /** Which page of the list is asked for. */
  const [number, setNumber] = useState(1);
  /** The cards whose note is open, by their place on the page: closed again whenever the list is read anew. */
  const [notes, setNotes] = useState<number[]>([]);
  /** Only the newest reading counts. */
  const newest = useRef(0);

  const read = useCallback(
    async (which: number) => {
      const mine = ++newest.current;
      const answer = await ask<AppFollowers>(which > 1 ? `/api/app/hosting/followers?page=${which}` : "/api/app/hosting/followers");
      if (mine !== newest.current) return;
      if (answer.ok && isFollowers(answer.data)) {
        setPage(answer.data);
        setProblem(null);
        // A place on the page may hold someone else now: no note stays open over a new reading.
        setNotes([]);
        // The server says which page this is (a number it does not know is its first page).
        setNumber(answer.data.page);
      } else if (!answer.ok && answer.code !== "unreachable") {
        // The server no longer takes this person for who they were: nothing of the list stays on the screen.
        setPage(null);
        setProblem(answer.message);
        void askOpening();
      } else {
        // Connect could not be reached. What is on the screen is the last answer that came, with a line saying so.
        setProblem(UNREACHABLE);
      }
    },
    [askOpening],
  );

  useFocusEffect(
    useCallback(() => {
      void read(number);
      const listener = AppState.addEventListener("change", (state) => {
        if (state === "active") void read(number);
      });
      return () => listener.remove();
    }, [read, number]),
  );

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));
  return (
    <Page
      refreshing={pulling}
      onRefresh={() => {
        setPulling(true);
        void read(number).finally(() => setPulling(false));
      }}
    >
      <BackLink onBack={back} />
      <Title>{page?.title ?? "Your followers"}</Title>
      {page ? (
        <>
          {page.count ? <Heading>{page.count}</Heading> : null}
          <Words soft>{page.intro}</Words>
          {problem ? <Notice>{problem}</Notice> : null}
          {page.none ? <Words>{page.none}</Words> : null}
          {page.people.map((one, at) => {
            const noteOpen = notes.includes(at);
            return (
              // The place on the page is the key: the app is never sent a follower's account id.
              <Card key={`${page.page}:${at}`}>
                <Asker
                  name={one.name}
                  photoId={one.photoId}
                  // The day the follow began, and under it the calls with her, for someone who asked her for one.
                  line={one.asked ? `${one.since}\n${one.asked.line}` : one.since}
                  rating={one.asked?.rating ?? null}
                  ratingWords={one.asked?.ratingWords ?? null}
                  idConfirmed={one.asked?.idConfirmed ?? false}
                />
                {one.asked?.member ? <Words>{one.asked.member}</Words> : null}
                {/* Her private note about them is closed until she opens it: she may be showing her screen to someone. */}
                {one.asked?.note ? <TextLink label={noteOpen ? page.labels.closeNote : page.labels.note} onPress={() => setNotes(noteOpen ? notes.filter((open) => open !== at) : [...notes, at])} /> : null}
                {one.asked?.note && noteOpen ? (
                  <>
                    <Heading>{one.asked.note.title}</Heading>
                    <Words soft>{one.asked.note.hint}</Words>
                    <Words>{one.asked.note.text}</Words>
                  </>
                ) : null}
              </Card>
            );
          })}
          {/* The pages beside this one, by number. Touching one asks for it; the screen shows it when it has come. */}
          {page.newer ? <TextLink label={page.newer.label} onPress={() => setNumber(page.newer!.page)} /> : null}
          {page.older ? <TextLink label={page.older.label} onPress={() => setNumber(page.older!.page)} /> : null}
        </>
      ) : problem ? (
        <Problem words={problem} onRetry={() => void read(number)} />
      ) : (
        <Loading />
      )}
    </Page>
  );
}
