import { useRef, useState, type ComponentRef } from "react";
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import type { AppRoom } from "../../../src/lib/app-door/types";
import { chatText, type ChatLine } from "@/lib/during-rules";
import { useDirection } from "@/lib/language";
import { CHAT_TOP_SHARE } from "@/lib/room-rules";
import { type } from "@/ui/theme";

/**
 * The call's text chat, drawn over the lower part of the call
 * (plans/45-phone-apps/09b-during-the-call.md, decision 5). It is the video kit's own chat, the
 * one the website's call screen has: what one person types there, the other reads here, and the
 * other way round. Nothing of it is kept: it is gone when the call is left.
 *
 * The lines themselves are held by the call's screen (which goes on receiving while this is
 * closed); this only draws them and sends what is typed.
 */
export function ChatPanel({ words, lines, sending, bottom, onSend, onClose }: { words: AppRoom["words"]; lines: ChatLine[]; sending: boolean; /** The room the phone's own bar at the bottom takes. */ bottom: number; /** Gives back whether it was sent. */ onSend: (text: string) => Promise<boolean>; onClose: () => void }) {
  // The call's screen around it is a picture and stays as it is; the chat is text and is read as the language is (plans/171, part 6, rule 2).
  const direction = useDirection();
  const [typed, setTyped] = useState("");
  const [failed, setFailed] = useState(false);
  const list = useRef<ComponentRef<typeof ScrollView>>(null);

  /** One sending at a time, whatever the bar above has been told so far. */
  const busy = useRef(false);
  async function send() {
    const text = chatText(typed);
    if (!text || sending || busy.current) return;
    busy.current = true;
    setFailed(false);
    // The box is emptied at the press: on an iPhone the keyboard can change what stands in it a moment later, and
    // text left standing was sent a second time (plans/61-walk-findings.md). If it could not be sent it is put
    // back, unless the person has written something new meanwhile.
    const sentFrom = typed;
    setTyped("");
    if (!(await onSend(text))) {
      setFailed(true);
      setTyped((now) => (now === "" ? sentFrom : now));
    }
    busy.current = false;
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.panel, { direction }]}>
      <View style={styles.head}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.5} style={styles.title}>
          {words.chat}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel={words.chatClose} onPress={onClose} hitSlop={8} style={styles.close}>
          <Text style={styles.closeWords}>{words.chatClose}</Text>
        </Pressable>
      </View>
      <ScrollView ref={list} style={styles.list} contentContainerStyle={styles.lines} keyboardShouldPersistTaps="handled" onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}>
        {lines.length === 0 ? <Text style={styles.soft}>{words.chatEmpty}</Text> : null}
        {lines.map((line) => (
          <View key={line.key} style={[styles.line, line.mine ? styles.mine : styles.theirs]}>
            <Text style={styles.who}>{line.who}</Text>
            <Text style={styles.text}>{line.text}</Text>
          </View>
        ))}
      </ScrollView>
      {failed ? (
        <Text accessibilityRole="alert" style={styles.problem}>
          {words.chatNotSent}
        </Text>
      ) : null}
      <View style={[styles.row, { paddingBottom: bottom + 12 }]}>
        <TextInput
          value={typed}
          onChangeText={setTyped}
          placeholder={words.chatWrite}
          placeholderTextColor="#a8a29e"
          accessibilityLabel={words.chatWrite}
          returnKeyType="send"
          submitBehavior="submit"
          onSubmitEditing={() => void send()}
          maxLength={2000}
          style={styles.field}
        />
        <Pressable accessibilityRole="button" accessibilityLabel={words.chatSend} accessibilityState={{ disabled: sending }} disabled={sending} onPress={() => void send()} style={[styles.send, sending ? styles.dim : null]}>
          <Text style={styles.sendWords}>{words.chatSend}</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  panel: { position: "absolute", end: 0, bottom: 0, start: 0, top: `${CHAT_TOP_SHARE * 100}%`, backgroundColor: "#0c0a09", borderTopStartRadius: 24, borderTopEndRadius: 24 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 12 },
  title: { color: "#ffffff", fontSize: type.body, fontWeight: "700", lineHeight: 22 },
  close: { minHeight: 44, justifyContent: "center", paddingHorizontal: 12 },
  closeWords: { color: "#ffffff", fontSize: type.body, lineHeight: 22, textDecorationLine: "underline" },
  list: { flex: 1 },
  lines: { paddingHorizontal: 16, paddingVertical: 8, gap: 8 },
  line: { maxWidth: "85%", borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8 },
  mine: { alignSelf: "flex-end", backgroundColor: "rgba(194,65,12,0.85)" },
  theirs: { alignSelf: "flex-start", backgroundColor: "rgba(255,255,255,0.16)" },
  who: { color: "#e7e5e4", fontSize: 12, lineHeight: 16, fontWeight: "700" },
  text: { color: "#ffffff", fontSize: type.body, lineHeight: 22 },
  soft: { color: "#d6d3d1", fontSize: type.body, lineHeight: 22 },
  problem: { color: "#fecaca", fontSize: type.small, lineHeight: 20, paddingHorizontal: 16, paddingBottom: 4 },
  row: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingTop: 8 },
  field: { flex: 1, minHeight: 44, borderRadius: 22, borderWidth: 1, borderColor: "rgba(255,255,255,0.5)", paddingHorizontal: 16, color: "#ffffff", fontSize: type.body },
  send: { minHeight: 44, justifyContent: "center", paddingHorizontal: 16, borderRadius: 22, backgroundColor: "#ffffff" },
  sendWords: { color: "#1c1917", fontSize: type.body, fontWeight: "700", lineHeight: 22 },
  dim: { opacity: 0.4 },
});
