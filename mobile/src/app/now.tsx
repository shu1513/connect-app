import { router, useFocusEffect } from "expo-router";
import { Fragment, useCallback, useState } from "react";
import { AppState, StyleSheet, Switch, View } from "react-native";
import { useWatch } from "@/lib/here";
import { useWords } from "@/lib/language";
import { useSigns } from "@/ui/signs";
import { useNow } from "@/lib/now";
import { IdNeeded } from "@/requests/id-needed";
import { NowRequests } from "@/requests/now-requests";
import { BackLink, Card, Heading, Loading, Notice, Page, Problem, TextLink, Title, Words } from "@/ui/pieces";
import { useColors } from "@/ui/theme";

/**
 * "Available now" for a host (plans/45-phone-apps/11-available-now.md, decisions 1, 3 and 6): the
 * slide (one switch, on or off, with no time to choose: plans/84-available-now-slide.md), the line
 * under it that says what keeps it on, and the people asking for a call right now, each with
 * Accept and Decline (requests/now-requests.tsx: the same piece as in the box that
 * comes up over other screens).
 *
 * Everything on it is the server's: the words, whether it is on, whether this phone started the
 * period that runs, and every clock (counted down from the server's own "now"). Keeping the
 * period alive is not this screen's work but the app's (lib/now.tsx): it goes on while the app is
 * at the front, whichever screen is shown. This screen only asks again while it is in front and
 * the app's own "still here" is not already bringing fresh answers.
 *
 * The one sentence the screen says by itself, the line that unfolds what "Available now" is, is the area
 * "available-now" in the reader's language (plans/171, part 3, piece 3q).
 */
export default function AvailableNowScreen() {
  const colors = useColors();
  const signs = useSigns();
  const watch = useWatch();
  const own = useWords("available-now");
  const { read, problem, lapsed, said, working, look, set } = useNow();
  const [busy, setBusy] = useState<string | null>(null);
  const [pulling, setPulling] = useState(false);
  // What "Available now" is and how a call now is paid for: closed until it is asked for (plans/153, part 4).
  const [aboutOpen, setAboutOpen] = useState(false);

  const now = read?.now ?? null;
  // (Came with calls now that are paid for afterwards, plans/85: a server from before it sends none.)
  const payAfter = Array.isArray(now?.payAfter) ? now.payAfter.filter((words): words is string => typeof words === "string" && words !== "") : [];
  // While this phone keeps its own period alive, each "still here" already brings the screen as it stands.
  const keeping = Boolean(now?.on?.mine);
  const refreshSeconds = now && !keeping ? now.refreshSeconds : null;
  useFocusEffect(
    useCallback(() => {
      void look();
      const timer = refreshSeconds ? setInterval(() => (AppState.currentState === "active" ? void look() : undefined), refreshSeconds * 1000) : null;
      return () => {
        if (timer) clearInterval(timer);
      };
    }, [look, refreshSeconds]),
  );

  async function pull() {
    setPulling(true);
    await look();
    setPulling(false);
  }

  async function turn(on: boolean) {
    setBusy("switch");
    await set(on);
    setBusy(null);
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));
  if (!read || !now) return problem ? <Problem words={problem} onRetry={() => void look()} onBack={back} /> : <Loading />;
  // Someone is asking: they come first, and nothing stands above them to read. She has two minutes (the founder,
  // 19 December 2026). The two parts keep their names, so that changing places does not start either of them anew.
  const asking = now.requests.list.length > 0;
  const askers = (
    <Fragment key="askers">
      {/* While she is off and nobody asks, nothing stands here (the founder, 21 December 2026: less to read); the server's words for it are not drawn. */}
      {asking || now.on ? <Heading>{now.requests.heading}</Heading> : null}
      {asking || !now.on ? null : <Words soft>{now.requests.empty}</Words>}
      {/* Accepting leads to the call's page, if this screen is still the one in front. */}
      <NowRequests watch={watch} />
    </Fragment>
  );
  const slide = (
    <Fragment key="slide">
      {now.cannot ? (
        <Card>
          <Words>{now.cannot}</Words>
        </Card>
      ) : (
        <View style={[styles.on, now.on ? { backgroundColor: colors.notice, borderColor: colors.noticeLine } : { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <View style={styles.onHead}>
            <View style={styles.onWords}>
              {now.on ? <View style={styles.dot} /> : null}
              <View style={styles.heading}>
                <Heading>{now.on ? now.on.heading : now.off.heading}</Heading>
              </View>
            </View>
            {/* The slide. Greyed out for a host who has not passed the identity check, with the way to it below (plans/82, part 2). */}
            <Switch accessibilityLabel={now.slide} value={now.on !== null} disabled={busy !== null || working || (now.on === null && now.idNeeded !== null)} onValueChange={(on) => void turn(on)} trackColor={{ false: colors.edge, true: colors.good }} />
          </View>
          {/* This phone's own period has ended without her sliding it off here: said, with the slide to switch on again just above. */}
          {!now.on && lapsed ? <Notice>{now.lapsed}</Notice> : null}
          {/* While this phone keeps it on, the heading and the slide say it all (plans/153, part 5). Switched on somewhere else: only that place keeps it going. */}
          {/* Off: the heading and the slide say it, with no line under them (the founder, 21 December 2026). */}
          {now.on && !now.on.mine ? <Words>{now.on.line}</Words> : null}
          {!now.on && now.idNeeded ? <IdNeeded needed={now.idNeeded} /> : null}
        </View>
      )}

      {/* What it is, and how a call now is paid for after the call (plans/85-call-now-pay-after.md, decisions 11 and 18: she
          carries the loss, and the card fee comes out of her share on every payment): on this screen, one press away. */}
      <TextLink label={`${signs.fold(aboutOpen)} ${own.about}`} onPress={() => setAboutOpen(!aboutOpen)} />
      {aboutOpen ? (
        <Card>
          <Words>{now.intro}</Words>
          {payAfter.map((words, index) => (
            <Words key={index} soft>
              {words}
            </Words>
          ))}
        </Card>
      ) : null}
    </Fragment>
  );
  return (
    <Page refreshing={pulling} onRefresh={() => void pull()}>
      <BackLink onBack={back} />
      <Title>{now.title}</Title>
      {problem ? <Notice>{problem}</Notice> : null}
      {said ? <Notice>{said}</Notice> : null}
      {asking ? [askers, slide] : [slide, askers]}
    </Page>
  );
}

const styles = StyleSheet.create({
  on: { borderWidth: 1, borderRadius: 24, padding: 20, gap: 8 },
  onHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 44 },
  onWords: { flexDirection: "row", alignItems: "center", gap: 8, flex: 1 },
  heading: { flex: 1 },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: "#16a34a" },
});
