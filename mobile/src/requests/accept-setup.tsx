import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import type { AppAcceptSetup, AppHostingPayoutsStart, AppIdentityStart } from "../../../src/lib/app-door/types";
import { ask, unreachable } from "@/lib/api";
import { isStripeCheckPage } from "@/lib/book-rules";
import { useWatch } from "@/lib/here";
import { isStripePayoutPage } from "@/lib/hosting-rules";
import { useWords } from "@/lib/language";
import { useOpening } from "@/lib/opening";
import { backInApp, openOutside, openWebsite } from "@/lib/website";
import { Button, MarkedWords, Notice } from "@/ui/pieces";

/**
 * The one button for what a host still needs before she can accept a call (plans/176-two-steps-to-start.md,
 * part 3): under step 2 of "Getting started", and in the place of Accept on a request she cannot accept yet.
 *
 * "both": Stripe's ID check opens in the phone's browser sheet; when she is back in the app, the server is asked
 * for Stripe's payout form with the number of that one check, and the form opens in the sheet after it. The server
 * decides whether the check leads on (it asks Stripe how the check stands). When it does not, the app opens its own
 * "Confirm who I am" screen, which says where the check stands. "identity" and "payouts" do the one that is left.
 *
 * Pressing a button that starts an ID check is her agreement to the Identity Check Notice, which the small line
 * under the button links to: the app says which version it was sent, and the server writes that down before Stripe
 * is asked for anything. Only ever Stripe's own pages are opened, whatever an answer says, and nothing the sheet
 * shows is believed: `onDone` reads the screen again from the server.
 */
export function AcceptSetup({ setup, main = true, disabled = false, onDone }: { setup: AppAcceptSetup; main?: boolean; disabled?: boolean; /** The screen reads again: how things stand may have changed at Stripe. */ onDone: () => unknown }) {
  const { refresh: askOpening } = useOpening();
  const watch = useWatch();
  const notOpened = useWords("id-check").app.notOpened;
  const noPage = useWords("payouts").noPage;
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const acting = useRef(false);

  // Back in the app while a sheet of this button is up (the link on Connect's page was pressed): an iPhone's sheet
  // is closed, which lets the step go on (Android's closes with its own button).
  useEffect(() => {
    if (!busy || Platform.OS !== "ios") return;
    const listener = AppState.addEventListener("change", (now) => {
      if (now === "active") void Promise.resolve(WebBrowser.dismissBrowser()).catch(() => {});
    });
    return () => listener.remove();
  }, [busy]);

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
      const started = await ask<AppIdentityStart>("/api/app/identity/start", { body: { agreements: [{ name: setup.agree.name, version: setup.agree.version }] } });
      if (!still()) return;
      if (!started.ok) return refused(started);
      if (!isStripeCheckPage(started.data?.url)) return setSaid(unreachable());
      if (!(await openOutside(started.data.url, still))) return setSaid(notOpened);
      await backInApp();
      if (setup.does === "identity" || typeof started.data.check !== "string" || !still()) return;
      check = started.data.check;
    }
    const form = await ask<AppHostingPayoutsStart>("/api/app/hosting/payouts/start", { body: check ? { check } : {} });
    if (!still()) return;
    if (!form.ok) return refused(form);
    // The check does not lead on (it was not sent in, or Stripe refused it): its own screen says where it stands.
    if (check && form.data?.url === null) return router.push("/identity");
    if (!isStripePayoutPage(form.data?.url)) return setSaid(unreachable());
    if (!(await openOutside(form.data.url, still))) return setSaid(noPage);
    await backInApp();
  }

  async function press() {
    if (acting.current) return;
    acting.current = true;
    setBusy(true);
    setSaid(null);
    await run(watch()).catch(() => setSaid(unreachable()));
    acting.current = false;
    setBusy(false);
    await onDone();
  }

  const agree = setup.agree;
  return (
    <>
      {said ? <Notice>{said}</Notice> : null}
      <Button label={setup.button} kind={main ? "main" : "plain"} busy={busy} disabled={disabled} onPress={() => void press()} />
      {agree ? <MarkedWords soft sentence={agree.line} links={{ notice: () => void openWebsite(agree.href) }} /> : null}
    </>
  );
}
