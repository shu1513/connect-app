import { useEffect, type ReactNode } from "react";
import { AppState, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useWords } from "@/lib/language";
import { useOpening } from "@/lib/opening";
import { RequestGroup, useRequestList, type RequestList } from "@/requests/list";
import { askAside, AskArea } from "@/ui/ask-box";
import { Button, Heading, Notice, Words } from "@/ui/pieces";
import { useColors } from "@/ui/theme";

/**
 * The box a tapped block of the home screen's calendar opens (plans/93-calendar-pop-up.md): over the screen, at its
 * lower edge, with nothing behind it greyed out (plans/172-no-centre-pop-ups.md), as on a narrow web page. The X, a tap beside the box and Android's back
 * button close it, and she is where she was on the home screen.
 *
 * `foot`: what stays in view under the part that scrolls, for a box that can grow taller than the screen (the
 * "Done" of the box for her hours, hosting/hours-grid.tsx). `close`: what a screen reader says for the X, in the
 * language of the screen that opens the box (plans/171, piece 2d).
 */
export function CalendarBox({ open, title, close, onClose, foot, children }: { open: boolean; title: string; close: string; onClose: () => void; foot?: ReactNode; children: ReactNode }) {
  const colors = useColors();
  return (
    <Modal visible={open} transparent animationType="fade" statusBarTranslucent onRequestClose={() => (askAside() ? undefined : onClose())}>
      {/* A box with a field in it (a new reminder) moves up over an iPhone's keyboard, as the box of "Decline" does. */}
      {/* (A question asked from inside this box is drawn inside it: the phone lays this box over everything else.) */}
      <SafeAreaProvider>
      <AskArea>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      {/* (The room kept clear of the phone's own bars is measured here, inside the box's own window: a screen inside the tabs counts the tab bar too. And it is on a layer of its own: over an iPhone's keyboard the layer above sets its own.) */}
      <SafeAreaView edges={["top", "bottom"]} style={styles.around}>
        {/* A tap beside the box closes it. (Not offered to a screen reader: the X is.) */}
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} importantForAccessibility="no" />
        <View style={[styles.lift, { backgroundColor: colors.page }]}>
        <View accessibilityViewIsModal style={[styles.box, { backgroundColor: colors.page, borderColor: colors.line }]}>
          <ScrollView contentContainerStyle={styles.inside} keyboardShouldPersistTaps="handled">
            <View style={styles.head}>
              <View style={styles.title}>
                <Heading>{title}</Heading>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={close} onPress={onClose} hitSlop={6} style={[styles.close, { borderColor: colors.edge }]}>
                <Text style={[styles.x, { color: colors.text }]}>✕</Text>
              </Pressable>
            </View>
            {children}
          </ScrollView>
          {foot ? <View style={[styles.foot, { borderColor: colors.line }]}>{foot}</View> : null}
        </View>
        </View>
      </SafeAreaView>
      </KeyboardAvoidingView>
      </AskArea>
      </SafeAreaProvider>
    </Modal>
  );
}

/**
 * The people who asked for one time, with Accept, Decline and "Propose another time": what the box of a requested
 * time holds. It is the Requests screen's own list (`requests/list.tsx`), read when the box opens and again as
 * often as that screen reads it, and only that one time of it is drawn.
 *
 * `at`: the time asked for, as the calendar has it. `onLeave`: a press leads to another screen, and the box puts
 * itself away first. `onChanged`: an answer was given, and the home screen reads the server again. `onGone`: nobody
 * is left for that time (she answered the last one, here or somewhere else): the box closes, with what was said
 * about the last answer, if anything. `onBusy`: an answer is on its way, or no longer is: the box stays open until
 * the server has said what happened, or that sentence would be lost with the box.
 *
 * The two things this box says itself while the list is read ("One moment…", "Try again") are the app's own small
 * words, in the language in effect (plans/171, piece 3s: the area "app").
 * The list itself (`RequestGroup`) says the words of "Requests for calls" in the language in effect, and what the
 * server said about an answer comes in the language the app asked for.
 */
export function RequestsAt({ at, onLeave, onChanged, onGone, onBusy }: { at: string; onLeave: () => void; onChanged: () => void; onGone: (said: string | null) => void; onBusy: (busy: boolean) => void }) {
  const { opening, refresh: askOpening } = useOpening();
  const app = useWords("app");
  const availableNowOn = opening.kind === "ready" && opening.start.switches.availableNow;
  const read = useRequestList(askOpening);
  const { list, problem, said, load } = read;
  const busy = read.answering !== null;
  useEffect(() => {
    onBusy(busy);
    return () => onBusy(false);
  }, [busy, onBusy]);
  const refreshSeconds = list?.refreshSeconds ?? null;
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    if (!refreshSeconds) return;
    const timer = setInterval(() => (AppState.currentState === "active" ? void load() : undefined), refreshSeconds * 1000);
    return () => clearInterval(timer);
  }, [load, refreshSeconds]);
  // The two write the same moment the same way; read as moments, they match however it is written.
  const group = list?.groups.find((one) => Date.parse(one.startsAt) === Date.parse(at)) ?? null;
  const gone = list !== null && group === null;
  useEffect(() => {
    if (gone) onGone(said);
  }, [gone, said, onGone]);

  if (!list) {
    return problem ? (
      <>
        <Notice>{problem}</Notice>
        <Button label={app.tryAgain} kind="plain" onPress={() => void load()} />
      </>
    ) : (
      <Words soft>{app.oneMoment}</Words>
    );
  }
  if (!group) return null;
  // After an answer the home screen behind the box reads the server too: its calendar then shows what happened.
  const requests: RequestList = {
    ...read,
    answer: async (...step) => {
      await read.answer(...step);
      onChanged();
    },
  };
  return (
    <>
      {problem ? <Notice>{problem}</Notice> : null}
      {said ? <Notice>{said}</Notice> : null}
      <RequestGroup group={group} requests={requests} availableNowOn={availableNowOn} frame={false} onLeave={onLeave} />
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  around: { flex: 1, justifyContent: "flex-end", padding: 12 },
  // (The shadow is what sets the box off from the screen, now that nothing is greyed out. It has its own layer: a layer that cuts off what sticks out casts none.)
  lift: { flexShrink: 1, borderRadius: 24, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, elevation: 10 },
  box: { flexShrink: 1, borderWidth: 1, borderRadius: 24, overflow: "hidden" },
  inside: { padding: 20, gap: 12 },
  foot: { paddingHorizontal: 20, paddingVertical: 12, gap: 12, borderTopWidth: 1 },
  head: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 },
  title: { flex: 1, paddingTop: 8 },
  close: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  x: { fontSize: 18, lineHeight: 22 },
});
