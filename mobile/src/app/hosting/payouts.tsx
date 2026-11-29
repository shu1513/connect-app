import { router, useFocusEffect } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useCallback, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import type { AppHostingPayouts, AppHostingPayoutsStart } from "../../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { UNREACHABLE } from "@/lib/api-rules";
import { isPayouts, isStripePayoutPage } from "@/lib/hosting-rules";
import { useOpening } from "@/lib/opening";
import { openOutside } from "@/lib/website";
import { BackLink, Button, Loading, Notice, Page, Problem, Title, Words } from "@/ui/pieces";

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
  const [page, setPage] = useState<AppHostingPayouts | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [pulling, setPulling] = useState(false);
  const newest = useRef(0);
  const here = useRef(false);

  const read = useCallback(async () => {
    const mine = ++newest.current;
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
      here.current = true;
      void read();
      const listener = AppState.addEventListener("change", (now) => {
        if (now !== "active") return;
        // Back in the app: an iPhone's browser sheet is closed if it is still up (Android's closes with its own button).
        if (Platform.OS === "ios") void Promise.resolve(WebBrowser.dismissBrowser()).catch(() => {});
        void read();
      });
      return () => {
        here.current = false;
        listener.remove();
      };
    }, [read]),
  );

  /** Asks the server for Stripe's page, and opens it. Only ever an address of Stripe's own, and only from this screen. */
  async function start() {
    if (starting) return;
    setStarting(true);
    setSaid(null);
    const answer = await ask<AppHostingPayoutsStart>("/api/app/hosting/payouts/start", { body: {} });
    if (answer.ok && isStripePayoutPage(answer.data?.url)) {
      if (here.current && !(await openOutside(answer.data.url))) setSaid("Stripe's page could not be opened on this phone. Please try again.");
    } else setSaid(answer.ok ? UNREACHABLE : answer.message);
    // Whatever happened on Stripe's page (an iPhone's sheet is closed by now), the server says where the account stands.
    await read();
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
      <Title>{page?.title ?? "Getting paid"}</Title>
      {said ? <Notice>{said}</Notice> : null}
      {page ? (
        <>
          {page.lastKnown ? <Notice>{page.lastKnown}</Notice> : null}
          <Words>{page.words}</Words>
          {page.button ? <Button label={page.button} busy={starting} onPress={() => void start()} /> : null}
        </>
      ) : problem ? (
        <Problem words={problem} onRetry={() => void read()} />
      ) : (
        <Loading />
      )}
    </Page>
  );
}
