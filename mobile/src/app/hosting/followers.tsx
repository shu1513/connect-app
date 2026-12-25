import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AppState } from "react-native";
import type { AppFollowers } from "../../../../src/lib/app-door/types";
import { noteShown } from "../../../../src/lib/home/note-page";
import { ask, unreachable } from "@/lib/api";
import { ownTagNow } from "@/lib/date-locale";
import { useLanguage, useWords } from "@/lib/language";
import { useOpening } from "@/lib/opening";
import { isFollowers } from "@/lib/people-rules";
import { Asker } from "@/requests/asker";
import { BackLink, Card, Heading, Loading, Notice, Page, Problem, TextLink, Title, Words } from "@/ui/pieces";

/**
 * "My followers" (plans/98-your-followers.md, part 2): the website's page /host/followers on a
 * phone. How many people follow this host, and a card for each, the newest first: the photo, the
 * name and the day the follow began. For a follower who asked her for a call, also what stands
 * beside a request of theirs, and her own note about them, which opens with a touch. A follower
 * whose own host page is open to everyone has a link to it (part 3).
 *
 * Who is on the list, what a card holds and every sentence are the server's. The app is never
 * sent a follower's account id: a card has none, and a page is asked for by its number. Nothing
 * here can be changed. The list is asked for again whenever the screen comes to the front and
 * when the person comes back to the app.
 */
export default function HostFollowersScreen() {
  // What the screen says by itself, in the app's language (plans/171, piece 3t): its title before the answer has
  // come. Everything else is the server's, in the asker's language.
  const own = useWords("people");
  const language = useLanguage();
  const { refresh: askOpening } = useOpening();
  const [page, setPage] = useState<AppFollowers | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [pulling, setPulling] = useState(false);
  /** The cards whose note is open, by their place on the page: closed again whenever the list is read anew. */
  const [notes, setNotes] = useState<number[]>([]);
  /** Asks the page to go to its top: after another page of the list has come, or could not be fetched. */
  const [top, setTop] = useState<{ y: number } | null>(null);
  /** Which page of the list is on the screen: the server says so with each answer. */
  const shown = useRef(1);
  /** Only the newest reading counts. */
  const newest = useRef(0);

  /**
   * Reads one page of the list. `turning`: she touched "Older followers" or "Newer followers". The page on the
   * screen changes only when the other one has really come, so the same link can be touched again after a
   * failure; and the screen then goes to its top, where the new page begins and where a failure is said.
   */
  const read = useCallback(
    async (which: number, turning = false) => {
      const mine = ++newest.current;
      const answer = await ask<AppFollowers>(which > 1 ? `/api/app/hosting/followers?page=${which}` : "/api/app/hosting/followers");
      if (mine !== newest.current) return;
      if (answer.ok && isFollowers(answer.data)) {
        setPage(answer.data);
        setProblem(null);
        // A place on the page may hold someone else now: no note stays open over a new reading.
        setNotes([]);
        // The server says which page this is (a number it does not know is its first page).
        shown.current = answer.data.page;
        if (turning) setTop({ y: 0 });
      } else if (!answer.ok && answer.code !== "unreachable") {
        // The server no longer takes this person for who they were: nothing of the list stays on the screen.
        setPage(null);
        setProblem(answer.message);
        void askOpening();
      } else {
        // Connect could not be reached. What is on the screen is the last answer that came, with a line saying so.
        setProblem(unreachable());
        if (turning) setTop({ y: 0 });
      }
    },
    [askOpening],
  );

  useFocusEffect(
    useCallback(() => {
      void read(shown.current);
      const listener = AppState.addEventListener("change", (state) => {
        if (state === "active") void read(shown.current);
      });
      return () => listener.remove();
    }, [read]),
  );

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));
  return (
    <Page
      place={top}
      refreshing={pulling}
      onRefresh={() => {
        setPulling(true);
        void read(shown.current).finally(() => setPulling(false));
      }}
    >
      <BackLink onBack={back} />
      <Title>{page?.title ?? own.followersTitle}</Title>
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
                  accounts={one.accounts}
                  // The day the follow began, and under it the calls with her, for someone who asked her for one.
                  line={one.asked ? `${one.since}\n${one.asked.line}` : one.since}
                  rating={one.asked?.rating ?? null}
                  ratingWords={one.asked?.ratingWords ?? null}
                  idConfirmed={one.asked?.idConfirmed ?? false}
                />
                {/* Their own host page, while it is open to everyone: the screen every list of hosts opens. */}
                {one.hostPage ? <TextLink label={one.hostPage.label} onPress={() => router.push({ pathname: "/h/[handle]", params: { handle: one.hostPage!.handle } })} /> : null}
                {one.asked?.member ? <Words>{one.asked.member}</Words> : null}
                {/* Her private note about them is closed until she opens it: she may be showing her screen to someone. */}
                {one.asked?.note ? <TextLink label={noteOpen ? page.labels.closeNote : page.labels.note} onPress={() => setNotes(noteOpen ? notes.filter((open) => open !== at) : [...notes, at])} /> : null}
                {one.asked?.note && noteOpen ? (
                  <>
                    <Heading>{one.asked.note.title}</Heading>
                    {/* Her note is only shown here: a date line in it is written the reader's way. */}
                    <Words>{noteShown(one.asked.note.text, language, ownTagNow())}</Words>
                  </>
                ) : null}
              </Card>
            );
          })}
          {/* The pages beside this one, by number. Touching one asks for it; the screen shows it when it has come. */}
          {page.newer ? <TextLink label={page.newer.label} onPress={() => void read(page.newer!.page, true)} /> : null}
          {page.older ? <TextLink label={page.older.label} onPress={() => void read(page.older!.page, true)} /> : null}
        </>
      ) : problem ? (
        <Problem words={problem} onRetry={() => void read(shown.current)} />
      ) : (
        <Loading />
      )}
    </Page>
  );
}
