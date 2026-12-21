import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import type { AppRequests } from "../../../src/lib/app-door/types";
import { callsBeforeWords, dateOnly, localTime } from "@/lib/home-rules";
import { Asker } from "@/requests/asker";
import type { RequestList } from "@/requests/list";
import { Button, Card, Heading } from "@/ui/pieces";
import { type, useColors } from "@/ui/theme";

/**
 * "Earlier requests" under a host's list of requests (plans/155-away-pause-invitation-and-note.md, part 3): the
 * people whose request to her ended without a call, each once, with "Invite". The website's list on a phone: who
 * is on it, what is shown about each person and whether "Invite" is offered are all decided on the server.
 *
 * "Invite" opens the screen of "Propose another time" (plans/156-propose-in-its-own-box.md, `app/propose/[id].tsx`),
 * with her open hours already in its calendar; what she marks goes to the invitation's own step. Back here the list
 * is read again: the person is then under "Times you proposed", where she can take the invitation back.
 */
export function EarlierRequests({ earlier, requests }: { earlier: NonNullable<AppRequests["earlier"]>; requests: RequestList }) {
  const colors = useColors();
  const { answering, answered } = requests;
  return (
    <Card>
      <Heading>{earlier.title}</Heading>
      {earlier.rows.map((row) => (
        <View key={row.id} style={[styles.one, { borderTopColor: colors.line }]}>
          <Asker name={row.name} photoId={row.photoId} accounts={row.accounts} rating={row.rating} ratingWords={row.ratingWords} idConfirmed={false} line={`${row.minutes} minutes`} />
          {row.callsBefore > 0 ? (
            <Text style={[styles.small, { color: colors.soft }]}>
              {callsBeforeWords(row.callsBefore)}
              {row.lastCallAt ? ` ${dateOnly(row.lastCallAt)}` : ""}
            </Text>
          ) : null}
          {row.words ? <Text style={[styles.small, { color: colors.text }]}>“{row.words}”</Text> : null}
          <Text style={[styles.small, { color: colors.soft }]}>
            {row.askedWords}
            {localTime(row.askedFor)}
          </Text>
          {row.invite && !answered.includes(row.id) ? <Button label={row.invite.label} kind="plain" disabled={answering !== null} onPress={() => router.push({ pathname: "/propose/[id]", params: { id: row.id } })} /> : null}
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  one: { borderTopWidth: 1, paddingTop: 12, gap: 8 },
  small: { fontSize: type.small, lineHeight: 20 },
});
