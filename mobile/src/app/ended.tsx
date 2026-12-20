import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Alert } from "react-native";
import type { AppBlocked, AppEndedScreen, AppRated } from "../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { UNREACHABLE } from "@/lib/api-rules";
import { isId } from "@/lib/book-rules";
import { useWatch } from "@/lib/here";
import { forgetKeptFeed } from "@/lib/kept-feed";
import { isRated } from "@/lib/results-rules";
import { isBlocked, isEndedScreen } from "@/lib/room-rules";
import { useStarsSoon } from "@/lib/stars-soon";
import { Stars, type OpenStars } from "@/results/stars";
import { Button, Card, Loading, Notice, Page, Problem, TextLink, Words } from "@/ui/pieces";

/**
 * "Report" and "Block" after a call that was ended, for the one case in which the call's own screen is refused
 * (plans/51-end-call-now.md, decision 19): this copy of the app has become too old, or "18 and terms" is to do
 * again, while the call was on. The server still answers this screen then. Everyone else lands on the call's own
 * screen after a call, which has the two (plans/153-after-a-call-less-to-read.md; the founder, 20 December 2026:
 * "people know what block and report mean", and no "Neither"). So nothing is said under the buttons here either:
 * the stars, "Report" (the report form), "Block" (asked once more, then done) and the way to the call's screen.
 * Every word comes from the server, and so does who "Block" blocks: the app names only the call.
 */
export default function EndedScreen() {
  const { call, refused } = useLocalSearchParams<{ call?: string | string[]; refused?: string }>();
  const id = isId(call) ? call : null;
  // A screen of its own for each call.
  return <Ended key={id ?? "nowhere"} id={id} refused={refused === "1"} />;
}

function Ended({ id, refused }: { id: string | null; /** Opened because the call's own screen was refused (see the note above). */ refused: boolean }) {
  const watch = useWatch();
  const [screen, setScreen] = useState<AppEndedScreen | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [gone, setGone] = useState(id === null);
  const [blocking, setBlocking] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  /** The stars chosen and not yet sent, whether they are on their way, and why they were refused. */
  const [chosen, setChosen] = useState<number | null>(null);
  const [rating, setRating] = useState(false);
  const [rateSaid, setRateSaid] = useState<string | null>(null);
  /** What the server said after "Block" went through. */
  const [blocked, setBlocked] = useState<string | null>(null);
  const newest = useRef(0);
  const busy = useRef(false);

  const load = useCallback(async () => {
    if (!id) return;
    const mine = ++newest.current;
    const answer = await ask<AppEndedScreen>(`/api/app/calls/${id}/ended`);
    if (mine !== newest.current) return;
    if (answer.ok && isEndedScreen(answer.data)) {
      setScreen(answer.data);
      setProblem(null);
    } else if (!answer.ok && answer.code === "not_found") {
      setGone(true);
    } else {
      setProblem(answer.ok ? UNREACHABLE : answer.message);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      // Read again each time the screen is in front: coming back from the report form, a report may have been sent.
      void load();
      return () => {
        newest.current++;
      };
    }, [load]),
  );

  // On to the call's own screen (never a second copy of it over one that is open). When that screen was refused and
  // sent the person here, it is told so (`plain`): it then leads on to what is to do, and not back to this screen.
  const toResults = () => (!id ? router.replace("/") : refused ? router.replace({ pathname: "/results", params: { call: id, plain: "1" } }) : router.dismissTo({ pathname: "/results", params: { call: id } }));

  // The stars come by themselves the moment the call is over (plans/125): while they are seconds away, the screen reads itself again.
  useStarsSoon(screen?.stars?.state === "soon", load);

  /** Sends the stars. Saved: on to the call's results, which say so and show what comes next. Refused: said here. */
  async function rate(stars: number) {
    if (busy.current || !id) return;
    busy.current = true;
    setRating(true);
    setRateSaid(null);
    const answer = await ask<AppRated>(`/api/app/calls/${id}/rate`, { body: { stars } });
    busy.current = false;
    setRating(false);
    if (answer.ok && isRated(answer.data)) return toResults();
    setRateSaid(answer.ok ? UNREACHABLE : answer.message);
    void load();
  }

  /** A rating is final: the question is asked once more, in the server's words, and a "yes" only counts while this screen is still the one in front. */
  function askRate(open: OpenStars) {
    const choice = open.choices.find((one) => one.stars === chosen);
    if (!choice) return;
    const still = watch();
    Alert.alert(open.title, choice.sure, [
      { text: open.no, style: "cancel" },
      { text: open.send, onPress: () => (still() ? void rate(choice.stars) : undefined) },
    ]);
  }

  async function block() {
    if (busy.current || !id) return;
    busy.current = true;
    setBlocking(true);
    setSaid(null);
    // The feed kept on the phone for the next opening may hold that person's videos: it is forgotten (plans/119).
    forgetKeptFeed();
    const answer = await ask<AppBlocked>(`/api/app/calls/${id}/block`, { body: {} });
    if (answer.ok && isBlocked(answer.data)) {
      // What the server said became of it (also when a call still to come could not be cancelled yet), and the screen read anew.
      setBlocked(answer.data.notice);
      void load();
    }
    // Not reached, or the server could not say whether the block stands: said, and the button stays to try again (blocking twice is safe).
    else setSaid(answer.ok ? UNREACHABLE : answer.message);
    busy.current = false;
    setBlocking(false);
  }

  function askBlock() {
    if (!screen) return;
    // Asked once. A "yes" only counts while this screen is still the one in front.
    const still = watch();
    Alert.alert(screen.block.label, screen.block.sure, [
      { text: screen.block.no, style: "cancel" },
      {
        text: screen.block.yes,
        style: "destructive",
        onPress: () => {
          if (still()) void block();
        },
      },
    ]);
  }

  if (gone) {
    return (
      <Page title="Not found">
        <Words soft>There is no ended call here, or it is not yours.</Words>
        <Button label="Back" kind="plain" onPress={() => router.replace("/")} />
      </Page>
    );
  }
  if (!screen) return problem ? <Problem words={problem} onRetry={() => void load()} onBack={() => router.replace("/")} /> : <Loading />;

  return (
    <Page title={screen.title}>
      {problem ? <Notice>{problem}</Notice> : null}
      {/* The stars come the moment a call ends (plans/125). Nobody has to rate. */}
      {/* (For the second or two before they are there, "soon": no box and no words. They simply appear.) */}
      {screen.stars?.state === "open" || rateSaid ? (
        <Card>
          {rateSaid ? <Notice>{rateSaid}</Notice> : null}
          {screen.stars?.state === "open" ? (
            <Stars rating={screen.stars} chosen={chosen} onChoose={setChosen} busy={rating} disabled={rating || blocking} onSend={() => (screen.stars?.state === "open" ? askRate(screen.stars) : undefined)} />
          ) : null}
        </Card>
      ) : null}
      {/* (While the stars are being sent, nothing else is started: their answer leads on to the results.) */}
      <Button label={screen.report.label} kind="plain" disabled={rating} onPress={() => (id ? router.push({ pathname: "/report", params: { call: id } }) : undefined)} />

      {blocked || screen.block.done ? <Notice>{blocked ?? screen.block.doneWords}</Notice> : null}
      {/* The button stays after a block: blocking again is safe, and tries once more to cancel the calls still to come. */}
      <Button label={screen.block.label} kind="danger" busy={blocking} disabled={rating} onPress={askBlock} />
      {said ? <Notice>{said}</Notice> : null}

      <TextLink label={screen.results} onPress={toResults} />
    </Page>
  );
}
