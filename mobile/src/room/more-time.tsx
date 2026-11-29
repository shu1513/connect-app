import { useState } from "react";
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { AppMoreTime } from "../../../src/lib/app-door/types";
import { typedChoice } from "@/lib/during-rules";
import { type } from "@/ui/theme";

export type MoreTimeChoice = NonNullable<AppMoreTime["ask"]>["choices"][number];

/**
 * More time, inside the call (plans/45-phone-apps/09b-during-the-call.md, decision 4): for the
 * customer the choices with their prices and how each is paid, and where a request stands; for
 * the host the request with "Accept" and "Decline".
 *
 * Everything here is drawn as the server sent it. No price is worked out, no choice is added or
 * left out, and nothing is decided about when one may ask or accept: a button is there when the
 * server sent it. There is no card sheet: the server tries the saved card itself.
 *
 * "Other" is a number the customer types. The server sent every number that can be asked for, each
 * with its words and its price: the typed one is looked up (`typedChoice`) and sent exactly as a
 * quick choice is. A number the server did not send cannot be asked.
 */
export function MoreTime({
  more,
  added,
  notice,
  busy,
  answering,
  onAsk,
  onAnswer,
}: {
  more: AppMoreTime | null;
  /** Said for a moment after the call's end has moved later. */
  added: string | null;
  /** The server's sentence when a press was refused. */
  notice: string | null;
  /** The words of the choice that was pressed, while the press is on its way. */
  busy: string | null;
  answering: boolean;
  onAsk: (choice: MoreTimeChoice) => void;
  onAnswer: (id: string, accept: boolean) => void;
}) {
  const [otherOpen, setOtherOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const other = busy ? null : (more?.ask?.other ?? null);
  // The field goes when the server stops offering it, and when a press is on its way: the next time it is closed and empty.
  if (!other && (otherOpen || typed !== "")) {
    setOtherOpen(false);
    setTyped("");
  }
  const entry = other ? typedChoice(typed, other.choices) : null;
  if (!more && !added && !notice && !busy) return null;
  // One line about where things stand: the press on its way, else the server's refusal of the last press, else its word on the request.
  // A request that stands (the server says so, and offers nothing to press) is said before an older notice: the
  // answer to the press may have been lost on its way back while the request itself arrived.
  const stands = more && !more.ask && !more.answer ? more.words : null;
  const shownNotice = stands ? null : notice;
  const line = busy ?? stands ?? notice ?? more?.words ?? null;
  const ask = busy ? null : (more?.ask ?? null);
  const answer = more?.answer ?? null;
  return (
    <View style={styles.box}>
      {added ? <Text style={styles.added}>{added}</Text> : null}
      {line ? (
        <Text accessibilityLiveRegion="polite" accessibilityRole={!busy && shownNotice ? "alert" : undefined} style={!busy && shownNotice ? styles.problem : styles.words}>
          {line}
        </Text>
      ) : null}
      {ask ? (
        <View style={styles.gap}>
          {ask.choices.length > 0 || other ? (
            <View style={styles.row}>
              <Text style={styles.bold}>{ask.title}</Text>
              {ask.choices.map((choice) => (
                <Pressable key={choice.minutes} accessibilityRole="button" accessibilityLabel={choice.label} onPress={() => onAsk(choice)} style={styles.choice}>
                  <Text style={styles.choiceWords}>{choice.label}</Text>
                </Pressable>
              ))}
              {other && !otherOpen ? (
                <Pressable accessibilityRole="button" accessibilityLabel={other.label} onPress={() => setOtherOpen(true)} style={styles.choice}>
                  <Text style={styles.choiceWords}>{other.label}</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
          {other && otherOpen ? (
            // One line that does not wrap, so the field and its button stay side by side on a narrow phone: the words between them take what is left.
            // The box is at the top of the screen, so the keyboard does not cover it. (On an iPhone "Done" over the number pad puts the keyboard away.)
            <View style={styles.typing}>
              <TextInput accessibilityLabel={other.fieldLabel} autoFocus keyboardType="number-pad" returnKeyType="done" value={typed} onChangeText={setTyped} selectionColor="#ffffff" style={styles.field} />
              <Text accessibilityLiveRegion="polite" style={[entry ? styles.choiceWords : styles.small, styles.beside]}>
                {entry ? entry.label : typed !== "" ? other.range : ""}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={other.ask}
                accessibilityState={{ disabled: !entry }}
                disabled={!entry}
                onPress={() => {
                  if (!entry) return;
                  Keyboard.dismiss();
                  onAsk(entry);
                }}
                style={[styles.accept, entry ? null : styles.dim]}
              >
                <Text style={styles.acceptWords}>{other.ask}</Text>
              </Pressable>
            </View>
          ) : null}
          <Text style={styles.small}>{ask.small}</Text>
        </View>
      ) : null}
      {answer ? (
        <View accessibilityRole="alert" style={styles.gap}>
          <Text style={styles.bold}>{answer.words}</Text>
          <View style={styles.row}>
            {answer.accept ? (
              <Pressable accessibilityRole="button" accessibilityLabel={answer.accept} accessibilityState={{ disabled: answering }} disabled={answering} onPress={() => onAnswer(answer.id, true)} style={[styles.accept, answering ? styles.dim : null]}>
                <Text style={styles.acceptWords}>{answer.accept}</Text>
              </Pressable>
            ) : null}
            <Pressable accessibilityRole="button" accessibilityLabel={answer.decline} accessibilityState={{ disabled: answering }} disabled={answering} onPress={() => onAnswer(answer.id, false)} style={[styles.choice, answering ? styles.dim : null]}>
              <Text style={styles.choiceWords}>{answer.decline}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 8 },
  gap: { gap: 8 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  typing: { flexDirection: "row", alignItems: "center", gap: 8 },
  field: { width: 72, minHeight: 44, paddingVertical: 0, paddingHorizontal: 8, borderRadius: 12, borderWidth: 1, borderColor: "#ffffff", color: "#ffffff", fontSize: type.body, fontWeight: "700", textAlign: "center" },
  beside: { flex: 1 },
  words: { color: "#ffffff", fontSize: type.body, lineHeight: 22 },
  problem: { color: "#fecaca", fontSize: type.body, lineHeight: 22 },
  added: { color: "#bbf7d0", fontSize: type.body, fontWeight: "700", lineHeight: 22 },
  bold: { color: "#ffffff", fontSize: type.body, fontWeight: "700", lineHeight: 22 },
  small: { color: "#e7e5e4", fontSize: type.small, lineHeight: 20 },
  choice: { minHeight: 44, justifyContent: "center", paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: "#ffffff" },
  choiceWords: { color: "#ffffff", fontSize: type.small, fontWeight: "700", lineHeight: 20 },
  accept: { minHeight: 44, justifyContent: "center", paddingHorizontal: 18, borderRadius: 22, backgroundColor: "#ffffff" },
  acceptWords: { color: "#1c1917", fontSize: type.small, fontWeight: "700", lineHeight: 20 },
  dim: { opacity: 0.4 },
});
