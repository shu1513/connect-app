import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from "react-native";
import type { AppConversationOpened, AppFollowUp, AppHome } from "../../../src/lib/app-door/types";
import { ask, unreachable } from "@/lib/api";
import type { Answer } from "@/lib/api-rules";
import { isConversationOpened } from "@/lib/conversation-rules";
import { useWatch } from "@/lib/here";
import { useWords } from "@/lib/language";
import { boxUnder } from "@/lib/turn-rules";
import { Photo } from "@/ui/photo";
import { Card, Heading, Notice } from "@/ui/pieces";
import { shape, type, useColors } from "@/ui/theme";

/** How many people of one kind the box draws at most, whatever it is sent; and how many stand side by side. */
const SHOWN = 3;

/**
 * "Haven't called lately" (plans/158-check-in.md, part 4): up to three of a host's past customers, side by side.
 * A touch on a person opens her conversation with him, the way "Message" in his box does; the small grey "×" takes
 * him off the row until his next call with her. Who is on the row, their words and their marks are the server's.
 * Nothing else is said: no count, and no reason why these people.
 *
 * The row "Follow up" (plans/168-follow-up.md) is drawn by it too, directly over this one: the same boxes, with
 * its own address for the "×" (`hideStep`).
 *
 * Since 23 December 2026 (the founder) the two are ONE box when the server says so (`one`, the home answer's
 * `followUpRow`): the people of `row`, then the ones of `more`, in lines of three under the server's title, with a
 * small "i" that says who is here. Each person keeps their own line and their own "×". Without `one` (an older
 * server) it draws a single row under that row's own title, as before.
 *
 * A person's box is read out as the one sentence the server sends (`label`, "Message Sam. Last call Nov 2";
 * plans/171, part 3, piece 3r); from a server of before it, as the two it sent, one after the other.
 */
type Person = AppFollowUp & { step: HideStep; button: string | undefined };
type HideStep = "not-lately-hide" | "follow-up-hide";

export function NotLately({ row, hideStep = "not-lately-hide", more, one: merged, onChanged, refused }: { row: AppHome["lately"] | AppHome["followUp"]; hideStep?: HideStep; /** The people of "Haven't seen lately", drawn after the ones of `row` in the same box. */ more?: AppHome["lately"]; /** The one box's title and what its "i" says. */ one?: AppHome["followUpRow"]; onChanged: () => Promise<void>; /** True when the answer says this person may not be here any more: the home screen then takes itself off. */ refused: (answer: Answer<unknown>) => boolean }) {
  const colors = useColors();
  const watch = useWatch();
  // "Close", for the "×" of the little box: the calendar's word, which stands once (the area "home-calendar"; plans/171, part 3, piece 3r).
  const close = useWords("home-calendar").close;
  const working = useRef(false);
  const [busy, setBusy] = useState(false);
  // What the server said about a touch, with the person it was about: it goes when that person leaves the row.
  const [said, setSaid] = useState<{ key: string; words: string } | null>(null);
  // The little box of the "i": open or not, and where the title's row ends inside the card, so it hangs right under it.
  // (`left` on purpose: the phone measures the row from the left edge in every language, and the box is placed from that same edge.)
  const [aboutOpen, setAboutOpen] = useState(false);
  const [under, setUnder] = useState<{ top: number; left: number; width: number } | null>(null);
  // The newest way to read the screen again: by the time an answer is in, the calendar may be on another day.
  const changed = useRef(onChanged);
  useEffect(() => {
    changed.current = onChanged;
  }, [onChanged]);
  // Nobody stands in the box twice: someone of `row` is not drawn again from `more`.
  const first: Person[] = (row?.people ?? []).slice(0, SHOWN).map((person) => ({ ...person, step: hideStep, button: row?.button }));
  const after: Person[] = (more?.people ?? [])
    .filter((person) => !first.some((up) => up.key === person.key))
    .slice(0, SHOWN)
    .map((person) => ({ ...person, step: "not-lately-hide", button: more?.button }));
  const shown: Person[] = [...first, ...after];
  // With nobody left the box goes, and the little box of the "i" with it: it does not open by itself when someone comes back.
  if (shown.length === 0 && aboutOpen) setAboutOpen(false);
  if (shown.length === 0) return null;
  const title = merged?.title ?? row?.title ?? more?.title ?? "";
  const about = merged?.about ?? null;
  // Lines of three, as on the website; the last line keeps its empty places, so a box keeps its width.
  const lines = Array.from({ length: Math.ceil(shown.length / SHOWN) }, (_, at) => shown.slice(at * SHOWN, at * SHOWN + SHOWN));
  const words = said && shown.some((one) => one.key === said.key) ? said.words : null;

  async function open(one: Person) {
    if (working.current) return;
    working.current = true;
    // The conversation is opened only on the screen the person was touched on.
    const still = watch();
    setBusy(true);
    setSaid(null);
    const answer = await ask<AppConversationOpened>("/api/app/conversations", { body: { contact: one.key } });
    // A refusal that says she may not be here counts wherever she is by now; the rest only on this screen.
    const out = refused(answer);
    if (!out && still() && answer.ok && isConversationOpened(answer.data)) {
      router.push({ pathname: "/conversations/[id]", params: { id: answer.data.id } });
    } else if (!out && still()) {
      setSaid({ key: one.key, words: answer.ok ? unreachable() : answer.message });
      // He may not be someone to write to any more: the row is read again, and the buttons wait for it.
      await changed.current();
    }
    working.current = false;
    setBusy(false);
  }

  async function hide(one: Person) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setSaid(null);
    const answer = await ask<unknown>(`/api/app/contacts/${one.key}/${one.step}`, { body: {} });
    // Whatever came of it, the screen is read again: it shows the row there is. The buttons wait for that reading.
    if (!refused(answer)) {
      await changed.current();
      // A step that did not go through says so, over the row, for as long as he is still on it.
      if (!answer.ok) setSaid({ key: one.key, words: answer.message });
    }
    working.current = false;
    setBusy(false);
  }

  return (
    <Card>
      {about ? (
        <View style={styles.top} onLayout={({ nativeEvent: { layout } }) => setUnder(boxUnder(layout, 6))}>
          <Heading>{title}</Heading>
          <Pressable accessibilityRole="button" accessibilityLabel={about.label} accessibilityState={{ expanded: aboutOpen }}
            onPress={() => {
              // Read out at once: on the screen the little box comes after the people in a screen reader's order.
              if (!aboutOpen) AccessibilityInfo.announceForAccessibility(
                  [about.lead, ...about.lines]
                    .filter((line): line is string => Boolean(line))
                    // (A line that ends in no mark of its own gets a full stop, so the lines are not read as one.)
                    .map((line) => (/[.:!?]\u2069?$/.test(line) ? line : `${line}.`))
                    .join(" "),
                );
              setAboutOpen(!aboutOpen);
            }}
            hitSlop={14}
            style={styles.about}
          >
            <View style={[styles.aboutMark, { borderColor: colors.soft }]}>
              <Text allowFontScaling={false} style={[styles.aboutLetter, { color: colors.soft }]}>
                i
              </Text>
            </View>
          </Pressable>
        </View>
      ) : (
        <Heading>{title}</Heading>
      )}
      {words ? <Notice>{words}</Notice> : null}
      {lines.map((line) => (
        <View key={line[0].key} style={styles.people}>
          {line.map((one) => (
            <View key={one.key} style={[styles.person, { borderColor: colors.line }]}>
              <Pressable accessibilityRole="button" accessibilityLabel={one.label ?? `${one.says}. ${one.last}`} accessibilityState={{ disabled: busy }} disabled={busy} onPress={() => void open(one)} style={({ pressed }) => [styles.face, pressed ? styles.pressed : null]}>
                <Photo photoId={one.photoId} name={one.name} />
                <Text style={[styles.name, { color: colors.text }]}>{one.name}</Text>
                <Text style={[styles.last, { color: colors.soft }]}>{one.last}</Text>
                {/* Says what a touch on the box does; the whole box is the button. */}
                {one.button ? (
                  <View style={[styles.button, { borderColor: colors.soft }]}>
                    <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.buttonWords, { color: colors.text }]}>
                      {one.button}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
              {/* Over the photo's row, never on the photo: a finger on the photo cannot press it. */}
              <Pressable accessibilityRole="button" accessibilityLabel={one.hide} accessibilityState={{ disabled: busy }} disabled={busy} onPress={() => void hide(one)} style={styles.hide}>
                <Ionicons name="close" size={18} color={colors.soft} />
              </Pressable>
            </View>
          ))}
          {/* With fewer than three, the other places stay empty, as on the website: a box keeps its width. */}
          {Array.from({ length: SHOWN - line.length }, (_, place) => (
            <View key={place} style={styles.empty} />
          ))}
        </View>
      ))}
      {/* The little box of the "i" (the founder, 23 December 2026): right under the title, over the people, with its own "×". Nothing is greyed out and the rest of the screen stays in use. It is the card's own last child, so it lies on top and its "×" can be pressed. */}
      {about && aboutOpen && under ? (
        <View style={[styles.aboutBox, under, { backgroundColor: colors.surface, borderColor: colors.edge }]}>
          <View style={styles.aboutLines}>
            {/* A line that leads in, then the lines as short points; a server from before it sends plain lines. */}
            {about.lead ? (
              <Text maxFontSizeMultiplier={1.4} style={[styles.aboutLine, styles.aboutLead, { color: colors.text }]}>
                {about.lead}
              </Text>
            ) : null}
            {about.lines.map((line) => (
              <View key={line} style={styles.aboutPoint}>
                {about.lead ? (
                  <Text accessibilityElementsHidden importantForAccessibility="no" maxFontSizeMultiplier={1.4} style={[styles.aboutLine, { color: colors.text }]}>
                    {"\u2022"}
                  </Text>
                ) : null}
                <Text maxFontSizeMultiplier={1.4} style={[styles.aboutLine, styles.aboutWords, { color: colors.text }]}>
                  {line}
                </Text>
              </View>
            ))}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={close} onPress={() => setAboutOpen(false)} style={styles.aboutClose}>
            <Ionicons name="close" size={18} color={colors.soft} />
          </Pressable>
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center" },
  about: { height: 22, justifyContent: "center", marginStart: 10 },
  aboutMark: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  aboutLetter: { fontSize: 12, lineHeight: 14, fontWeight: "700", fontStyle: "italic" },
  aboutBox: { position: "absolute", zIndex: 2, flexDirection: "row", borderWidth: 1, borderRadius: shape.field, elevation: 6, shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
  aboutLines: { flex: 1, minWidth: 0, gap: 8, paddingVertical: 12, paddingStart: 14 },
  aboutLine: { fontSize: type.small, lineHeight: 20 },
  aboutLead: { fontWeight: "600" },
  aboutPoint: { flexDirection: "row", gap: 8 },
  aboutWords: { flex: 1, minWidth: 0 },
  aboutClose: { width: shape.touch, height: shape.touch, alignItems: "center", justifyContent: "center" },
  people: { flexDirection: "row", gap: 8 },
  person: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: shape.field },
  button: { marginTop: 4, maxWidth: "100%", borderWidth: 1, borderRadius: 8, paddingVertical: 6, paddingHorizontal: 10 },
  buttonWords: { fontSize: type.small, lineHeight: 20 },
  empty: { flex: 1 },
  face: { alignItems: "center", gap: 4, paddingTop: shape.touch, paddingBottom: 12, paddingHorizontal: 6 },
  pressed: { opacity: 0.6 },
  name: { fontSize: type.small, lineHeight: 20, fontWeight: "700", textAlign: "center" },
  last: { fontSize: type.small, lineHeight: 20, textAlign: "center" },
  hide: { position: "absolute", top: 0, end: 0, width: shape.touch, height: shape.touch, alignItems: "flex-end", paddingTop: 8, paddingEnd: 8 },
});
