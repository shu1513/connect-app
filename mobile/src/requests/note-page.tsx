import Ionicons from "@expo/vector-icons/Ionicons";
import { useCallback, useEffect, useRef, useState, type ElementRef } from "react";
import { AppState, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { AppCallNote, AppNoteSaved } from "../../../src/lib/app-door/types";
import { noteDayLine, noteToSave, tidyNote, withDayLine } from "../../../src/lib/home/note-page";
import { earlierCallsSaid, leftSaid } from "../../../src/lib/home/notes-words";
import { say } from "../../../src/lib/home/say";
import { CALL_NOTES_OPEN, callDayWords } from "../../../src/lib/home/we-talked";
import { ask, unreachable } from "@/lib/api";
import type { Answer } from "@/lib/api-rules";
import { isNoteSaved } from "@/lib/book-rules";
import { useDateLocale, useLanguage, useWords } from "@/lib/language";
import { useSigns } from "@/ui/signs";
import { Button, Notice, TextLink, useKeepInSight } from "@/ui/pieces";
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
 * line at the end, for her to type under; that line is never saved bare (rule 7). (Only against a server from
 * before plans/164: since then a call has a note of its own.)
 *
 * `call`: the page is one call's own note (plans/164-we-talked.md, rule 11). Its day stands over it in place of
 * "Notes", with what the customer wrote when asking for that call, in quotation marks; it is saved at the call's
 * own address (`step`).
 *
 * `heading`: the small words over the page, where the day or "Notes" alone would not say what the page is (the
 * screen after a call: "My notes on this call", and over her lasting note "My notes with Sam"). `prompt`: the grey
 * words of the empty page where they say more than "Add a note…" (the screen after a call: "Anything that helps my future
 * calls with Sam"); they may take more than one line, and the page is as tall as they are.
 *
 * Its own words are in the app's language (plans/171, piece 3t: the area "notes"), and a call's day is written the
 * phone's own way of that language, in the phone's own time zone. What she types, and the date line the page writes
 * into a note, stay the letters they are: what stands in the box is what is saved.
 * "Show the note as it is stored now" is the word of "Requests for calls" (the area "host-requests"), which wrote
 * it first.
 */
export function NotePage({
  path,
  step = "note",
  note,
  call,
  callAt,
  heading,
  prompt,
  shut = false,
  onRefused,
  onUnsent,
  onStored,
}: {
  path: string;
  /** The last piece of the address a change is sent to: "note" for her lasting note, "call-note" for one call's own. */ step?: "note" | "call-note";
  note: Note;
  call?: { at: string; words: string | null };
  callAt?: string;
  heading?: string;
  prompt?: string;
  /** Folded shut by the screen around it: what waits is sent. */ shut?: boolean;
  /** A save was refused by the server: the screen can tell "this person may not be here" from a refusal about the note, and read itself again. */ onRefused?: (answer: Answer<unknown>) => void;
  /** Connect could not be reached, so a change is still only on this phone: a screen that folds the notes shut opens them, for the notice to be seen. */ onUnsent?: () => void;
  onStored?: (hasNote: boolean) => void;
}) {
  const colors = useColors();
  // The one sentence here that is the words of "Requests for calls" (the area "host-requests").
  const showStored = useWords("host-requests").noteShowStored;
  const [value, setValue] = useState(note.text ?? "");
  const [status, setStatus] = useState<"" | "saving" | "saved">(note.text ? "saved" : "");
  const [problem, setProblem] = useState<string | null>(null);
  /** A refusal about the note: nothing more is sent until she takes the stored note in. */
  const [refused, setRefused] = useState(false);
  const [focused, setFocused] = useState(false);
  const said = useWords("notes");
  const savingSaid = useWords("sign-in").saving;
  /** The grey words of the empty page. */
  const greyWords = prompt ?? (call ? said.add : said.empty);
  const language = useLanguage();
  const locale = useDateLocale();
  /** The sentence a save reads later, as it is now. */
  const kept = said.kept;
  const field = useRef<ElementRef<typeof TextInput>>(null);
  /** The whole page: while she types it stays above the keyboard, also as it grows (found on the iPhone walk of plans/164, part 4: the line she typed in was behind the keyboard). */
  const whole = useRef<ElementRef<typeof View>>(null);
  useKeepInSight(whole, focused, value);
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
      const answer = await ask<AppNoteSaved>(`${path}/${step}`, {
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
        setProblem(`${unreachable()} ${kept}`);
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
  }, [path, step, kept]);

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
      ref={whole}
      style={[
        styles.page,
        {
          backgroundColor: colors.notice,
          borderColor: focused ? colors.noticeLine : "transparent",
        },
      ]}
    >
      <View style={styles.top}>
        <Text style={[styles.small, styles.topWords, { color: colors.soft }]}>{heading ?? (call ? callDayWords(new Date(call.at), new Date(), { language, locale }) : said.label)}</Text>
        <Text accessibilityLiveRegion="polite" style={[styles.small, { color: colors.soft }]}>
          {status === "saving" ? savingSaid : status === "saved" ? said.saved : ""}
        </Text>
      </View>
      {/* What the customer typed when asking for this call (rule 13): their words, not hers, so in quotation marks and grey. */}
      {call?.words ? <Text style={[styles.small, { color: colors.soft }]}>“{call.words}”</Text> : null}
      <View>
        {/* A copy of the text that is not seen, only measured: the phone does not make the field taller by itself
            when the page writes a line into it (the day of the call, the empty line of "Add a note…"), nor for grey
            words of more than one line: an empty page is measured by those. */}
        <Text
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          pointerEvents="none"
          onLayout={(event) => setTall(event.nativeEvent.layout.height)}
          style={[styles.words, styles.measure]}
        >
          {value === "" ? greyWords : value.endsWith("\n") ? `${value} ` : value}
        </Text>
        <TextInput
          ref={field}
          accessibilityLabel={heading ?? note.title}
          multiline
          scrollEnabled={false}
          maxLength={note.max}
          value={value}
          placeholder={greyWords}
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
          accessibilityLabel={said.add}
          onPress={() => {
            toEnd.current = true;
            field.current?.focus();
          }}
          style={styles.add}
        >
          <Text style={[styles.addWords, { color: colors.soft }]}>{said.add}</Text>
        </Pressable>
      ) : null}
      {room <= SAY_ROOM_LEFT_FROM ? <Text style={[styles.small, { color: colors.soft }]}>{leftSaid(said, Math.max(0, room), language)}</Text> : null}
      {problem ? <Notice>{problem}</Notice> : null}
      {refused ? <Button label={showStored} kind="plain" onPress={takeStored} /> : null}
    </View>
  );
}

/**
 * Her notes for each call with one person, the newest call first (plans/164, rule 11): a page for each call she
 * hosted, and only the day of a call where she was the customer. The first three stand open; the rest are behind
 * "4 earlier calls". Once opened they are only folded away, so what she typed stays, and what waits is sent.
 */
/**
 * Her lasting note on the screen after a call: drawn only where she has written one (`always`: or where the call has
 * no note of its own, or the server is from before a call had one). Once drawn it stays for as long as the screen
 * is open: a fresh reading that finds the note emptied somewhere else must not take away what she is typing, or the
 * sentence about a refused save.
 */
export function LastingNote({ always, ...page }: Parameters<typeof NotePage>[0] & { always: boolean }) {
  const [shown] = useState(always || Boolean(page.note.text));
  return shown ? <NotePage {...page} /> : null;
}

export function CallNotes({ title, max, calls, open = CALL_NOTES_OPEN, onRefused, onUnsent }: { /** "My notes with Sam": what a screen reader hears, with each call's day. */ title: string; max: number; calls: AppCallNote[]; open?: number; onRefused?: (answer: Answer<unknown>) => void; onUnsent?: () => void }) {
  const colors = useColors();
  const signs = useSigns();
  const said = useWords("notes");
  const language = useLanguage();
  const locale = useDateLocale();
  const dayOf = (at: string) => callDayWords(new Date(at), new Date(), { language, locale });
  const [earlierOpen, setEarlierOpen] = useState(false);
  const [made, setMade] = useState(false);
  /** A note among the earlier calls that was refused, or holds words not yet sent: they are opened, so she sees it. */
  const show = () => {
    setMade(true);
    setEarlierOpen(true);
  };
  const entry = (call: AppCallNote, shut: boolean, folded: boolean) =>
    call.hosted ? (
      <NotePage
        key={call.id}
        path={`/api/app/calls/${call.id}`}
        step="call-note"
        note={{ title: say(said.callNote, { title, day: dayOf(call.at) }, language), text: call.text, max }}
        call={{ at: call.at, words: call.words }}
        shut={shut}
        onRefused={(answer) => {
          if (folded) show();
          onRefused?.(answer);
        }}
        onUnsent={() => {
          if (folded) show();
          onUnsent?.();
        }}
      />
    ) : (
      <Text key={call.id} style={[styles.small, styles.dayOnly, { color: colors.soft }]}>
        {dayOf(call.at)}
      </Text>
    );
  const earlier = calls.slice(open);
  return (
    <>
      {calls.slice(0, open).map((call) => entry(call, false, false))}
      {earlier.length > 0 ? (
        <TextLink
          label={`${signs.fold(earlierOpen)} ${earlierCallsSaid(said, earlier.length, language)}`}
          onPress={() => {
            setMade(true);
            setEarlierOpen(!earlierOpen);
          }}
        />
      ) : null}
      {made ? <View style={earlierOpen ? styles.earlier : styles.away}>{earlier.map((call) => entry(call, !earlierOpen, true))}</View> : null}
    </>
  );
}

/**
 * The round button with a pencil on paper that opens a person's notes on "People I have talked to", beside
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
  /** A long name in the heading wraps, and leaves "Saved" its place. */
  topWords: { flexShrink: 1, marginEnd: 8 },
  small: { fontSize: type.small, lineHeight: 20 },
  dayOnly: { paddingHorizontal: 14 },
  earlier: { gap: 12 },
  away: { display: "none" },
  words: { fontSize: type.body, lineHeight: 26, padding: 0, minHeight: 26 },
  measure: { position: "absolute", start: 0, end: 0, top: 0, opacity: 0 },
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
    end: -1,
    width: 13,
    height: 13,
    borderRadius: 7,
    borderWidth: 2,
  },
});
