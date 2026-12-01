import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Keyboard, Pressable, StyleSheet, Text, View } from "react-native";
import type { AppFoundHost, AppSearch } from "../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { UNREACHABLE } from "@/lib/api-rules";
import { ratingWords } from "@/lib/home-rules";
import { isSearch } from "@/lib/host-rules";
import { BackLink, Button, Field, Notice, Page, Title, Words } from "@/ui/pieces";
import { Photo } from "@/ui/photo";
import { type, useColors } from "@/ui/theme";

/** How long typing must pause before the search runs by itself. */
const PAUSE_MS = 300;
/** Fewer letters than this are not asked about while typing. Pressing "Search" still asks, and the server says what is too short. */
const ASK_FROM = 2;

/**
 * Finding a host by name, handle or confirmed social media name
 * (plans/45-phone-apps/05-search-and-a-hosts-page.md). Open to anyone, signed in or not, like the
 * website's search. The server searches and says everything there is to say (too little typed,
 * nobody found, more than are shown); this only shows it.
 *
 * While someone types, the hosts found are short rows, so that several fit above the keyboard. After
 * "Search" is pressed the keyboard closes and they are the full cards (plans/68-phone-search-short-rows.md).
 */
export function Search({ onBack }: { onBack?: () => void }) {
  const colors = useColors();
  const [typed, setTyped] = useState("");
  const [found, setFound] = useState<AppSearch | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** "Search" was pressed for what is typed: the hosts are full cards. Typing again makes them short rows. */
  const [full, setFull] = useState(false);
  /** Only the newest search counts. */
  const newest = useRef(0);

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => clearTimeout(timer.current ?? undefined), []);

  /** While someone types, the same search runs by itself once the typing pauses (plans/67-search-as-you-type.md). */
  function onType(text: string) {
    setTyped(text);
    setFull(false);
    clearTimeout(timer.current ?? undefined);
    if (text.trim().length >= ASK_FROM) timer.current = setTimeout(() => void search(text, false), PAUSE_MS);
    else {
      // The text was erased: what was found for it goes, and an answer still on its way no longer counts.
      newest.current++;
      setBusy(false);
      setFound(null);
      setProblem(null);
    }
  }

  /** `pressed`: "Search" was pressed, which shows the button busy, closes the keyboard and shows full cards. A search after a pause in typing does none of these. */
  async function search(text: string, pressed: boolean) {
    clearTimeout(timer.current ?? undefined);
    const q = text.trim();
    if (!q) return;
    if (pressed) {
      Keyboard.dismiss();
      setFull(true);
      // Rows found for other words do not become cards under these words: they go while the answer is on its way.
      // (The server sends back the words exactly as they were asked.)
      if (found && found.typed !== q) setFound(null);
    }
    const mine = ++newest.current;
    // Each search that starts takes over from the one before it, the button's "busy" too.
    setBusy(pressed);
    setProblem(null);
    const answer = await ask<AppSearch>(`/api/app/search?q=${encodeURIComponent(q.slice(0, 200))}`);
    if (mine !== newest.current) return;
    setBusy(false);
    if (answer.ok && isSearch(answer.data)) setFound(answer.data);
    else setProblem(answer.ok ? UNREACHABLE : answer.message);
  }

  return (
    <Page>
      {onBack ? <BackLink onBack={onBack} /> : null}
      <Title>Find a host</Title>
      <Field label="Name, @handle, or Instagram, TikTok, YouTube or X name" value={typed} onChangeText={onType} autoCapitalize="none" autoCorrect={false} maxLength={50} returnKeyType="search" onSubmitEditing={() => void search(typed, true)} />
      <Button label="Search" busy={busy} disabled={!typed.trim()} onPress={() => void search(typed, true)} />
      {problem ? <Notice>{problem}</Notice> : null}
      {found?.hint ? <Words soft>{found.hint}</Words> : null}
      {found && found.hosts.length > 0 ? (
        full ? (
          found.hosts.map((host) => <Card key={host.handle} host={host} />)
        ) : (
          <View style={[styles.rows, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            {found.hosts.map((host, at) => (
              <Row key={host.handle} host={host} first={at === 0} />
            ))}
          </View>
        )
      ) : null}
      {found?.more ? <Words soft>{found.more}</Words> : null}
    </Page>
  );
}

function open(host: AppFoundHost) {
  Keyboard.dismiss();
  router.push({ pathname: "/h/[handle]", params: { handle: host.handle } });
}

const labelOf = (host: AppFoundHost) => (host.heading.below ? `${host.heading.main}, ${host.heading.below}` : host.heading.main);

/** A host while someone types: her photo and the two lines of her heading, as in the website's list. */
function Row({ host, first }: { host: AppFoundHost; first: boolean }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={labelOf(host)}
      onPress={() => open(host)}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.notice : undefined, borderColor: colors.line, borderTopWidth: first ? 0 : StyleSheet.hairlineWidth }]}
    >
      <Photo photoId={host.photoId} name={host.name} small />
      <View style={styles.words}>
        <Text style={[styles.rowName, { color: colors.text }]} numberOfLines={1}>
          {host.heading.main}
        </Text>
        {host.heading.below ? (
          <Text style={[styles.small, { color: colors.soft }]} numberOfLines={1}>
            {host.heading.below}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/** A host after "Search" was pressed: everything the search says about her. */
function Card({ host }: { host: AppFoundHost }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={labelOf(host)}
      onPress={() => open(host)}
      style={({ pressed }) => [styles.card, { backgroundColor: pressed ? colors.notice : colors.surface, borderColor: colors.line }]}
    >
      <View style={styles.top}>
        <Photo photoId={host.photoId} name={host.name} small />
        <View style={styles.words}>
          {/* Her confirmed account is the big line; the name she typed sits below it (plans/62-stand-in-hosts.md, decision 28). */}
          <Text style={[styles.name, { color: colors.text }]}>{host.heading.main}</Text>
          {host.heading.below ? <Text style={[styles.small, { color: colors.soft }]}>{host.heading.below}</Text> : null}
        </View>
      </View>
      <Text style={[styles.small, { color: colors.text }]}>
        {ratingWords(host.rating, "New on Connect")} · {host.price}
      </Text>
      {host.languages.length > 0 ? <Text style={[styles.small, { color: colors.text }]}>Languages: {host.languages.join(", ")}</Text> : null}
      {host.socials.length > 0 ? <Text style={[styles.small, { color: colors.soft }]}>{host.socials.map((social) => `${social.label}: @${social.name}`).join(" · ")} (confirmed)</Text> : null}
      {host.about ? (
        <Text style={[styles.small, { color: colors.soft }]} numberOfLines={4}>
          {host.about}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  rows: { borderWidth: 1, borderRadius: 12, overflow: "hidden" },
  row: { flexDirection: "row", gap: 12, alignItems: "center", paddingVertical: 8, paddingHorizontal: 12 },
  rowName: { fontSize: type.body, fontWeight: "700", lineHeight: 22 },
  card: { borderWidth: 1, borderRadius: 24, padding: 20, gap: 6 },
  top: { flexDirection: "row", gap: 12, alignItems: "center" },
  words: { flex: 1 },
  name: { fontSize: 18, fontWeight: "700", lineHeight: 24 },
  small: { fontSize: type.small, lineHeight: 20 },
});
