import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { AppState, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { useWords } from "@/lib/language";
import { useNow } from "@/lib/now";
import { IdNeeded } from "@/requests/id-needed";
import { Button, Card, Notice, TextLink, Title, Words } from "@/ui/pieces";
import { type, useColors } from "@/ui/theme";

/**
 * The top of the home page for a host (plans/88-available-now-on-home.md): her greeting, and beside it the words
 * "Available now", the slide, and a small "i" that unfolds what it is. The website's row, on a phone.
 *
 * The slide is the app's one "available now" (lib/now.tsx), the same that the "Available now" screen shows: whether
 * it is on, the words and the reasons are the server's. Keeping it alive is the app's work, whichever screen is in
 * front, so she need not stay on this page; a request that arrives is said in a box that leads to that screen.
 *
 * What the row says before the server has answered, and the name of its "i", are the app's own words in the
 * reader's language (plans/171, part 3, piece 3q): the slide's name is what a host's card says ("host-card"), the
 * "i" is the area "available-now", "One moment…" and "Try again" are the app's small pieces ("app"), and "Close"
 * stands where it was first written ("home-calendar").
 */
export function GreetingWithNow({ greeting }: { greeting: string }) {
  const colors = useColors();
  const own = useWords("available-now");
  const title = useWords("host-card").availableNow;
  const app = useWords("app");
  const close = useWords("home-calendar").close;
  const { read, problem, lapsed, said, look, set } = useNow();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  // What the server answered to a press of the slide made here. (What was said on another screen is that screen's.)
  const [pressedHere, setPressedHere] = useState(false);
  const now = read?.now ?? null;
  // While this phone keeps its own period alive, each "still here" already brings how things stand. Otherwise home
  // asks when it comes to the front and then as often as the server says, as the "Available now" screen does: it
  // may have been switched on or off somewhere else.
  const refreshSeconds = now && !now.on?.mine ? now.refreshSeconds : null;
  useFocusEffect(
    useCallback(() => {
      void look();
      const timer = refreshSeconds ? setInterval(() => (AppState.currentState === "active" ? void look() : undefined), refreshSeconds * 1000) : null;
      return () => {
        if (timer) clearInterval(timer);
      };
    }, [look, refreshSeconds]),
  );
  // Leaving the screen puts away what was said to a press made here. (Its own effect: the one above also starts
  // anew when the slide changes, and must not take the sentence away with it.)
  useFocusEffect(useCallback(() => () => setPressedHere(false), []));

  const on = now?.on ?? null;
  // (Came with calls now that are paid for afterwards, plans/85: a server from before it sends none.)
  const payAfter = Array.isArray(now?.payAfter) ? now.payAfter.filter((words): words is string => typeof words === "string" && words !== "") : [];
  // Greyed out until the server has said how things stand, and for a host who cannot switch it on yet (her profile,
  // her payout account, the identity check): the reason is behind the "i". Switching off is always allowed.
  const locked = !now || (!on && (now.cannot !== null || now.idNeeded !== null));

  async function turn(to: boolean) {
    setBusy(true);
    setPressedHere(true);
    await set(to);
    setBusy(false);
  }

  return (
    <>
      <View style={styles.row}>
        <Title>{greeting}</Title>
        <View style={styles.slide}>
          <Text maxFontSizeMultiplier={1.5} style={[styles.label, { color: locked ? colors.soft : colors.text }]}>
            {now?.title ?? title}
          </Text>
          <Switch accessibilityLabel={now?.slide ?? title} value={on !== null} disabled={busy || locked} onValueChange={(to) => void turn(to)} trackColor={{ false: colors.edge, true: colors.good }} />
          <Pressable accessibilityRole="button" accessibilityLabel={own.about} accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={styles.about}>
            <View style={[styles.circle, { borderColor: colors.text }]}>
              <Text style={[styles.i, { color: colors.text }]}>i</Text>
            </View>
          </Pressable>
        </View>
      </View>
      {/* Nothing heard from the server (yet): said in the place of the explanation, so the "i" never opens onto nothing. */}
      {open && !now ? (
        <Card tight>
          <Words soft>{problem ?? app.oneMoment}</Words>
          {problem ? <Button label={app.tryAgain} kind="plain" onPress={() => void look()} /> : null}
          <TextLink label={close} onPress={() => setOpen(false)} />
        </Card>
      ) : null}
      {open && now ? (
        <Card tight>
          <Words>{now.intro}</Words>
          {!on && now.cannot ? <Words>{now.cannot}</Words> : null}
          {!on && now.idNeeded ? <IdNeeded needed={now.idNeeded} /> : null}
          {/* Switched on somewhere else: only that place keeps it going. */}
          {on && !on.mine ? <Words>{on.line}</Words> : null}
          {/* How a call now is paid for: here, behind the "i", on or off (plans/153, part 4). */}
          {payAfter.map((words, index) => (
            <Words key={index} soft={index > 0}>
              {words}
            </Words>
          ))}
          {/* An obvious way to close it, as on the website (the founder, 20 December 2026): not only the "i" again. */}
          <TextLink label={close} onPress={() => setOpen(false)} />
        </Card>
      ) : null}
      {pressedHere && said ? <Notice>{said}</Notice> : null}
      {/* This phone's own period has ended without her sliding it off: said, with the slide to switch on again just above. */}
      {now && !on && lapsed ? <Notice>{now.lapsed}</Notice> : null}
      {/* While it is on, nothing stands here: the green slide says it (the founder, 20 December 2026: "it is common sense"; plans/153, part 5). */}
      {/* Someone is asking (she pressed "Later" in the box that said so, or came back to home): the way to the screen where it is answered. */}
      {now && now.requests.list.length > 0 ? (
        <Card tight>
          <Words>{now.arrived.words}</Words>
          <Button label={now.arrived.open} onPress={() => router.push("/now")} />
        </Card>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  // The slide moves under the greeting on a narrow phone, or with large letters.
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 16, rowGap: 4 },
  slide: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 },
  label: { fontSize: type.small, fontWeight: "600" },
  // The size of a finger; the circle inside it is smaller.
  about: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  circle: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  i: { fontSize: 15, lineHeight: 20, fontWeight: "600", fontStyle: "italic", fontFamily: "serif" },
});
