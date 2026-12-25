import { router, useFocusEffect } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useCallback, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import type { AppHostingPayouts, AppHostingPayoutsStart } from "../../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { UNREACHABLE } from "@/lib/api-rules";
import { useWatch } from "@/lib/here";
import { isPayouts, isStripePayoutPage } from "@/lib/hosting-rules";
import { useWords } from "@/lib/language";
import { useOpening } from "@/lib/opening";
import { openOutside } from "@/lib/website";
import { BackLink, Button, Card, Loading, Notice, Page, Problem, TextLink, Title, Words } from "@/ui/pieces";

/**
 * A host's payout account at Stripe (plans/45-phone-apps/14b-outside-pages.md, decision 1): where
 * it stands, and the way to Stripe's own page for setting it up, which opens in the phone's
 * browser sheet (or, if that cannot be opened, in the phone's ordinary browser).
 *
 * Nothing that happens on Stripe's page is believed here. Whenever this screen comes to the front
 * (the person came back through Connect's page, closed the sheet by hand, or opened the screen
 * later) it asks the server, which asks Stripe, and shows what that says: ready, not ready yet,
 * or that Stripe could not be asked. Each press asks for a fresh link; a link works once.
 */
export default function HostPayoutsScreen() {
  const { refresh: askOpening } = useOpening();
  // What this screen says by itself, in the reader's language (plans/171, piece 3h): the heading while the server's
  // answer is on its way, which is the Hosting screen's own row, and one sentence. The rest is the server's.
  const heading = useWords("hosting").jump.paid;
  const noPage = useWords("payouts").noPage;
  const [page, setPage] = useState<AppHostingPayouts | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [pulling, setPulling] = useState(false);
  const watch = useWatch();
  const newest = useRef(0);
  const busy = useRef(false);

  /**
   * Asks where the account stands. `afresh` when something may have happened at Stripe meanwhile (the screen came
   * to the front, the person came back to the app): what was shown before is taken down while the answer is on its
   * way, so "not ready yet" does not stand there after a setup that was just finished.
   */
  const read = useCallback(async (afresh = false) => {
    const mine = ++newest.current;
    if (afresh) {
      setPage(null);
      setProblem(null);
    }
    const answer = await ask<AppHostingPayouts>("/api/app/hosting/payouts");
    if (mine !== newest.current) return;
    if (answer.ok && isPayouts(answer.data)) {
      setPage(answer.data);
      setProblem(null);
    } else {
      // What was shown before may no longer be so: it is not left standing as if it were.
      setPage(null);
      setProblem(answer.ok ? UNREACHABLE : answer.message);
      if (!answer.ok && answer.code !== "unreachable") void askOpening();
    }
  }, [askOpening]);

  useFocusEffect(
    useCallback(() => {
      void read(true);
      const listener = AppState.addEventListener("change", (now) => {
        if (now !== "active") return;
        // Back in the app: an iPhone's browser sheet is closed if it is still up (Android's closes with its own button).
        if (Platform.OS === "ios") void Promise.resolve(WebBrowser.dismissBrowser()).catch(() => {});
        void read(true);
      });
      return () => listener.remove();
    }, [read]),
  );

  /** Asks the server for Stripe's page, and opens it. Only ever an address of Stripe's own, and only from this screen. */
  async function start(earlier?: string) {
    if (busy.current) return;
    busy.current = true;
    const still = watch();
    setStarting(true);
    setSaid(null);
    // (`earlier`: the payout account she had before she moved to another country, which stays open.)
    const answer = await ask<AppHostingPayoutsStart>("/api/app/hosting/payouts/start", { body: earlier ? { earlier } : {} });
    if (answer.ok && isStripePayoutPage(answer.data?.url)) {
      // Only on the screen it was asked from: an answer that comes after the person left this screen (and perhaps
      // came back to it) opens nothing. The link is simply not used; the next press asks for a new one.
      if (still() && !(await openOutside(answer.data.url, still))) setSaid(noPage);
    } else if (still()) setSaid(answer.ok ? UNREACHABLE : answer.message);
    // (A refusal that comes after the person left this visit of the screen belongs to that visit: it is not said on a later one.)
    // Whatever happened on Stripe's page (an iPhone's sheet is closed by now), the server says where the account stands.
    await read();
    busy.current = false;
    setStarting(false);
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/hosting"));
  return (
    <Page
      said={said}
      refreshing={pulling}
      onRefresh={() => {
        setPulling(true);
        void read().finally(() => setPulling(false));
      }}
    >
      <BackLink onBack={back} />
      <Title>{page?.title ?? heading}</Title>
      {said ? <Notice>{said}</Notice> : null}
      {page ? (
        <>
          {page.paused ? <Notice>{page.paused}</Notice> : null}
          {page.lastKnown ? <Notice>{page.lastKnown}</Notice> : null}
          <Words>{page.words}</Words>
          {page.button ? <Button label={page.button} busy={starting} onPress={() => void start()} /> : null}
          {(page.earlier ?? []).map((one) => (
            <Card key={one.id}>
              <Words soft>{one.words}</Words>
              <TextLink label={one.button} onPress={() => void start(one.id)} />
            </Card>
          ))}
        </>
      ) : problem ? (
        <Problem words={problem} onRetry={() => void read()} />
      ) : (
        <Loading />
      )}
    </Page>
  );
}
