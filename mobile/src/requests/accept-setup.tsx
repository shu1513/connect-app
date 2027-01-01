import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useRef, useState } from "react";
import { AppState, Linking, Platform } from "react-native";
import type { AppAcceptSetup, AppHostingPayoutsStart, AppIdentityStart } from "../../../src/lib/app-door/types";
import { ask, unreachable } from "@/lib/api";
import { isStripeCheckPage } from "@/lib/book-rules";
import { useWatch } from "@/lib/here";
import { isStripePayoutPage } from "@/lib/hosting-rules";
import { useWords } from "@/lib/language";
import { useOpening } from "@/lib/opening";
import { backInApp, openOutside, openWebsite } from "@/lib/website";
import { Button, MarkedWords, Notice } from "@/ui/pieces";

/** How long an iPhone's browser sheet takes to slide away, with room to spare: a second sheet opened sooner is refused. */
const SHEET_GONE_MS = 700;

/**
 * The one button for what a host still needs before she can accept a call (plans/176-two-steps-to-start.md,
 * part 3): under step 2 of "Getting started", and in the place of Accept on a request she cannot accept yet.
 *
 * "both": Stripe's ID check opens in the phone's browser sheet; when she is back in the app, the server is asked
 * for Stripe's payout form with the number of that one check, and the form opens in the sheet after it. The server
 * decides whether the check leads on (it asks Stripe how the check stands). When it does not, the app opens its own
 * "Verify who I am" screen, which says where the check stands. "identity" and "payouts" do the one that is left.
 *
 * Pressing a button that starts an ID check is her agreement to the Identity Check Notice, which the small line
 * under the button links to: the app says which version it was sent, and the server writes that down before Stripe
 * is asked for anything. Only ever Stripe's own pages are opened, whatever an answer says, and nothing the sheet
 * shows is believed: `onDone` reads the screen again from the server.
 */
// Back in the app while a sheet of a button is up (the link on Connect's page was pressed, which opens no
// screen: `isStayReturn`): an iPhone's sheet is closed, which lets the step go on (Android's closes with its own
// button). An iPhone hands the link over without leaving the app, so the link itself is listened for as well.
// Also for the box where a customer confirms their ID (`ConfirmIdBox`).
export function useClosesSheet(busy: boolean) {
  useEffect(() => {
    if (!busy || Platform.OS !== "ios") return;
    const close = () => void Promise.resolve(WebBrowser.dismissBrowser()).catch(() => {});
    const state = AppState.addEventListener("change", (now) => {
      if (now === "active") close();
    });
    const link = Linking.addEventListener("url", close);
    return () => {
      state.remove();
      link.remove();
    };
  }, [busy]);
}

export function AcceptSetup({ setup, main = true, good = false, disabled = false, onStart, onDone, label }: { /** Told as a press begins, before anything is asked: for a place that must keep the button while the sheets are up (Home). */ onStart?: () => void; /** The button's words where it stands alone and carries its step's name (the Hosting screen, plans/183). */ label?: string; setup: AppAcceptSetup; main?: boolean; /** Green, as in "Getting started" on the Hosting screen (the founder, 25 December 2026). */ good?: boolean; disabled?: boolean; /** The screen reads again: how things stand may have changed at Stripe. Told what the press said, if anything (a refusal, "not reached"). */ onDone: (said: string | null) => unknown }) {
  const { refresh: askOpening } = useOpening();
  const watch = useWatch();
  const notOpened = useWords("id-check").app.notOpened;
  const noPage = useWords("payouts").noPage;
  const [busy, setBusy] = useState(false);
  const [said, showSaid] = useState<string | null>(null);
  /** What this press has said so far, for whoever is told that it is done: the button may be gone by then, and its sentence with it. */
  const saidNow = useRef<string | null>(null);
  const setSaid = (words: string | null) => {
    saidNow.current = words;
    showSaid(words);
  };
  const acting = useRef(false);
  useClosesSheet(busy);

  /** A refusal's sentence; and for one that says this is not for this person as things stand, the opening question is asked again. */
  function refused(answer: { ok: false; code: string; message: string }) {
    setSaid(answer.message);
    if (answer.code !== "not_valid" && answer.code !== "paused" && answer.code !== "unreachable") void askOpening();
  }

  async function run(still: () => boolean): Promise<void> {
    let check: string | null = null;
    if (setup.does !== "payouts") {
      // Without the notice there is nothing to agree to, and nothing is started.
      if (!setup.agree) return;
      // `stay`: the page Stripe returns to leads back into the app without opening a screen, so this one stays in front.
      // The press names the notice only if its line was drawn here. For a host who had agreed already nothing is
      // named: if that is no longer so (the notice changed), the server starts nothing and the screen is read again.
      const agreements = setup.agreed === true ? [] : [{ name: setup.agree.name, version: setup.agree.version }];
      const started = await ask<AppIdentityStart>("/api/app/identity/start", { body: { agreements, stay: true } });
      if (!still()) return;
      if (!started.ok) return refused(started);
      if (!isStripeCheckPage(started.data?.url)) return setSaid(unreachable());
      if (!(await openOutside(started.data.url, still))) return setSaid(notOpened);
      await backInApp();
      if (!still()) return;
      // How the check stands is asked of Stripe now, so the screen that is read again next shows it (Astra, point 3).
      await ask("/api/app/identity");
      if (setup.does === "identity" || typeof started.data.check !== "string" || !still()) return;
      check = started.data.check;
      // An iPhone's first sheet is still sliding away: the next one is opened once it is gone.
      if (Platform.OS === "ios") await new Promise((resolve) => setTimeout(resolve, SHEET_GONE_MS));
    }
    const form = await ask<AppHostingPayoutsStart>("/api/app/hosting/payouts/start", { body: check ? { check } : {} });
    if (!still()) return;
    if (!form.ok) return refused(form);
    // The check does not lead on (it was not sent in, or Stripe refused it): its own screen says where it stands.
    if (check && form.data?.url === null) return router.push("/identity");
    if (!isStripePayoutPage(form.data?.url)) return setSaid(unreachable());
    if (!(await openOutside(form.data.url, still))) return setSaid(noPage);
    await backInApp();
    // Stripe is asked how the account stands, so the screen that is read again next shows it.
    if (still()) await ask("/api/app/hosting/payouts");
  }

  async function press() {
    if (acting.current) return;
    acting.current = true;
    onStart?.();
    setBusy(true);
    setSaid(null);
    await run(watch()).catch(() => setSaid(unreachable()));
    acting.current = false;
    setBusy(false);
    await onDone(saidNow.current);
  }

  const agree = setup.agree;
  return (
    <>
      {said ? <Notice>{said}</Notice> : null}
      <Button label={label ?? setup.button} kind={good ? "good" : main ? "main" : "plain"} busy={busy} disabled={disabled} onPress={() => void press()} />
      {/* A host agreed to the notice with the Host Agreement: then the button stands alone (`agreed`). */}
      {agree && setup.agreed !== true ? <MarkedWords soft sentence={agree.line} links={{ notice: () => void openWebsite(agree.href) }} /> : null}
    </>
  );
}
