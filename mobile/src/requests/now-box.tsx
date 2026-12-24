import { usePathname } from "expo-router";
import { useCallback, useEffect, useRef } from "react";
import { AppState, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useNow } from "@/lib/now";
import { NowRequests } from "@/requests/now-requests";
import { askAside, AskArea } from "@/ui/ask-box";
import { Heading, Notice } from "@/ui/pieces";
import { useColors } from "@/ui/theme";

/** The screen that shows "available now". On it, the people asking are on the screen itself and need no box. */
const SCREEN = "/now";

/**
 * The box that comes up when someone asks a host for a call right now, over whatever screen is in front
 * (plans/89-available-now-everywhere.md, decision 15): who is asking, the countdown, and Accept and
 * Decline, without a press on "Show it" first.
 *
 * It follows the list of people asking as the server last gave it, not the moment one arrived: someone she saw on
 * the "Available now" screen and has not answered is in the box when she moves to another screen. The box has no
 * button to put it aside (the founder, 20 December 2026: "no need to even have the 'Later' button"): it goes by
 * itself when the time to answer is over. A touch on the screen beside it and Android's back button still
 * put it aside for the people in it, so that nobody is ever held by it: nothing is answered, their time goes on, and
 * the phone stops ringing for them (who is put aside is kept above all screens, lib/now.tsx: the ring goes by it).
 * A new person asking brings it up again. The way back to someone put aside is the card on the home screen.
 *
 * A decline that went through while its block did not keeps the box up, with what was said and "Try the block
 * again", until she has tried again or put it aside.
 *
 * While an answer of hers is on its way the box cannot be put aside: "Accept" leads to the call when the answer is
 * in. And while the box is up and this phone is not the one keeping her available (a browser tab is), the box asks
 * the server again as often as the "Available now" screen does: a request whose time is up, or that she answered
 * somewhere else, then leaves the box by the server's word. (While this phone keeps her available, each "still
 * here" already brings the list.)
 */
export function NowBox() {
  const colors = useColors();
  const { read, said, blockAgain, working, aside, putAside, look } = useNow();
  const path = usePathname();
  const now = read?.now ?? null;
  const list = now?.requests.list ?? [];
  const asking = list.some((request) => !aside.includes(request.id));
  const blockOwed = blockAgain !== null && !aside.includes(blockAgain);
  const open = now !== null && path !== SCREEN && (asking || blockOwed);
  const later = () => (working ? undefined : putAside([...list.map((request) => request.id), ...(blockAgain ? [blockAgain] : [])]));
  // The box stays for as long as the same person is signed in (the app draws it anew for another): so long,
  // "Accept" leads on to the call.
  const there = useRef(true);
  useEffect(() => {
    there.current = true;
    return () => {
      there.current = false;
    };
  }, []);
  const watch = useCallback(() => () => there.current, []);
  const askEvery = open && now && !now.on?.mine ? now.refreshSeconds : null;
  useEffect(() => {
    if (!askEvery) return;
    const timer = setInterval(() => (AppState.currentState === "active" ? void look() : undefined), askEvery * 1000);
    return () => clearInterval(timer);
  }, [askEvery, look]);

  return (
    <Modal visible={open} transparent animationType="fade" statusBarTranslucent onRequestClose={() => (askAside() ? undefined : later())}>
      {/* (A question asked from inside this box is drawn inside it: the phone lays this box over everything else.) */}
      <SafeAreaProvider>
      <AskArea>
      <SafeAreaView edges={["top", "bottom"]} style={styles.around}>
        {/* The screen beside the box: a touch on it puts the box aside. (Not read out: it is no button to find.) */}
        <Pressable style={StyleSheet.absoluteFill} onPress={later} accessible={false} importantForAccessibility="no" />
        {/* (For someone who has the screen read out, the touch beside the box is not there to find: the screen reader's own "go back" sign puts the box aside, as Android's back button does.) */}
        <View style={[styles.lift, { backgroundColor: colors.page }]}>
        <View accessibilityViewIsModal onAccessibilityEscape={later} style={[styles.box, { backgroundColor: colors.page, borderColor: colors.line }]}>
          {now ? (
            <ScrollView contentContainerStyle={styles.inside}>
              <Heading>{list.length > 0 ? now.requests.heading : now.title}</Heading>
              {said ? <Notice>{said}</Notice> : null}
              {/* Nothing to read above the people asking: she has two minutes (the founder, 19 December 2026). What a call
                  that is paid for afterwards means for her, she is told where she slides "Available now" on (plans/85,
                  decisions 11 and 18). */}
              <NowRequests watch={watch} />
            </ScrollView>
          ) : null}
        </View>
        </View>
      </SafeAreaView>
      </AskArea>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  // It opens by itself, so nothing was pressed: at the top of the screen, with nothing greyed out (plans/172-no-centre-pop-ups.md).
  around: { flex: 1, justifyContent: "flex-start", padding: 12 },
  lift: { flexShrink: 1, borderRadius: 24, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, elevation: 10 },
  box: { flexShrink: 1, borderWidth: 1, borderRadius: 24, overflow: "hidden" },
  inside: { padding: 20, gap: 12 },
});
