import { router } from "expo-router";
import { useRef, useState, type ComponentRef } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import type { AppPostDone, AppWriteBox } from "../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { useLanguage, useWords } from "@/lib/language";
import { postCount } from "@/lib/post-rules";
import { IdNeeded } from "@/requests/id-needed";
import { Button, Notice, TextLink, useKeepInSight, Words } from "@/ui/pieces";
import { Photo } from "@/ui/photo";
import { type, useColors } from "@/ui/theme";

/**
 * Where a host writes a post, on her own page and on Home (plans/144-text-posts-by-hosts.md, part 4), as on the
 * website: her round photo beside one quiet line with the grey words "What's new, Ana?". No heading and no sentence
 * that explains a rule: a rule is said when she breaks it, in the server's sentence, and her words stay in the line.
 * The count stands beside "Post" once she has typed ("482 left", red near the end, "3 over").
 *
 * A line that is closed (no ID check yet, or two of her posts were taken down) has no "Post": what stands under it
 * says why. Whether she may post is decided on the server each time.
 */
export function WritePost({ box, onPosted }: { box: AppWriteBox; /** A post went through: on her own page the list is read again. */ onPosted?: () => Promise<void> | void }) {
  const colors = useColors();
  const [words, setWords] = useState("");
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const [said, setSaid] = useState<{ words: string; done: boolean } | null>(null);
  const closed = box.closed !== null || box.idNeeded !== null;
  // The app's own sentences about her post, in her language: the count beside "Post", and what is said when "Post"
  // got no answer (her words stay in the line, and whether it was posted is not known).
  const posts = useWords("posts");
  const language = useLanguage();
  const count = postCount(words, box, { words: posts, language });
  // While she types, "Post", the count and what is said under them stay above the keyboard.
  const whole = useRef<ComponentRef<typeof View>>(null);
  const [typing, setTyping] = useState(false);
  // A line that had grown to several rows is made anew after a post: emptied only, an iPhone left it as tall as it was.
  const [posted, setPosted] = useState(0);
  useKeepInSight(whole, typing, `${words}|${said?.words ?? ""}`);

  async function post() {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setSaid(null);
    const answer = await ask<AppPostDone>("/api/app/posts/text", { body: { words } });
    // Only the server's own sentence says that it was posted: any other answer leaves her words where they are.
    if (answer.ok && typeof answer.data?.said === "string" && answer.data.said !== "") {
      setWords("");
      setPosted((count) => count + 1);
      setSaid({ words: answer.data.said, done: true });
      await onPosted?.();
    } else if (answer.ok) setSaid({ words: posts.notKnown, done: false });
    else setSaid({ words: answer.code === "unreachable" ? posts.notKnown : answer.message, done: false });
    sending.current = false;
    setBusy(false);
  }

  return (
    <View ref={whole} collapsable={false} style={styles.row}>
      <Photo photoId={box.photoId} name={box.name} small />
      <View style={styles.rest}>
        <TextInput
          key={posted}
          accessibilityLabel={box.ask}
          placeholder={box.ask}
          placeholderTextColor={colors.soft}
          value={words}
          onChangeText={(next) => {
            setWords(next);
            if (said?.done) setSaid(null);
          }}
          editable={!closed && !busy}
          onFocus={() => setTyping(true)}
          onBlur={() => setTyping(false)}
          multiline
          // The line has no limit of its own: she can write past the end and is told, instead of having her words cut.
          style={[styles.line, { backgroundColor: colors.page, color: colors.text, borderColor: colors.line }]}
        />
        {closed ? null : (
          <View style={styles.under}>
            {count ? <Text style={[styles.count, { color: count.red ? colors.danger : colors.soft }, count.red ? styles.bold : null]}>{count.words}</Text> : null}
            <Button label={box.post} onPress={() => void post()} busy={busy} />
          </View>
        )}
        {box.closed ? <Words>{box.closed}</Words> : null}
        {box.idNeeded ? <IdNeeded needed={box.idNeeded} /> : null}
        {said && said.words ? (
          said.done ? (
            <Notice>{said.words}</Notice>
          ) : (
            <Text accessibilityRole="alert" style={[styles.problem, { color: colors.danger }]}>
              {said.words}
            </Text>
          )
        ) : null}
        {said?.done && box.see ? <TextLink label={box.see.label} onPress={() => router.push({ pathname: "/h/[handle]", params: { handle: box.see!.handle } })} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  rest: { flex: 1, gap: 8 },
  line: { minHeight: 44, borderRadius: 22, borderWidth: 1, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10, fontSize: type.body, lineHeight: 22, textAlignVertical: "top" },
  under: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 12 },
  count: { fontSize: type.small, lineHeight: 20 },
  bold: { fontWeight: "700" },
  problem: { fontSize: type.small, lineHeight: 20 },
});
