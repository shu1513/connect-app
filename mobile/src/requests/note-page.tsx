import Ionicons from "@expo/vector-icons/Ionicons";
import { useCallback, useEffect, useRef, useState, type ElementRef } from "react";
import { AppState, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { AppNoteSaved } from "../../../src/lib/app-door/types";
import { NOTE_PAGE_WORDS, noteDayLine, noteToSave, tidyNote, withDayLine } from "../../../src/lib/home/note-page";
import { ask } from "@/lib/api";
import { UNREACHABLE, type Answer } from "@/lib/api-rules";
import { isNoteSaved } from "@/lib/book-rules";
import { Button, Notice } from "@/ui/pieces";
import { type, useColors } from "@/ui/theme";

/** How long after the last key a change is saved. */
const WAIT_MS = 800;
/** From this many characters before the limit, the page says how much room is left. */
const SAY_ROOM_LEFT_FROM = 500;

/** What the page needs of the note the server sends: the stored text, its limit, and the heading a screen reader hears ("My notes with Sam"). */
type Note = { title: string; text: string | null; max: number };

/**
 * A host's private notes about one customer, as one page (plans/139-a-persons-box-and-notes.md, part 3): no boxes
 * and no "Save", as on the website (src/components/note-page.tsx). A change is saved a moment after she stops
 * typing, when she leaves the field, when the page is shut or taken off the screen, and when the app goes to the
 * back. Only the host ever sees it; whether she may keep it is decided on the server.
 *
 * One save at a time; a change made while one is under way is saved after it. A save goes through only if the
 * stored note is still the one this page last showed or saved, so the same note open in two places is never
 * overwritten silently. A refusal is said in the page in the server's sentence, what she typed stays, and nothing
 * more is sent until she takes the stored note in ("Show the note as it is stored now"). When Connect could not be
 * reached, the page says so and tries again with the next change.
 *
 * `note.text` is read when the page is first drawn. A later reading of the screen around it is not taken in by
 * itself (it may be older than a save that crossed it); it is what "Show the note as it is stored now" shows.
 * `callAt`: on the screen after a call, that call's start. A touch on the notes then writes the call's day on a new
 * line at the end, for her to type under; that line is never saved bare (rule 7).
 */
export function NotePage({
  path,
  note,
  callAt,
  shut = false,
  onRefused,
  onUnsent,
  onStored,
}: {
  path: string;
  note: Note;
  callAt?: string;
  /** Folded shut by the screen around it: what waits is sent. */ shut?: boolean;
  /** A save was refused by the server: the screen can tell "this person may not be here" from a refusal about the note, and read itself again. */ onRefused?: (answer: Answer<unknown>) => void;
  /** Connect could not be reached, so a change is still only on this phone: a screen that folds the notes shut opens them, for the notice to be seen. */ onUnsent?: () => void;
  onStored?: (hasNote: boolean) => void;
}) {
  const colors = useColors();
  const [value, setValue] = useState(note.text ?? "");
  const [status, setStatus] = useState<"" | "saving" | "saved">(note.text ? "saved" : "");
  const [problem, setProblem] = useState<string | null>(null);
  /** A refusal about the note: nothing more is sent until she takes the stored note in. */
  const [refused, setRefused] = useState(false);
  const [focused, setFocused] = useState(false);
  const field = useRef<ElementRef<typeof TextInput>>(null);
  const latest = useRef(value);
  /** The note as the server last said it is stored ("": none). */
  const stored = useRef(tidyNote(note.text ?? ""));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saving = useRef(false);
  const stopped = useRef(false);
  /** The date line this page wrote in, while it stands in the note. */
  const dayLine = useRef<string | null>(null);
  /** She took the date line out herself: the page writes no other. */
  const noDayLine = useRef(false);
  /** "Add a note…" was pressed: the focus that follows puts the cursor at the end. */
  const toEnd = useRef(false);
  /** How tall the text is, measured on a copy of it that is not seen (see the copy below). */
  const [tall, setTall] = useState(0);
  const told = useRef({ onRefused, onUnsent, onStored });
  useEffect(() => {
    told.current = { onRefused, onUnsent, onStored };
  });

  const show = (next: string) => {
    latest.current = next;
    setValue(next);
  };

  const save = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (saving.current || stopped.current) return;
    saving.current = true;
    for (;;) {
      const next = noteToSave(latest.current, dayLine.current);
      if (next === stored.current) {
        setStatus(next === "" ? "" : "saved");
        break;
      }
      setStatus("saving");
      const answer = await ask<AppNoteSaved>(`${path}/note`, {
        body: {
          text: next,
          shown: stored.current === "" ? null : stored.current,
        },
      });
      if (answer.ok && isNoteSaved(answer.data)) {
        stored.current = tidyNote(answer.data.text ?? "");
        setProblem(null);
        told.current.onStored?.(stored.current !== "");
        continue;
      }
      setStatus("");
      if (answer.ok || answer.code === "unreachable") {
        // No answer that can be read: what she typed stays, and the next change tries again.
        setProblem(`${UNREACHABLE} ${NOTE_PAGE_WORDS.kept}`);
        told.current.onUnsent?.();
        break;
      }
      // The server's own sentence (it ends by saying that nothing was saved and what she typed is still there).
      stopped.current = true;
      setRefused(true);
      setProblem(answer.message);
      told.current.onRefused?.(answer);
      break;
    }
    saving.current = false;
  }, [path]);

  function typed(next: string) {
    // The date line is the page's own only while it stands there as written (see the website's page).
    if (dayLine.current !== null && !next.split("\n").some((line) => line.trim() === dayLine.current)) {
      dayLine.current = null;
      noDayLine.current = true;
    }
    show(next);
    if (stopped.current) return;
    if (timer.current) clearTimeout(timer.current);
    if (noteToSave(next, dayLine.current) === stored.current) {
      timer.current = null;
      if (!saving.current) setStatus(stored.current === "" ? "" : "saved");
      return;
    }
    setStatus("saving");
    timer.current = setTimeout(() => void save(), WAIT_MS);
  }

  function entered() {
    setFocused(true);
    const pressedAdd = toEnd.current;
    toEnd.current = false;
    let next: string | null = null;
    if (callAt && dayLine.current === null && !noDayLine.current && !stopped.current) {
      const line = noteDayLine(new Date(callAt));
      next = withDayLine(latest.current, line, note.max);
      if (next !== null) dayLine.current = line;
    }
    if (next === null && pressedAdd && latest.current.trim() !== "") {
      const spaced = `${latest.current.trimEnd()}\n\n`;
      if (spaced.length < note.max) next = spaced;
    }
    if (next !== null) show(next);
    if (next !== null || pressedAdd) {
      // The cursor goes to the end, once the phone has taken the new text in.
      const end = (next ?? latest.current).length;
      setTimeout(() => field.current?.setSelection(end, end), 60);
    }
  }

  function left() {
    setFocused(false);
    // A date line with nothing under it goes again, and so does empty space at the end. Neither is a change to save.
    const bare = dayLine.current !== null && noteToSave(latest.current, dayLine.current) !== tidyNote(latest.current);
    const next = bare ? noteToSave(latest.current, dayLine.current) : latest.current.trimEnd();
    if (bare) dayLine.current = null;
    if (next !== latest.current) {
      latest.current = next;
      setValue(next);
    }
    void save();
  }

  // Folded shut by the screen around it: the field is left (see `left`), and what waits is sent.
  useEffect(() => {
    if (!shut) return;
    field.current?.blur();
    void save();
  }, [shut, save]);

  useEffect(() => {
    // The app goes to the back: what waits is sent at once (rule 6).
    const listener = AppState.addEventListener("change", (state) => {
      if (state !== "active") void save();
    });
    return () => {
      listener.remove();
      // Taken off the screen: the same.
      void save();
    };
  }, [save]);

  /** After a refusal: the note as the screen's latest reading found it stored, in place of what was typed. */
  function takeStored() {
    stored.current = tidyNote(note.text ?? "");
    dayLine.current = null;
    show(note.text ?? "");
    stopped.current = false;
    setRefused(false);
    setProblem(null);
    setStatus(note.text ? "saved" : "");
    told.current.onStored?.(Boolean(note.text));
  }

  const room = note.max - value.length;
  return (
    <View
      style={[
        styles.page,
        {
          backgroundColor: colors.notice,
          borderColor: focused ? colors.noticeLine : "transparent",
        },
      ]}
    >
      <View style={styles.top}>
        <Text style={[styles.small, { color: colors.soft }]}>{NOTE_PAGE_WORDS.label}</Text>
        <Text accessibilityLiveRegion="polite" style={[styles.small, { color: colors.soft }]}>
          {status === "saving" ? NOTE_PAGE_WORDS.saving : status === "saved" ? NOTE_PAGE_WORDS.saved : ""}
        </Text>
      </View>
      <View>
        {/* A copy of the text that is not seen, only measured: the phone does not make the field taller by itself
            when the page writes a line into it (the day of the call, the empty line of "Add a note…"). */}
        <Text
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          pointerEvents="none"
          onLayout={(event) => setTall(event.nativeEvent.layout.height)}
          style={[styles.words, styles.measure]}
        >
          {value === "" || value.endsWith("\n") ? `${value} ` : value}
        </Text>
        <TextInput
          ref={field}
          accessibilityLabel={note.title}
          multiline
          scrollEnabled={false}
          maxLength={note.max}
          value={value}
          placeholder={NOTE_PAGE_WORDS.empty}
          placeholderTextColor={colors.soft}
          onChangeText={typed}
          onFocus={entered}
          onBlur={left}
          textAlignVertical="top"
          style={[styles.words, { color: colors.text, minHeight: Math.max(26, tall) }]}
        />
      </View>
      {/* The sign that more can be written. Not while she is writing. */}
      {!focused && value.trim() !== "" && !refused ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={NOTE_PAGE_WORDS.add}
          onPress={() => {
            toEnd.current = true;
            field.current?.focus();
          }}
          style={styles.add}
        >
          <Text style={[styles.addWords, { color: colors.soft }]}>{NOTE_PAGE_WORDS.add}</Text>
        </Pressable>
      ) : null}
      {room <= SAY_ROOM_LEFT_FROM ? <Text style={[styles.small, { color: colors.soft }]}>{NOTE_PAGE_WORDS.left(Math.max(0, room))}</Text> : null}
      {problem ? <Notice>{problem}</Notice> : null}
      {refused ? <Button label="Show the note as it is stored now" kind="plain" onPress={takeStored} /> : null}
    </View>
  );
}

/**
 * The round button with a pencil on paper that opens a person's notes on "People you have talked to", beside
 * "Message". A dot on it says a note is already there.
 */
export function NotePencil({ label, open, hasNote, onPress, bell = false }: { /** What a screen reader hears: "My notes with Sam". */ label: string; open: boolean; hasNote: boolean; onPress: () => void; /** The same round button with a bell on it: "Remind me to check in" (plans/158), with the dot while a reminder is set. */ bell?: boolean }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ expanded: open }}
      onPress={onPress}
      style={[
        styles.pencil,
        {
          borderColor: colors.edge,
          backgroundColor: open ? colors.notice : colors.surface,
        },
      ]}
    >
      <Ionicons name={bell ? "notifications-outline" : "create-outline"} size={22} color={colors.text} />
      {hasNote ? <View style={[styles.dot, { backgroundColor: colors.accent, borderColor: colors.surface }]} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: {
    borderRadius: 14,
    borderWidth: 2,
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 14,
    gap: 6,
  },
  top: { flexDirection: "row", justifyContent: "space-between" },
  small: { fontSize: type.small, lineHeight: 20 },
  words: { fontSize: type.body, lineHeight: 26, padding: 0, minHeight: 26 },
  measure: { position: "absolute", left: 0, right: 0, top: 0, opacity: 0 },
  add: { paddingTop: 6, minHeight: 32, justifyContent: "center" },
  addWords: { fontSize: type.body, lineHeight: 26 },
  pencil: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: {
    position: "absolute",
    top: -1,
    right: -1,
    width: 13,
    height: 13,
    borderRadius: 7,
    borderWidth: 2,
  },
});
