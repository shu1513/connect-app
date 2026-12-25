import { useEffect, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from "react";
import { AccessibilityInfo, Alert, BackHandler, findNodeHandle, Keyboard, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { asideOf, kindOf, placeOf, pressCounts, RECENT_MS, widthIn, type AskButton } from "@/lib/ask-box-rules";
import { useDirection, useWords, wordsNow } from "@/lib/language";
import { Button } from "@/ui/pieces";
import { type, useColors } from "@/ui/theme";

/**
 * The little box that asks or tells something, in place of the phone's own alert (plans/172-no-centre-pop-ups.md;
 * the founder, 23 December 2026: "we should have NO intrusive pop up of this center then grey out the rest anywhere
 * in the app"). It stands where she pressed, and nothing behind it is greyed out. It has an X; a press beside it and
 * Android's back button do what the X does.
 *
 * `askAt` takes what the phone's own alert takes. `AskArea` goes once around the whole app, and once around what is
 * inside each box that lies over the screen (a box of the phone's own lies over everything else, so a question
 * asked while it is up must be drawn inside it): the box is drawn by the area that was put up last.
 *
 * A question never goes away unanswered: one that a newer question replaces, or whose area goes, is answered as its
 * X answers it. (Something may be waiting for the answer: the photo screen, the question before notifications.)
 *
 * What the box says by itself is in the language in effect (plans/171, part 4, piece 4a): the one button of a box
 * that only tells something, "OK" (the area "app-pieces"), and the name of its X, "Close" (the area "home-calendar").
 */
type Asked = { id: number; title: string; words: string | null; buttons: AskButton[]; point: { x: number; y: number } | null };
type Area = { show: (asked: Asked) => void; aside: () => boolean };

const areas: Area[] = [];
let pressed: { x: number; y: number; at: number } | null = null;
let count = 0;

export function askAt(title: string, words?: string | null, buttons?: AskButton[]): void {
  const area = areas[areas.length - 1];
  // (No area at all, which no ordinary path reaches: the phone's own alert is better than a question nobody is asked.)
  if (!area) return Alert.alert(title, words ?? undefined, buttons);
  // (The keyboard would lie over the box's buttons; the phone's own alert put it away too.)
  Keyboard.dismiss();
  const point = pressed && Date.now() - pressed.at < RECENT_MS ? { x: pressed.x, y: pressed.y } : null;
  area.show({ id: ++count, title, words: words ?? null, buttons: buttons && buttons.length > 0 ? buttons : [{ text: wordsNow("app-pieces").ok }], point });
}

/**
 * Answers the question that is up as its X does, and says whether there was one. For the "back" of a box of the
 * phone's own (`Modal`): Android hands its back button to that box, not to the question drawn inside it.
 */
export function askAside(): boolean {
  return areas[areas.length - 1]?.aside() ?? false;
}

export function AskArea({ children }: { children: ReactNode }) {
  const [asked, setAsked] = useState<Asked | null>(null);
  const area = useRef<ComponentRef<typeof View>>(null);
  const up = useRef<Asked | null>(null);
  useEffect(() => {
    const put = (next: Asked | null) => {
      const before = up.current;
      up.current = next;
      setAsked(next);
      return before;
    };
    const mine: Area = {
      // (A question still up is answered as its X answers it, after the new one has taken its place.)
      show: (next) => asideOf(put(next)?.buttons ?? [])?.onPress?.(),
      aside: () => {
        const before = put(null);
        if (before) asideOf(before.buttons)?.onPress?.();
        return before !== null;
      },
    };
    areas.push(mine);
    return () => {
      const at = areas.indexOf(mine);
      if (at >= 0) areas.splice(at, 1);
      // The area goes with a question still up (the box around it was closed): answered as its X answers it.
      const before = up.current;
      up.current = null;
      if (before) asideOf(before.buttons)?.onPress?.();
    };
  }, []);
  const done = (id: number) => {
    if (up.current?.id !== id) return false;
    up.current = null;
    setAsked(null);
    return true;
  };
  return (
    <View
      ref={area}
      style={styles.area}
      // Where she last put a finger down: the box stands there.
      onTouchStart={(event) => {
        pressed = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY, at: Date.now() };
      }}
    >
      {/* While the box is up, a screen reader finds only the box. */}
      <View style={styles.area} accessibilityElementsHidden={asked !== null} importantForAccessibility={asked ? "no-hide-descendants" : "auto"}>
        {children}
      </View>
      {asked ? <AskBox key={asked.id} asked={asked} area={area} done={() => done(asked.id)} /> : null}
    </View>
  );
}

function AskBox({ asked, area, done }: { asked: Asked; area: RefObject<ComponentRef<typeof View> | null>; /** Takes the box down; false if it was down already. */ done: () => boolean }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const direction = useDirection();
  const { ok } = useWords("app-pieces");
  const { close } = useWords("home-calendar");
  const [frame, setFrame] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [high, setHigh] = useState<number | null>(null);
  const title = useRef<ComponentRef<typeof Text>>(null);
  /** When the box came into view. A press counts only from a moment after that (the second press of a double press is no answer). */
  const shownAt = useRef(0);
  const answer = (button: AskButton | null) => {
    if (!pressCounts(shownAt.current, pressed?.at ?? null, Date.now())) return;
    if (done()) button?.onPress?.();
  };
  const aside = () => answer(asideOf(asked.buttons));
  // Android's back button and a screen reader's "go back" sign: no finger made them, so they are no second press
  // of a double press, and they always count at once (as the back button does inside a box of the phone's own,
  // `askAside`). What they do is what the X does, which never takes anything away.
  const back = () => {
    if (done()) asideOf(asked.buttons)?.onPress?.();
  };
  const backNow = useRef(back);
  useEffect(() => {
    backNow.current = back;
  });
  useEffect(() => {
    // (Where the area itself lies on the screen: the point pressed is counted from the screen's corner.)
    area.current?.measureInWindow((x, y, width, height) => setFrame({ x, y, width, height }));
    // (Outside a box of the phone's own, Android's back button comes here; inside one it goes to that box, which asks `askAside`.)
    const heard = BackHandler.addEventListener("hardwareBackPress", () => {
      backNow.current();
      return true;
    });
    return () => heard.remove();
  }, [area]);
  const placed = frame !== null && high !== null;
  useEffect(() => {
    if (!placed) return;
    shownAt.current = Date.now();
    const node = findNodeHandle(title.current);
    if (node) AccessibilityInfo.setAccessibilityFocus(node);
  }, [placed]);
  const room = frame ? { width: frame.width, height: frame.height, top: Math.max(0, insets.top - frame.y), bottom: insets.bottom } : null;
  const point = asked.point && frame ? { x: asked.point.x - frame.x, y: asked.point.y - frame.y } : null;
  const place = room && high !== null ? placeOf(point, room, high) : { left: 0, top: 0 };
  return (
    // The box is placed in numbers counted from the screen's left, where the finger was, in every language: its frame
    // is laid out from the left. The box itself is laid out as the language in effect is read (plans/171, part 6).
    <View style={[StyleSheet.absoluteFill, styles.fromLeft]} pointerEvents="box-none">
      {/* A press beside the box does what the X does. (Not offered to a screen reader: the X is.) */}
      <Pressable style={StyleSheet.absoluteFill} onPress={aside} accessible={false} importantForAccessibility="no" />
      {room ? (
        <View
          accessibilityViewIsModal
          onAccessibilityEscape={back}
          onLayout={(event) => setHigh(event.nativeEvent.layout.height)}
          // (Until it is measured it is not in view, and takes no touch.)
          pointerEvents={placed ? "auto" : "none"}
          style={[styles.box, { direction, left: place.left, top: place.top, width: widthIn(room.width), maxHeight: Math.max(120, room.height - room.top - room.bottom - 24), opacity: placed ? 1 : 0, backgroundColor: colors.surface, borderColor: colors.line }]}
        >
          <View style={styles.head}>
            <Text ref={title} accessible accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
              {asked.title}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel={close} onPress={aside} hitSlop={8} style={styles.close}>
              <Text style={[styles.x, { color: colors.text }]}>✕</Text>
            </Pressable>
          </View>
          {asked.words ? (
            <ScrollView style={styles.words}>
              <Text style={[styles.wordsText, { color: colors.text }]}>{asked.words}</Text>
            </ScrollView>
          ) : null}
          <View style={styles.buttons}>
            {asked.buttons.map((button, at) => (
              <View key={at} style={styles.button}>
                <Button label={button.text ?? ok} kind={kindOf(button)} onPress={() => answer(button)} />
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  area: { flex: 1 },
  fromLeft: { direction: "ltr" },
  box: { position: "absolute", borderWidth: 1, borderRadius: 20, padding: 16, gap: 10, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, elevation: 10 },
  head: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  title: { flex: 1, fontSize: type.body, lineHeight: 24, fontWeight: "700" },
  close: { width: 32, height: 32, alignItems: "center", justifyContent: "center", marginTop: -4, marginEnd: -6 },
  x: { fontSize: 16, lineHeight: 20 },
  words: { flexShrink: 1 },
  wordsText: { fontSize: type.small, lineHeight: 21 },
  buttons: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  button: { flexGrow: 1, minWidth: 120 },
});
