import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Keyboard, Pressable, StyleSheet, Text, View } from "react-native";
import type { AppExploreHost, AppFoundHost, AppHeading, AppSearch } from "../../../src/lib/app-door/types";
import { cardLanguages } from "../../../src/lib/home/host-card-words";
import { ask, unreachable } from "@/lib/api";
import { ratingWords } from "@/lib/home-rules";
import { useLanguage, useWords } from "@/lib/language";
import { isSearch } from "@/lib/host-rules";
import { BackLink, Button, Field, Heading, Notice, Page, Title, Words } from "@/ui/pieces";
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
 *
 * While nothing is typed, up to six "Hosts to explore" stand under the box (plans/75-easier-to-use.md, part 7). Which
 * hosts, and who is available now, are the server's. They are asked for each time the empty screen comes in front,
 * also when the app comes back from the background; they go at the first letter typed, and are asked for again when
 * the box is emptied.
 *
 * The screen's own words (its name, the box, the button) are said in the language in effect (plans/171, part 2,
 * piece 2b); the server's sentences come in the same language.
 */
export function Search({ onBack }: { onBack?: () => void }) {
  // What a search found is the server's sentences in the language of that moment ("$25.00 per 15 minutes",
  // "Showing the 20 best matches"). When the language changes the screen starts anew, so nothing of the old one stays.
  return <SearchIn key={useLanguage()} onBack={onBack} />;
}

function SearchIn({ onBack }: { onBack?: () => void }) {
  const colors = useColors();
  const said = useWords("search");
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

  /**
   * "Hosts to explore", as just read. It is only kept while it is on the screen: it goes when a letter is typed, when
   * another screen comes in front and when the app goes to the background, and it is read anew when the empty Search
   * screen is in front again. So a host who was hidden, paused or blocked in the meantime is never shown from an
   * old list, and "Available now" is never old. Nothing either when the reading failed.
   */
  const [explore, setExplore] = useState<AppSearch["explore"]>(null);
  const empty = typed === "";
  useFocusEffect(
    useCallback(() => {
      if (!empty) return;
      let shown = true;
      const read = () =>
        void ask<AppSearch>("/api/app/search?q=").then((answer) => {
          if (shown) setExplore(answer.ok && isSearch(answer.data) ? (answer.data.explore ?? null) : null);
        });
      read();
      const listener = AppState.addEventListener("change", (state) => {
        if (state === "active") read();
        else if (state === "background") setExplore(null);
      });
      return () => {
        shown = false;
        listener.remove();
        setExplore(null);
      };
    }, [empty]),
  );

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
    else setProblem(answer.ok ? unreachable() : answer.message);
  }

  return (
    <Page>
      {onBack ? <BackLink onBack={onBack} /> : null}
      <Title>{said.title}</Title>
      <Field label={said.appLabel} value={typed} onChangeText={onType} autoCapitalize="none" autoCorrect={false} maxLength={50} returnKeyType="search" onSubmitEditing={() => void search(typed, true)} />
      <Button label={said.button} busy={busy} disabled={!typed.trim()} onPress={() => void search(typed, true)} />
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
      {typed === "" && explore && explore.hosts.length > 0 ? (
        <>
          <Heading>{explore.title}</Heading>
          {explore.hosts.map((host) => (
            <ShortCard key={host.handle} host={host} available={explore.available} />
          ))}
        </>
      ) : null}
    </Page>
  );
}

function open(host: { handle: string }) {
  Keyboard.dismiss();
  router.push({ pathname: "/h/[handle]", params: { handle: host.handle } });
}

const labelOf = (host: { heading: AppHeading }) => (host.heading.below ? `${host.heading.main}, ${host.heading.below}` : host.heading.main);

/**
 * A host while someone types: her photo and two lines, as in the website's list. What the typed words found
 * leads (the founder, 15 December 2026): for "@mayacooks" her account "YouTube @mayacooks" with her name below,
 * for "Maya" her name with her first account below. The server decides which (`matched`); an account always
 * comes with its network.
 */
function Row({ host, first }: { host: AppFoundHost; first: boolean }) {
  const colors = useColors();
  const lines = host.matched ?? host.heading;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={labelOf({ heading: lines })}
      onPress={() => open(host)}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.notice : undefined, borderColor: colors.line, borderTopWidth: first ? 0 : StyleSheet.hairlineWidth }]}
    >
      <Photo photoId={host.photoId} name={host.name} small />
      <View style={styles.words}>
        <Text style={[styles.rowName, { color: colors.text }]} numberOfLines={1}>
          {lines.main}
        </Text>
        {lines.below ? (
          <Text style={[styles.small, { color: colors.soft }]} numberOfLines={1}>
            {lines.below}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/** A host after "Search" was pressed: everything the search says about her. */
function Card({ host }: { host: AppFoundHost }) {
  const colors = useColors();
  // The small words many screens say alike (the countdown, "ago", a person's average), in the language in effect (plans/171, piece 2a).
  const small = useWords("small");
  const card = useWords("host-card");
  const language = useLanguage();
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
          {/* Her name is the big line; the account she proved first sits below it (the founder, 15 December 2026). */}
          <Text style={[styles.name, { color: colors.text }]}>{host.heading.main}</Text>
          {host.heading.below ? <Text style={[styles.small, { color: colors.soft }]}>{host.heading.below}</Text> : null}
        </View>
      </View>
      <Text style={[styles.small, { color: colors.text }]}>
        {host.rating ? `${ratingWords(small, host.rating, "", language)} · ` : ""}
        {host.price}
      </Text>
      {host.languages.length > 0 ? <Text style={[styles.small, { color: colors.text }]}>{cardLanguages(card, host.languages, language)}</Text> : null}
      {host.socials.length > 0 ? <Text style={[styles.small, { color: colors.soft }]}>{host.socials.map((social) => `${social.label}: @${social.name}`).join(" · ")}</Text> : null}
      {host.about ? (
        <Text style={[styles.small, { color: colors.soft }]} numberOfLines={4}>
          {host.about}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** A host to explore: the short form of the card, with "Available now" on it when that is so (plans/75, choice Z). */
function ShortCard({ host, available }: { host: AppExploreHost; available: string }) {
  const colors = useColors();
  // The small words many screens say alike (the countdown, "ago", a person's average), in the language in effect (plans/171, piece 2a).
  const small = useWords("small");
  const language = useLanguage();
  return (
    <Pressable
      accessibilityRole="link"
      // Read out whole, as it is seen: who she is, whether she is available now, her rating and her price.
      accessibilityLabel={[labelOf(host), host.availableNow ? available : null, ratingWords(small, host.rating, "", language), host.price].filter(Boolean).join(", ")}
      onPress={() => open(host)}
      style={({ pressed }) => [styles.card, { backgroundColor: pressed ? colors.notice : colors.surface, borderColor: colors.line }]}
    >
      <View style={styles.top}>
        <Photo photoId={host.photoId} name={host.name} small />
        <View style={styles.words}>
          <Text style={[styles.name, { color: colors.text }]}>{host.heading.main}</Text>
          {host.heading.below ? <Text style={[styles.small, { color: colors.soft }]}>{host.heading.below}</Text> : null}
        </View>
      </View>
      {host.availableNow ? (
        <Text style={[styles.small, { color: colors.text, fontWeight: "700" }]}>
          <Text style={{ color: colors.good }}>● </Text>
          {available}
        </Text>
      ) : null}
      <Text style={[styles.small, { color: colors.text }]}>
        {host.rating ? `${ratingWords(small, host.rating, "", language)} · ` : ""}
        {host.price}
      </Text>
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
