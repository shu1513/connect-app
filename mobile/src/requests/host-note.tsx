import { router } from "expo-router";
import { View } from "react-native";
import type { AppHostNote } from "../../../src/lib/app-door/types";
import { TextLink, Words } from "@/ui/pieces";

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
