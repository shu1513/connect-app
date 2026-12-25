import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { AppLatestNote } from "../../../src/lib/app-door/types";
import { noteShown } from "../../../src/lib/home/note-page";
import type { Language } from "../../../src/lib/home/languages";
import { pageSaid } from "../../../src/lib/home/people-words";
import { callDayWords, lastTimeWords, talkedLine, type WeTalkedWords } from "../../../src/lib/home/we-talked";
import { ownTagNow } from "@/lib/date-locale";
import { useDateLocale, useDirection, useLanguage, useWords } from "@/lib/language";
import { foldSign } from "@/lib/turn-rules";
import { Photo } from "@/ui/photo";
import { type, useColors } from "@/ui/theme";

/** How many lines of her latest note stand open beside a call; "Show more" opens the rest. */
const LINES = 4;

/** The screen about one person on her "People I have talked to": by their mark, never an account id. */
export const openPerson = (person: string) => router.push({ pathname: "/contacts", params: { person } });

/**
 * Two photos side by side, the second a little over the first, "as if they took the photo together" (the founder,
 * 22 December 2026; plans/164-we-talked.md, rule 3), as on the website (src/components/we-talked.tsx). Whoever
 * draws them has asked `photosTogether` first, so both are there. The first is the reader's own.
 */
export function TwoPhotos({ ownPhotoId, photoId, name, small = false }: { ownPhotoId: string; photoId: string; name: string; small?: boolean }) {
  const colors = useColors();
  return (
    <View style={styles.two}>
      <View style={[styles.ring, { borderColor: colors.surface }]}>
        <Photo photoId={ownPhotoId} name="" small={small} />
      </View>
      <View style={[styles.ring, styles.over, { borderColor: colors.surface }]}>
        <Photo photoId={photoId} name={name} small={small} />
      </View>
    </View>
  );
}

/**
 * "We talked 7 times · Since March" and, softer, "Last time Dec 2" (rule 2), in the phone's own time zone. `name`:
 * the other person's, where no two photos stand beside the lines ("Sam and I talked 7 times"); null where they do.
 *
 * `said`, `language`: the two lines' sentences (the area "we-talked") as said to the reader, and the reader's
 * language (plans/171, piece 2k). Without them they are the app's own (piece 3t): so on a host's own screens.
 */
export function WeTalkedLines({ talked, name, said: handed, language: asked }: { talked: { times: number; firstAt: string | null; lastAt: string | null }; name: string | null; said?: WeTalkedWords; language?: Language }) {
  const colors = useColors();
  // How the phone writes a date in the app's language: only for lines said in that language.
  const appLanguage = useLanguage();
  const appLocale = useDateLocale();
  const own = useWords("we-talked");
  const said = handed ?? own;
  const language = asked ?? appLanguage;
  if (talked.times <= 0 || !talked.lastAt) return null;
  const now = new Date();
  const reader = { language, locale: language === appLanguage ? appLocale : undefined };
  return (
    <View>
      <Text style={[styles.small, { color: colors.text }]}>{talkedLine(said, talked, name, now, reader)}</Text>
      <Text style={[styles.small, { color: colors.soft }]}>{lastTimeWords(said, new Date(talked.lastAt), now, reader)}</Text>
    </View>
  );
}

/**
 * Her latest note about a customer, beside a coming call (rule 8): the note of their newest call that has one,
 * under that call's day; her lasting note when no call has one. To read only.
 *
 * `open`: where she looks at one call on her own press (the box a touch on her calendar opens, the call's own
 * screen), it stands open, four lines at most, with "Show more". Elsewhere it is folded, one line that opens with a
 * touch: a list is on show for a long time, and a host may be showing her screen to someone (rule 7).
 *
 * In the app's language (plans/171, piece 3t): the call's day and "Show more"; and a date line inside the note is
 * written the reader's way, since the note is only shown here.
 */
export function LatestNote({ title, note, open = false }: { /** "My notes with Sam". */ title: string; note: AppLatestNote; open?: boolean }) {
  const colors = useColors();
  // The sign before a line that folds points the way the reading goes on (lib/turn-rules.ts).
  const direction = useDirection();
  const said = useWords("notes");
  const language = useLanguage();
  const locale = useDateLocale();
  const text = noteShown(note.text, language, ownTagNow());
  const [unfolded, setUnfolded] = useState(false);
  const [all, setAll] = useState(false);
  /** How many lines the whole note takes, counted on a copy of it that is not seen. */
  const [lines, setLines] = useState(0);
  const day = note.callAt ? <Text style={[styles.tiny, { color: colors.soft }]}>{callDayWords(new Date(note.callAt), new Date(), { language, locale })}</Text> : null;
  if (!open) {
    return (
      <View style={[styles.folded, { borderColor: colors.edge }]}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: unfolded }} accessibilityLabel={title} onPress={() => setUnfolded(!unfolded)} style={styles.head}>
          <Text style={[styles.small, styles.bold, { color: colors.text }]}>
            {foldSign(unfolded, direction)} {title}
          </Text>
        </Pressable>
        {unfolded ? (
          <View style={styles.body}>
            {day}
            <Text style={[styles.small, { color: colors.text }]}>{text}</Text>
          </View>
        ) : null}
      </View>
    );
  }
  return (
    <View style={[styles.paper, { backgroundColor: colors.notice }]} accessibilityLabel={title}>
      <Text style={[styles.small, styles.bold, { color: colors.text }]}>{title}</Text>
      {day}
      <View>
        <Text accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" onTextLayout={(event) => setLines(event.nativeEvent.lines.length)} style={[styles.small, styles.measure]}>
          {text}
        </Text>
        <Text style={[styles.small, { color: colors.text }]} numberOfLines={all ? undefined : LINES}>
          {text}
        </Text>
      </View>
      {lines > LINES && !all ? (
        <Pressable accessibilityRole="button" onPress={() => setAll(true)} hitSlop={8}>
          <Text style={[styles.small, { color: colors.text, textDecorationLine: "underline" }]}>{said.showMore}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** "Sam's page": the way to the screen about this customer (rule 19). */
export function PersonLink({ person, name, onPerson = openPerson }: { person: string; name: string; /** Where the link stands in a box that must be put away first. */ onPerson?: (person: string) => void }) {
  const colors = useColors();
  const said = useWords("people");
  const language = useLanguage();
  return (
    <Pressable accessibilityRole="link" onPress={() => onPerson(person)} style={styles.link} hitSlop={4}>
      <Text style={[styles.small, { color: colors.accent, textDecorationLine: "underline" }]}>{pageSaid(said, name, language)}</Text>
    </Pressable>
  );
}

/** Where she has written nothing about them yet: "Add a note…", which leads to the screen about the person (rule 8). */
export function AddNote({ person, onPerson = openPerson }: { person: string; onPerson?: (person: string) => void }) {
  const colors = useColors();
  const said = useWords("notes");
  return (
    <Pressable accessibilityRole="link" onPress={() => onPerson(person)} style={styles.link} hitSlop={4}>
      <Text style={[styles.small, { color: colors.soft, textDecorationLine: "underline" }]}>{said.add}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  two: { flexDirection: "row" },
  ring: { borderWidth: 2, borderRadius: 999 },
  over: { marginStart: -14 },
  small: { fontSize: type.small, lineHeight: 20 },
  tiny: { fontSize: 13, lineHeight: 18 },
  bold: { fontWeight: "700" },
  folded: { borderWidth: 1, borderRadius: 8, marginTop: 6 },
  head: { minHeight: 44, justifyContent: "center", paddingHorizontal: 12 },
  body: { paddingHorizontal: 12, paddingBottom: 12, gap: 4 },
  paper: { borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, marginTop: 6, gap: 4 },
  measure: { position: "absolute", start: 0, end: 0, top: 0, opacity: 0 },
  link: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
});
