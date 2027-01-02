import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import type { AppHostingDone, AppIntroInPlace } from "../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { useWords } from "@/lib/language";
import { Button, Field, Notice, TextLink, Words } from "@/ui/pieces";

/**
 * "Add my intro video", for her alone on her own page while she has none (plans/136-host-intro-video.md; the
 * founder, 28 and 29 December 2026): the link stands in the video's place, and a press opens the part right there,
 * as on the website's page. What opens is what "My intro video" on her accounts screen holds: the box for a link
 * to a YouTube video with "Save" and "Cancel"; or, for a host with no YouTube channel, the sentence that she
 * connects one on the website first, with "Cancel". Every sentence is the server's.
 *
 * "Save" sends the link where her accounts screen sends it. A saved video: her page is read again, the server's
 * sentence is said at its top, and the video stands in this place. A link that was not saved stays in the box,
 * with the server's sentence about it above.
 *
 * The link can go while a refusal stands in the part: she was signed out meanwhile, or paused, and her page, read
 * again, no longer offers it. The sentence then goes to the top of her page, not away with the part (CodeRabbit,
 * 30 December 2026).
 *
 * A server from before the part sends none: the link then opens her accounts screen, as it did.
 */
export function AddIntro({ label, part, onSay, onRead }: { label: string; part: AppIntroInPlace | null; /** A sentence of the server's for the top of her page: about a saved video, or what a press was told when the link has gone meanwhile. */ onSay: (said: string) => void; /** Her page is read again. */ onRead: () => Promise<unknown> }) {
  /** Said when the answer cannot be read: the video may have been saved or not. */
  const notKnown = useWords("accounts").notKnown;
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [said, showSaid] = useState<string | null>(null);
  const acting = useRef(false);
  // What a press was told and still stands in the part, kept for the moment the part leaves the screen.
  const standing = useRef<string | null>(null);
  const setSaid = (words: string | null) => {
    standing.current = words;
    showSaid(words);
  };
  const toPage = useRef(onSay);
  useEffect(() => {
    toPage.current = onSay;
  });
  useEffect(
    () => () => {
      if (standing.current) toPage.current(standing.current);
    },
    [],
  );
  if (!part) return <TextLink label={label} onPress={() => router.push({ pathname: "/hosting/accounts", params: { part: "intro" } })} />;

  const close = () => {
    setOpen(false);
    setSaid(null);
  };
  async function save() {
    if (acting.current) return;
    acting.current = true;
    setBusy(true);
    setSaid(null);
    const answer = await ask<AppHostingDone>("/api/app/hosting/intro/save", { body: { link } });
    const went = answer.ok && typeof answer.data?.said === "string";
    // An answer that cannot be read, or that never came, is "not known": the video may be saved. A refusal is the server's own sentence.
    const words = answer.ok ? (went ? answer.data.said : notKnown) : answer.code === "unreachable" ? notKnown : answer.message;
    if (went) {
      // Saved: the part shuts and the field is emptied at once, also when her page cannot be read again right now
      // (the same video is then not sent a second time: Astra, 29 December 2026).
      onSay(words);
      setOpen(false);
      setLink("");
    } else setSaid(words);
    // What her page shows may no longer be so: with a saved video this link goes, and the video stands here.
    await onRead();
    acting.current = false;
    setBusy(false);
  }

  return (
    <View style={styles.part}>
      {/* (Not while a link is being sent: what the server says about it must not be shut away unread.) */}
      <TextLink label={label} onPress={() => (busy ? undefined : open ? close() : setOpen(true))} />
      {open ? (
        <>
          {said ? <Notice>{said}</Notice> : null}
          {part.form ? (
            <>
              <Field label={part.form.label} value={link} onChangeText={setLink} maxLength={part.form.most} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="https://youtu.be/…" editable={!busy} />
              <Words soft>{part.form.hint}</Words>
              <View style={styles.buttons}>
                <Button label={part.form.button} busy={busy} disabled={link.trim() === ""} onPress={() => void save()} />
                <Button label={part.cancel} kind="plain" disabled={busy} onPress={close} />
              </View>
            </>
          ) : (
            <>
              {part.note ? <Words>{part.note}</Words> : null}
              <View style={styles.buttons}>
                <Button label={part.cancel} kind="plain" onPress={close} />
              </View>
            </>
          )}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  part: { gap: 8 },
  buttons: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 12 },
});
