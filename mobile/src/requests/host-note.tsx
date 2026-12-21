import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import type { AppHostNote, AppNoteField } from "../../../src/lib/app-door/types";
import { Field, TextLink, Words } from "@/ui/pieces";

/**
 * A host's own words under a message from Creator Blvd, for the person they were written to
 * (plans/155-away-pause-invitation-and-note.md, rules 26 and 28): the server's line, as plain text, and a small
 * "Report" that opens the report form of the request the note belongs to.
 */
export function HostNoteLine({ note }: { note: AppHostNote }) {
  return (
    <View style={{ gap: 2 }}>
      <Words>{note.words}</Words>
      <TextLink label={note.report.label} onPress={() => router.push({ pathname: "/report", params: { booking: note.report.booking } })} />
    </View>
  );
}

/**
 * The field in which a host adds her own words to times she proposes or to an invitation (rule 23): folded until
 * she asks for it. The words live with the form that sends them (`text`, `onText`); a field folded shut again sends
 * nothing (`noteToSend`). Her words with a "no" are typed in the box "Decline" opens (requests/decline-box.tsx).
 */
export function NoteField({ field, text, onText, disabled }: { field: AppNoteField; text: string; onText: (text: string | null) => void; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 4 }}>
      <TextLink
        label={field.add}
        onPress={() => {
          // Folded shut: what she typed is not sent, and is not there when she opens it again.
          if (open) onText(null);
          setOpen(!open);
        }}
      />
      {open ? <Field label={field.field} value={text} onChangeText={onText} maxLength={field.max} multiline numberOfLines={3} textAlignVertical="top" editable={!disabled} /> : null}
    </View>
  );
}
