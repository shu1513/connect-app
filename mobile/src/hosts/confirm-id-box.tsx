import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, ActivityIndicator, AppState, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import type { AppIdBox, AppIdentityStart } from "../../../src/lib/app-door/types";
import { STRIPE_ID_HELP } from "../../../src/lib/home/id-check-words";
import { ask, unreachable } from "@/lib/api";
import { isStripeCheckPage } from "@/lib/book-rules";
import { useWatch } from "@/lib/here";
import { useWords } from "@/lib/language";
import { useOpening } from "@/lib/opening";
import { backInApp, openOutside, openWebsite } from "@/lib/website";
import { useClosesSheet } from "@/requests/accept-setup";
import { Button, LinkedWords, linkedParts, MarkedWords, Notice } from "@/ui/pieces";
import { type, useColors } from "@/ui/theme";

/** While Stripe is looking at a check, the box is read again this often, for this long (as the website's waiting screen). */
const ASK_EVERY_MS = 5_000;
const ASK_FOR_MS = 3 * 60_000;

/**
 * What stands in the place of the form for a request while the person must confirm their ID first
 * (plans/200-confirm-id-where-you-book.md, rules 5 and 9), as the website's box: no title, every sentence the
 * server's (`AppIdBox` says what each stand shows).
 *
 * The button starts a check and opens Stripe's own page in the phone's browser sheet, as the host's one button
 * does (`AcceptSetup`): pressing it is the agreement to the Identity Check Notice, whose version goes with the
 * press. Nothing the sheet shows is believed. Back in the app, `onRead` reads the summary again, and the server
 * asks Stripe how the check stands: the form for the request then stands here, or the two waiting lines, or this
 * box as it was (a check that was not sent in is said nowhere).
 */
export function ConfirmIdBox({ box, onRead, whole = false }: { box: AppIdBox; /** Reads the screen's summary again. */ onRead: () => unknown; /** On a screen that holds nothing else: the waiting lines stand in the middle of it. */ whole?: boolean }) {
  const { refresh: askOpening } = useOpening();
  const watch = useWatch();
  const notOpened = useWords("id-check").app.notOpened;
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const acting = useRef(false);
  useClosesSheet(busy);

  async function start(still: () => boolean): Promise<void> {
    // The press names the notice only if its line was drawn here.
    const agreements = box.agreed === true || !box.agree ? [] : [{ name: box.agree.name, version: box.agree.version }];
    // `stay`: the page Stripe returns to leads back into the app without opening a screen, so this one stays in front.
    const started = await ask<AppIdentityStart>("/api/app/identity/start", { body: { agreements, stay: true } });
    if (!still()) return;
    if (!started.ok) {
      setSaid(started.message);
      if (started.code !== "not_valid" && started.code !== "paused" && started.code !== "unreachable") void askOpening();
      return;
    }
    // Only Stripe's own page is ever opened, whatever the answer says.
    if (!isStripeCheckPage(started.data?.url)) return setSaid(unreachable());
    if (!(await openOutside(started.data.url, still))) return setSaid(notOpened);
    await backInApp();
  }

  async function press() {
    if (acting.current) return;
    acting.current = true;
    setBusy(true);
    setSaid(null);
    // The same watch through the whole press: someone who has left this screen, or signed out, is asked nothing more.
    const still = watch();
    try {
      await start(still).catch(() => setSaid(unreachable()));
      // The button stays busy until the screen has been read again: until then it still shows what was true before.
      if (still()) await Promise.resolve(onRead()).catch(() => {});
    } finally {
      acting.current = false;
      setBusy(false);
    }
  }

  if (box.stand === "checking") return <IdWaiting box={box} onRead={onRead} whole={whole} />;
  const stripe = { stripe: () => void openOutside(STRIPE_ID_HELP) };
  if (box.stand === "see") {
    return (
      <View style={styles.all}>
        {box.rule ? <LinkedWords parts={[box.rule]} /> : <MarkedWords sentence={box.what} links={stripe} />}
        <Button label={box.button} onPress={() => router.push("/identity")} />
      </View>
    );
  }
  const agree = box.agree;
  return (
    <View style={styles.all}>
      {/* One paragraph, as on the website: her rule, then what to do. */}
      <LinkedWords parts={[...(box.rule ? [`${box.rule} `] : []), ...linkedParts(box.what, stripe)]} />
      {said ? <Notice>{said}</Notice> : null}
      <Button label={box.button} busy={busy} onPress={() => void press()} />
      {agree && box.agreed !== true ? <MarkedWords soft sentence={agree.line} links={{ notice: () => void openWebsite(agree.href) }} /> : null}
    </View>
  );
}

/**
 * Stripe is looking at a check: two lines and nothing to press. The summary is read again every few seconds while
 * the screen is in front and the app is open, and once more whenever the person comes back to the app. After three
 * minutes the one line that says it is taking longer stands there, and only coming back asks again.
 *
 * The look, as on the website (the founder, 31 December 2026: "bigger", "more centered", "more eye-pleasing"): the
 * lines stand in the middle, the first one large, under a small turning circle, which is left out for someone who
 * asked their phone for less movement. `whole`: on a screen that holds nothing else ("Verify who I am") they stand
 * in the middle of the screen's height too; in the place of a form they have room above and below.
 */
export function IdWaiting({ box, onRead, whole = false }: { box: Pick<AppIdBox, "verifying" | "how" | "long">; onRead: () => unknown; whole?: boolean }) {
  const colors = useColors();
  const { height } = useWindowDimensions();
  const [long, setLong] = useState(false);
  const [calm, setCalm] = useState(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => {
        if (live) setCalm(on);
      })
      .catch(() => {});
    const listener = AccessibilityInfo.addEventListener("reduceMotionChanged", setCalm);
    return () => {
      live = false;
      listener.remove();
    };
  }, []);
  const began = useRef<number | null>(null);
  useFocusEffect(
    useCallback(() => {
      began.current ??= Date.now();
      let over = false;
      let timer: ReturnType<typeof setTimeout> | null = null;
      // One question after the other: the next is asked only once the one before has been answered.
      const again = () => {
        timer = setTimeout(async () => {
          if (over) return;
          if (Date.now() - began.current! >= ASK_FOR_MS) return setLong(true);
          if (AppState.currentState === "active") await Promise.resolve(onRead()).catch(() => {});
          if (!over) again();
        }, ASK_EVERY_MS);
      };
      again();
      const listener = AppState.addEventListener("change", (now) => {
        if (now === "active") void Promise.resolve(onRead()).catch(() => {});
      });
      return () => {
        over = true;
        listener.remove();
        if (timer) clearTimeout(timer);
      };
    }, [onRead]),
  );
  const frame = [styles.waiting, whole ? { minHeight: Math.round(height * 0.55) } : styles.inBox];
  if (long) {
    return (
      <View style={frame}>
        <Text style={[styles.long, { color: colors.text }]}>{box.long}</Text>
      </View>
    );
  }
  return (
    <View accessibilityRole="alert" style={frame}>
      {calm ? null : <ActivityIndicator size="large" color={colors.accent} style={styles.circle} />}
      <Text maxFontSizeMultiplier={1.5} style={[whole ? styles.strongWhole : styles.strong, { color: colors.text }]}>
        {box.verifying}
      </Text>
      <Text style={[whole ? styles.howWhole : styles.how, { color: colors.soft }]}>{box.how}</Text>
    </View>
  );
}

/** The line that says the ID is confirmed (the server's words, `confirmed`), in green above the form, for someone who has just come back from the check (rule 6). */
export function IdConfirmedLine({ words }: { words: string }) {
  const colors = useColors();
  return (
    <Text accessibilityRole="alert" style={[styles.confirmed, { color: colors.good }]}>
      {words}
    </Text>
  );
}

const styles = StyleSheet.create({
  all: { gap: 12 },
  waiting: { alignItems: "center", justifyContent: "center", gap: 6 },
  inBox: { paddingVertical: 28 },
  circle: { marginBottom: 12 },
  strong: { fontSize: type.heading, lineHeight: 28, fontWeight: "600", textAlign: "center" },
  strongWhole: { fontSize: 24, lineHeight: 32, fontWeight: "600", textAlign: "center" },
  how: { fontSize: 15, lineHeight: 22, textAlign: "center" },
  howWhole: { fontSize: type.body, lineHeight: 24, textAlign: "center" },
  long: { fontSize: 17, lineHeight: 26, textAlign: "center" },
  confirmed: { fontSize: type.small, lineHeight: 20 },
});
