import { useRef, useState } from "react";
import { Text, View } from "react-native";
import type { AppDatedNoteDone, AppDatedNotes } from "../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { UNREACHABLE, type Answer } from "@/lib/api-rules";
import { isDatedNoteDone } from "@/lib/book-rules";
import { Button, Card, Field, Heading, Notice, TextLink, Words } from "@/ui/pieces";
import { WhenField } from "@/ui/when";

/**
 * A host's notes with a date about one customer (plans/69-home-page-in-order.md, decision 3),
 * beside her notepad about them: the ones that are not yet past, each with "Remove", and a small
 * form for a new one. A note shows on her calendar on its day, and only she ever sees it. There
 * is no editing: remove and write again.
 *
 * The app decides nothing here. Whether she may keep a note about this person, whether the day
 * and the text are taken, and how many she may keep, is the server's to say, in the website's own
 * sentence. `path` is the address the notepad beside this is saved at; the two steps are under it.
 * After either step the page around this reads itself again (`onSettled`), and the list is the
 * server's.
 */
export function DatedNotes({ path, notes, onSettled }: { path: string; notes: AppDatedNotes; /** Called once a step was answered, with that answer. */ onSettled?: (answer: Answer<unknown>) => void }) {
  const [day, setDay] = useState("");
  const [text, setText] = useState("");
  /** The step under way: "add", or the id of the note being removed. */
  const [busy, setBusy] = useState<string | null>(null);
  const [said, setSaid] = useState<{ words: string; good: boolean } | null>(null);
  const working = useRef(false);

  async function step(key: string, name: "dated-note" | "dated-note-remove", body: unknown) {
    if (working.current) return;
    working.current = true;
    setBusy(key);
    setSaid(null);
    const answer = await ask<AppDatedNoteDone>(`${path}/${name}`, { body });
    const done = answer.ok && isDatedNoteDone(answer.data) ? answer.data.said : null;
    // A refusal is the server's own sentence. What was typed stays in the form until a note was saved.
    setSaid(done !== null ? { words: done, good: true } : { words: answer.ok ? UNREACHABLE : answer.message, good: false });
    if (done !== null && name === "dated-note") {
      setDay("");
      setText("");
    }
    working.current = false;
    setBusy(null);
    onSettled?.(answer);
  }

  return (
    <Card>
      <Heading>{notes.title}</Heading>
      <Words soft>{notes.hint}</Words>
      {notes.list.map((note) => (
        <View key={note.id}>
          <Words>
            <Text style={{ fontWeight: "700" }}>{note.dayWords}:</Text> {note.text}
          </Words>
          {busy === null ? <TextLink label={`${notes.remove} (${note.dayWords})`} onPress={() => void step(note.id, "dated-note-remove", { id: note.id })} /> : null}
        </View>
      ))}
      <WhenField label={notes.day} kind="day" value={day} onChange={setDay} disabled={busy !== null} />
      {/* No limit is set on the field: a note that is too long is refused by the server, whole, and stays here to be shortened. */}
      <Field label={notes.text} value={text} onChangeText={setText} editable={busy === null} />
      {said ? said.good ? <Words soft>{said.words}</Words> : <Notice>{said.words}</Notice> : null}
      <Button label={notes.add} kind="plain" busy={busy === "add"} disabled={busy !== null} onPress={() => void step("add", "dated-note", { day, text })} />
    </Card>
  );
}
