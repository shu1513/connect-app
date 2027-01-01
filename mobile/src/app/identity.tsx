import { router, useFocusEffect } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useCallback, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import type { AppIdentity, AppIdentityStart } from "../../../src/lib/app-door/types";
import { STRIPE_ID_HELP } from "../../../src/lib/home/id-check-words";
import { ask, unreachable } from "@/lib/api";
import { isIdentity, isStripeCheckPage } from "@/lib/book-rules";
import { useWatch } from "@/lib/here";
import { useWords } from "@/lib/language";
import { IdWaiting } from "@/hosts/confirm-id-box";
import { useOpening } from "@/lib/opening";
import { openOutside, openWebsite } from "@/lib/website";
import { LegalText } from "@/ui/legal-text";
import { BackLink, Button, Card, Heading, Loading, MarkedWords, Notice, Page, Problem, TextLink, Tick, Title, Words } from "@/ui/pieces";

/** How long the app waits, after one answer has come, before it asks again while Stripe is still looking at a check. */
const PENDING_SECONDS = 5;

/**
 * "Verify who I am": the identity check (plans/45-phone-apps/06-asking-for-a-call.md,
 * decision 6). The check itself happens on Stripe's own page, in the phone's browser sheet over
 * the app; the app opens that page and nothing else there. Nothing of the app's sign-in goes into
 * the sheet, and nothing the sheet shows is believed: where the check stands is asked of the
 * server, for the person signed in to the app, and the server asks Stripe.
 *
 * Under the button stands one small line, "By continuing you agree to the Identity Check Notice.", whose marked
 * words open the notice (plans/176-two-steps-to-start.md, part 4; as on the website). Pressing the button is the
 * person's agreement to it (plans/46-agreements-live.md, decision 9): the app says which version it was sent, and
 * the server writes that down before Stripe is asked for anything. If the notice has changed meanwhile, nothing is
 * started and the screen is read again. No box is ticked: the promise that the check is the person's own stands
 * in the notice.
 *
 * A server from before plans/176 sends no such line and still asks for the tick: the notice in full and the box
 * are then drawn as before.
 */
export default function IdentityScreen() {
  const { refresh: askOpening } = useOpening();
  const watch = useWatch();
  // What the app says by itself here (plans/171, piece 3g); everything else on the screen is the server's, in the same language.
  const screen = useWords("id-check").app;
  // "Continue" is the sign-in screens' word.
  const goOn = useWords("sign-in").goOn;
  const [state, setState] = useState<AppIdentity | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  /** The box above the button, for a server from before plans/176. It never outlives a press: it is ticked afresh for every check that is started. */
  const [own, setOwn] = useState(false);
  const [pulling, setPulling] = useState(false);
  /** The question that is on its way, if one is: there is never a second one beside it. */
  const flight = useRef<Promise<void> | null>(null);
  const busy = useRef(false);
  // (With the lines of the wait, since plans/200, that part asks again itself, for three minutes: `IdWaiting`.)
  const pending = state?.pending === true && !state.passed && !state.waiting;

  /** Asks where the check stands. While one question is on its way, asking again waits for that same answer. */
  const load = useCallback((): Promise<void> => {
    if (flight.current) return flight.current;
    const run = (async () => {
      const answer = await ask<AppIdentity>("/api/app/identity");
      if (answer.ok && isIdentity(answer.data)) {
        setState(answer.data);
        setProblem(null);
      } else if (!answer.ok && answer.code !== "unreachable") {
        setState(null);
        setProblem(answer.message);
        void askOpening();
      } else {
        setProblem(answer.ok ? unreachable() : answer.message);
      }
    })().finally(() => {
      flight.current = null;
    });
    flight.current = run;
    return run;
  }, [askOpening]);

  /** Asks afresh: an answer that was already on its way may be older than what was just done. */
  const loadFresh = useCallback(async () => {
    if (flight.current) await flight.current.catch(() => {});
    await load();
  }, [load]);

  // While the screen is in front: now, on coming back to the app (the browser sheet was closed, or the link on
  // Connect's page was pressed), and, while Stripe is still looking, again a few seconds after each answer.
  useFocusEffect(
    useCallback(() => {
      let over = false;
      let timer: ReturnType<typeof setTimeout> | null = null;
      void load();
      const listener = AppState.addEventListener("change", (now) => {
        if (now !== "active") return;
        // Back in the app: an iPhone's browser sheet is closed if it is still up (Android's closes with its own button).
        if (Platform.OS === "ios") void Promise.resolve(WebBrowser.dismissBrowser()).catch(() => {});
        void loadFresh();
      });
      // One question after the other: the next is asked only once the one before has been answered.
      const again = () => {
        timer = setTimeout(async () => {
          if (AppState.currentState === "active") await load().catch(() => {});
          if (!over) again();
        }, PENDING_SECONDS * 1000);
      };
      if (pending) again();
      return () => {
        over = true;
        listener.remove();
        if (timer) clearTimeout(timer);
      };
    }, [load, loadFresh, pending]),
  );

  async function pull() {
    setPulling(true);
    await loadFresh();
    setPulling(false);
  }

  /** Asks the server to start a check, and opens Stripe's page for it in the browser sheet. */
  async function start() {
    // The notice on the screen at this press is the one agreed to. Without one there is nothing to press.
    const notice = state?.notice;
    if (busy.current || !notice) return;
    // (A server from before plans/176 sends no small line, and asks for the tick.)
    const ticks = typeof state?.agreeLine !== "string";
    if (ticks && !own) {
      setSaid(screen.tickFirst);
      return;
    }
    busy.current = true;
    const still = watch();
    setStarting(true);
    setSaid(null);
    const answer = await ask<AppIdentityStart>("/api/app/identity/start", { body: { agreements: state?.agreed === true ? [] : [{ name: notice.name, version: notice.version }], ...(ticks ? { own: true } : {}) } });
    setOwn(false);
    if (answer.ok && isStripeCheckPage(answer.data.url)) {
      // Only Stripe's own page is ever opened here, whatever the answer says. And only on the screen it was asked
      // from, for the person who asked: an answer that comes after they have left this screen, or after somebody
      // else has signed in, opens nothing (the check it started stays theirs, and can be started again).
      if (still() && !(await openOutside(answer.data.url, still))) setSaid(screen.notOpened);
    } else if (!answer.ok && (answer.code === "not_valid" || answer.code === "paused" || answer.code === "unreachable")) {
      setSaid(answer.message);
    } else if (!answer.ok) {
      setSaid(answer.message);
      void askOpening();
    } else {
      setSaid(unreachable());
    }
    await loadFresh();
    busy.current = false;
    setStarting(false);
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));
  if (!state) return problem ? <Problem words={problem} onRetry={() => void load()} onBack={back} /> : <Loading />;
  const agreeLine = typeof state.agreeLine === "string" ? state.agreeLine : null;
  const whatLine = typeof state.whatLine === "string" ? state.whatLine : null;
  // Stripe is looking at a check (plans/200, rule 9): only the two lines, in the middle of the screen, and nothing
  // to press (no title either: the lines say what is happening). The screen asks again by itself, and shows the
  // result when it is there.
  if (state.waiting && !state.passed) {
    return (
      <Page refreshing={pulling} onRefresh={() => void pull()}>
        <BackLink onBack={back} />
        {problem ? <Notice>{problem}</Notice> : null}
        <IdWaiting whole box={state.waiting} onRead={load} />
      </Page>
    );
  }
  return (
    <Page refreshing={pulling} onRefresh={() => void pull()}>
      <BackLink onBack={back} />
      <Title>{state.title}</Title>
      {problem ? <Notice>{problem}</Notice> : null}
      {/* A check refused for its ID (plans/86-one-id-one-account.md): the server's sentence, in a box above the rest. */}
      {state.refused ? <Notice>{state.refused}</Notice> : null}
      {/* The first sentence names Stripe, and the name opens Stripe's own page about its ID check. */}
      {state.words.map((words, index) =>
        index === 0 && whatLine !== null ? <MarkedWords key={index} sentence={whatLine} links={{ stripe: () => void openOutside(STRIPE_ID_HELP) }} /> : <Words key={index}>{words}</Words>,
      )}
      {state.button && state.notice && agreeLine === null ? (
        <Card>
          <Heading>{state.notice.title}</Heading>
          <TextLink label={state.notice.open} onPress={() => void openWebsite(state.notice!.href)} />
          <LegalText blocks={state.notice.blocks} />
        </Card>
      ) : null}
      {state.button && state.notice && agreeLine === null && state.own ? <Tick label={state.own} checked={own} onChange={setOwn} /> : null}
      {state.button && state.notice && agreeLine === null ? <Words>{state.notice.agree}</Words> : null}
      {said ? <Notice>{said}</Notice> : null}
      {state.button && state.notice ? <Button label={state.button} busy={starting} onPress={() => void start()} /> : null}
      {state.button && state.notice && agreeLine !== null && state.agreed !== true ? <MarkedWords soft sentence={agreeLine} links={{ notice: () => void openWebsite(state.notice!.href) }} /> : null}
      {state.tries ? <Words soft>{state.tries}</Words> : null}
      {state.passed ? <Button label={goOn} onPress={back} /> : null}
      <Words soft>{state.small}</Words>
    </Page>
  );
}
