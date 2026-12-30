/**
 * The shared pieces every screen is made of, so that every screen looks the same
 * (plans/45-phone-apps/02-the-frame.md): a page, a card, a button, a field with its label and its
 * problem line, a box to tick, a link, a notice, "loading", and "something went wrong, try again".
 *
 * Each button and field has a name a screen reader can say, is at least 44 points tall, and its
 * text grows with the phone's text size.
 */
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View, type TextInputProps, type ViewProps } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useWords } from "@/lib/language";
import { partsOf } from "../../../src/lib/home/say";
import { useSigns } from "./signs";
import { shape, type, useColors } from "./theme";

/**
 * A whole screen: the warm page colour, safe from the phone's notch and bars, scrolling when it
 * is long. When the keyboard is up the page ends above it, so the field being typed in, and what
 * is under it, can be scrolled into sight. With `onRefresh`, pulling the page down asks again.
 */
export function Page({ title, children, refreshing, onRefresh, said, place, still, foot }: { title?: string; children: ReactNode; refreshing?: boolean; onRefresh?: () => void; /** What stays in sight at the bottom of the screen while the page moves under it: the one button of a long screen (plans/163-add-time-then-invite.md). */ foot?: ReactNode; /** The page does not scroll for now: something on it is being dragged. */ still?: boolean; /** What the page has to say at its top about a step just taken: when it changes to something, the page goes to its top, where that is. */ said?: string | null; /** A place further down the page that the screen asks for (a button that leads to a part of the page): how far down it begins. Each new one given brings the page there. */ place?: { y: number } | null }) {
  const colors = useColors();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  // Where the page stands, and a place it is asked to keep for a moment (`KeepsPlace` says why): while that
  // lasts, a jump towards the top that the person's finger did not make is taken back at once. A move further
  // down ends it: that is the phone bringing a field the person touched above the keyboard.
  const at = useRef(0);
  const held = useRef<{ y: number; until: number } | null>(null);
  // The person's own finger: moving the page now, or lifted with the page still gliding on.
  const finger = useRef({ down: false, gliding: false });
  const hold = useCallback(() => {
    // Only Android jumps. And a page the person is moving themselves is left to them.
    if (Platform.OS !== "android" || finger.current.down || finger.current.gliding) return;
    held.current = { y: at.current, until: Date.now() + HOLD_MS };
  }, []);
  const scrolled = (y: number) => {
    const keep = held.current;
    if (keep && Date.now() < keep.until && y <= keep.y + 2) {
      if (y < keep.y - 2) scroll.current?.scrollTo({ y: keep.y, animated: false });
      return;
    }
    held.current = null;
    at.current = y;
  };
  // The page's own moves below end a hold: they are meant.
  // A long page whose button is far down: what became of the press is said at the top, so the page goes there.
  useEffect(() => {
    if (!said) return;
    held.current = null;
    scroll.current?.scrollTo({ y: 0, animated: true });
  }, [said]);
  // A button that leads to a part of the page further down (plans/75-easier-to-use.md, part 1): the page goes there, a little above it.
  useEffect(() => {
    if (!place) return;
    held.current = null;
    scroll.current?.scrollTo({ y: Math.max(place.y - 12, 0), animated: true });
  }, [place]);
  // A piece asks the page to move further down by so much (`useKeepInSight`): that move is meant too.
  const nudge = useCallback((by: number) => {
    held.current = null;
    scroll.current?.scrollTo({ y: at.current + by, animated: true });
  }, []);
  // Counts up whenever the page has stopped moving, so a piece that needs to know whether it is on the screen can look.
  const [settled, setSettled] = useState(0);
  // Whether the page is on the move right now, under a finger or gliding on after it: a piece that counts how long
  // something was in sight stops counting meanwhile (plans/161-post-results.md, part 4).
  const [moving, setMoving] = useState(false);
  const onTheMove = () => setMoving(finger.current.down || finger.current.gliding);
  // Where the page's own window is on the screen: from under the title bar down to the bar of places at the bottom.
  const [view, setView] = useState({ top: 0, bottom: 0 });
  const frame = useRef<ComponentRef<typeof View>>(null);
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  // On an iPhone the page runs on behind the bar of places at the bottom (the phone lets it show through), so the
  // page's own measure can reach too far down. What is in sight ends at the bottom margin the phone gives this
  // screen, which inside one of the places already reaches up to the bar. (To be looked at on a real iPhone in part 20.)
  const lowest = screen.height - insets.bottom;
  const moved = () => {
    frame.current?.measureInWindow((_x, y, _width, height) => {
      const bottom = Math.min(y + height, lowest);
      setView((was) => (was.top === y && was.bottom === bottom ? was : { top: y, bottom }));
    });
    setSettled((count) => count + 1);
  };
  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.page }]} edges={["top", "left", "right"]}>
      <KeyboardAvoidingView style={styles.fill} behavior="padding">
        <View ref={frame} style={styles.fill} collapsable={false} onLayout={moved}>
        <ScrollView
          ref={scroll}
          contentContainerStyle={styles.page}
          keyboardShouldPersistTaps="handled"
          scrollEnabled={!still}
          onScroll={(event) => scrolled(event.nativeEvent.contentOffset.y)}
          scrollEventThrottle={32}
          // The person's own scrolling is never taken back.
          onScrollBeginDrag={() => {
            held.current = null;
            finger.current.down = true;
            onTheMove();
          }}
          onScrollEndDrag={() => {
            finger.current.down = false;
            onTheMove();
            moved();
          }}
          onMomentumScrollBegin={() => {
            finger.current.gliding = true;
            onTheMove();
          }}
          onMomentumScrollEnd={() => {
            finger.current.gliding = false;
            onTheMove();
            moved();
          }}
          onContentSizeChange={moved}
          // Pulling the page down asks the server again, on a page that has something to ask. Not while the page stands still for an edge that is held (Android).
          refreshControl={onRefresh ? <RefreshControl enabled={!still} refreshing={refreshing ?? false} onRefresh={onRefresh} tintColor={colors.accent} colors={[colors.accent]} /> : undefined}
        >
          <Settled.Provider value={{ settled, top: view.top, bottom: view.bottom, moving }}>
            <Hold.Provider value={hold}>
              <Nudge.Provider value={nudge}>
                {title ? <Title>{title}</Title> : null}
                {children}
              </Nudge.Provider>
            </Hold.Provider>
          </Settled.Provider>
        </ScrollView>
        </View>
        {foot ? <View style={[styles.foot, { backgroundColor: colors.page, borderTopColor: colors.edge, paddingBottom: Math.max(insets.bottom, 12) }]}>{foot}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const Settled = createContext({ settled: 0, top: 0, bottom: 0, moving: false });

/** How long a page keeps its place after `KeepsPlace` asked it to. */
const HOLD_MS = 800;
const Hold = createContext<() => void>(() => undefined);
/**
 * Put around a piece that would move the page when it appears: the page then stays where it is for a moment.
 * Stripe's card field is such a piece. On Android it takes the focus the moment it appears, before it has a
 * place on the page, and the page jumped to its very top (found on the Android walk of plan 122).
 */
export function KeepsPlace({ children }: { children: ReactNode }) {
  const hold = useContext(Hold);
  useLayoutEffect(() => {
    hold();
  }, [hold]);
  return <>{children}</>;
}
/**
 * For a piece that must know whether it is in sight: `settled` changes each time the page has come
 * to rest after moving or growing (the moment to look), and `top` and `bottom` say where on the
 * screen the page's own window is (what lies under the bar of places at the bottom is not in sight). `moving`: the
 * page is on the move right now, under a finger or gliding on after it.
 */
export function usePageView(): { settled: number; top: number; bottom: number; moving: boolean } {
  return useContext(Settled);
}

const Nudge = createContext<(by: number) => void>(() => undefined);
/**
 * Keeps a whole piece in sight while the person types in it. The phone itself only brings the line being typed in
 * above the keyboard, so a button under that line stayed hidden behind the keyboard (found on the iPhone walk of
 * plans/144, part 4: "Post" under the line a host writes in). While `on`, each time the keyboard has come up or
 * `mark` has changed (the piece grew), the page moves up by as much as the piece's lower edge lies out of sight.
 */
export function useKeepInSight(piece: RefObject<ComponentRef<typeof View> | null>, on: boolean, mark: string): void {
  const { bottom } = usePageView();
  const nudge = useContext(Nudge);
  useEffect(() => {
    if (!on || bottom === 0) return;
    // A moment later: the phone's own move towards the line has ended by then.
    const timer = setTimeout(() => {
      piece.current?.measureInWindow((_x, y, _width, height) => {
        const hidden = y + height + 12 - bottom;
        if (hidden > 0) nudge(hidden);
      });
    }, 250);
    return () => clearTimeout(timer);
  }, [piece, on, mark, bottom, nudge]);
}

/**
 * A screen's title. It grows with the phone's text size to one and a half times, and no further: at an iPhone's
 * largest sizes a title broke inside its words ("Messa-ges"). Ordinary words grow all the way (plans/61-walk-findings.md).
 */
export function Title({ children, centred = false }: { children: ReactNode; /** In the middle of the screen: only "My page is ready:", over her page's address. */ centred?: boolean }) {
  const colors = useColors();
  return (
    <Text accessibilityRole="header" maxFontSizeMultiplier={1.5} style={[styles.title, centred && styles.centred, { color: colors.text }]}>
      {children}
    </Text>
  );
}

export function Heading({ children }: { children: ReactNode }) {
  const colors = useColors();
  return (
    <Text accessibilityRole="header" maxFontSizeMultiplier={1.8} style={[styles.heading, { color: colors.text }]}>
      {children}
    </Text>
  );
}

/** Ordinary words. `soft` for hints and captions. */
export function Words({ children, soft = false }: { children: ReactNode; soft?: boolean }) {
  const colors = useColors();
  // A sentence the server sends empty is not drawn at all: no blank line stands in its place.
  if (children === "" || children === null || children === undefined || children === false) return null;
  return <Text style={[styles.words, { color: soft ? colors.soft : colors.text }]}>{children}</Text>;
}

export function Card({ children, onLayout, tight = false }: { children: ReactNode; /** For a screen that needs to know where on the page the card begins. */ onLayout?: ViewProps["onLayout"]; /** Less room around and between its lines, for a card that must sit close under what is above it. */ tight?: boolean }) {
  const colors = useColors();
  return (
    <View onLayout={onLayout} style={[styles.card, tight ? styles.cardTight : null, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      {children}
    </View>
  );
}

type ButtonKind = "main" | "plain" | "danger" | "good";

/**
 * A button. "main" is the one thing to do on a screen; "plain" is everything else; "good" is the green of
 * the button under step 2 of "Getting started" (the founder, 25 December 2026), as on the website; "danger" is
 * for what cannot be undone. While `busy` it cannot be pressed again and says so. `says` is what a screen reader
 * reads in place of the label, where two buttons on a screen carry the same word.
 */
export function Button({ label, onPress, kind = "main", busy = false, disabled = false, says }: { label: string; onPress: () => void; kind?: ButtonKind; busy?: boolean; disabled?: boolean; says?: string }) {
  const colors = useColors();
  const off = busy || disabled;
  const fill = kind === "main" ? colors.accent : kind === "good" ? colors.good : colors.surface;
  const pressedFill = kind === "main" ? colors.accentDeep : kind === "good" ? colors.goodDeep : colors.notice;
  const ink = kind === "main" || kind === "good" ? colors.onAccent : kind === "danger" ? colors.danger : colors.text;
  const edge = kind === "main" ? colors.accent : kind === "good" ? colors.good : kind === "danger" ? colors.danger : colors.edge;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={says ?? label}
      accessibilityState={{ disabled: off, busy }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor: pressed ? pressedFill : fill, borderColor: edge, opacity: off ? 0.6 : 1 }]}
    >
      {busy ? <ActivityIndicator color={ink} /> : <Text style={[styles.buttonLabel, { color: ink }]}>{label}</Text>}
    </Pressable>
  );
}

/**
 * A field with its label above it and, when something is wrong with what was typed, the reason below it.
 * A field that hides what is typed (a password) has "Show" at its right edge (plans/112-sign-up-on-one-page.md):
 * the letters can be looked at before they are sent, which is why no screen asks for a password twice.
 */
export function Field({ label, problem, end, start, ...input }: { label: string; problem?: string; /** One short word inside the field, at its end, about what is typed ("Free", "Taken"): green for good, red for not. Not for a field with "Show". */ end?: { words: string; tone: "good" | "danger" }; /** A money's mark inside the field, before the number that is typed: "$", "A$". On the left in every language, as an amount is written. */ start?: string } & TextInputProps) {
  const colors = useColors();
  const hides = Boolean(input.secureTextEntry);
  const [shown, setShown] = useState(false);
  // The room kept for "Show" is the button's own width: the word is short in English and long in Hungarian.
  const [room, setRoom] = useState(84);
  // The room kept for the word at the field's end is the word's own width.
  const [endRoom, setEndRoom] = useState(0);
  const ends = !hides && end !== undefined && end.words !== "";
  // The room kept for the mark before the number is the mark's own width.
  const [startRoom, setStartRoom] = useState(0);
  const starts = start !== undefined && start !== "";
  const words = useWords("sign-in");
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      <View>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.soft}
          // A field for several lines is taller, and its words start at the top. One with "Show" keeps room for it at its end (the right; in Arabic the left).
          style={[styles.input, input.multiline ? styles.inputTall : null, hides ? { paddingEnd: room } : ends && endRoom ? { paddingEnd: endRoom } : null, starts ? { paddingLeft: startRoom || 30, textAlign: "left" } : null, { backgroundColor: colors.surface, borderColor: problem ? colors.danger : colors.edge, color: colors.text }]}
          {...input}
          secureTextEntry={hides && !shown}
        />
        {hides ? (
          <Pressable accessibilityRole="button" accessibilityLabel={shown ? words.hidePassword : words.showPassword} onPress={() => setShown((now) => !now)} onLayout={(event) => setRoom(Math.max(84, Math.ceil(event.nativeEvent.layout.width) + 4))} style={styles.peek}>
            {/* The word grows with the phone's text size only as far as the room kept for it in the field. */}
            <Text maxFontSizeMultiplier={1.3} style={[styles.peekWords, { color: colors.soft }]}>
              {shown ? words.hide : words.show}
            </Text>
          </Pressable>
        ) : null}
        {starts ? (
          // A screen reader does not read it: the field's label names the money.
          <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" onLayout={(event) => setStartRoom(Math.ceil(event.nativeEvent.layout.width) + 6)} style={styles.fieldStart}>
            <Text maxFontSizeMultiplier={1.3} style={[styles.startWords, { color: colors.soft }]}>
              {start}
            </Text>
          </View>
        ) : null}
        {ends ? (
          <View pointerEvents="none" onLayout={(event) => setEndRoom(Math.ceil(event.nativeEvent.layout.width) + 4)} style={styles.fieldEnd}>
            {/* Android reads it out when it comes or changes (an iPhone does not: the screen that sets the word says it there). It grows with the phone's text size only as far as the room kept for it. */}
            <Text accessibilityLiveRegion="polite" maxFontSizeMultiplier={1.3} style={[styles.peekWords, { color: end.tone === "good" ? colors.good : colors.danger }]}>
              {end.words}
            </Text>
          </View>
        ) : null}
      </View>
      {problem ? (
        <Text accessibilityRole="alert" style={[styles.problem, { color: colors.danger }]}>
          {problem}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * One choice of several whose sentence holds a number she can change: "For [3] weeks" (the founder, 29 December
 * 2026: the number stands inside the sentence, with no field and label of its own under it). The round mark and
 * the words on both sides choose it, and so does going into the number (a finished press, or a screen reader's
 * double tap; a finger that only starts a scroll there chooses nothing) or a digit typed there. A screen reader
 * hears the whole sentence as the choice, and the field by its own name.
 */
export function TickNumber({ before, after, said, numberLabel, checked, onChoose, value, onChangeText, onBlur, maxLength }: { /** The words before the number and after it; either may be empty. */ before: string; after: string; /** The whole sentence with the number in it, for a screen reader. */ said: string; /** The field's name for a screen reader. */ numberLabel: string; checked: boolean; onChoose: () => void; value: string; onChangeText: (typed: string) => void; onBlur: () => void; maxLength: number }) {
  const colors = useColors();
  return (
    <View style={styles.tickNumber}>
      <Pressable accessibilityRole="radio" accessibilityLabel={said} accessibilityState={{ checked }} onPress={onChoose} style={styles.tickNumberLead}>
        <View style={[styles.tickBox, styles.radioBox, styles.tickNumberBox, { borderColor: checked ? colors.accent : colors.edge, backgroundColor: colors.surface }]}>{checked ? <View style={[styles.radioDot, { backgroundColor: colors.accent }]} /> : null}</View>
        {before.trim() ? <Text style={[styles.words, { color: colors.text }]}>{before.trim()}</Text> : null}
      </Pressable>
      <TextInput accessibilityLabel={numberLabel} keyboardType="number-pad" maxLength={maxLength} selectTextOnFocus value={value} onFocus={onChoose} onChangeText={onChangeText} onBlur={onBlur} style={[styles.input, styles.tickNumberInput, { backgroundColor: colors.surface, borderColor: colors.edge, color: colors.text }]} />
      {after.trim() ? (
        // (Not said again: the round mark's name is the whole sentence.)
        <Pressable accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" onPress={onChoose} style={styles.tickNumberTail}>
          <Text style={[styles.words, { color: colors.text }]}>{after.trim()}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** A box to tick, with its words beside it. The whole row can be touched. */
export function Tick({ label, checked, onChange, children, radio = false }: { label: string; checked: boolean; onChange: (checked: boolean) => void; children?: ReactNode; /** One choice of several, of which exactly one is chosen: drawn round with a dot, and said as a radio button. Pressing the chosen one leaves it chosen. */ radio?: boolean }) {
  const colors = useColors();
  if (radio) {
    return (
      <Pressable accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked }} onPress={() => onChange(true)} style={styles.tick}>
        <View style={[styles.tickBox, styles.radioBox, { borderColor: checked ? colors.accent : colors.edge, backgroundColor: colors.surface }]}>{checked ? <View style={[styles.radioDot, { backgroundColor: colors.accent }]} /> : null}</View>
        <Text style={[styles.words, styles.tickWords, { color: colors.text }]}>{children ?? label}</Text>
      </Pressable>
    );
  }
  return (
    <Pressable accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked }} onPress={() => onChange(!checked)} style={styles.tick}>
      <View style={[styles.tickBox, { borderColor: checked ? colors.accent : colors.edge, backgroundColor: checked ? colors.accent : colors.surface }]}>
        {/* The box has one size, so its tick has one too: at the phone's largest text it would spill out of the box. */}
        {checked ? (
          <Text allowFontScaling={false} style={[styles.tickMark, { color: colors.onAccent }]}>
            ✓
          </Text>
        ) : null}
      </View>
      <Text style={[styles.words, styles.tickWords, { color: colors.text }]}>{children ?? label}</Text>
    </Pressable>
  );
}

/** Words that lead somewhere when touched: another screen, or a page of the website. */
export function TextLink({ label, onPress, name, soft = false, address = false }: { label: string; onPress: () => void; /** What a screen reader says, where the words shown are too short to tell two links apart ("Change"). */ name?: string; /** Small and grey: a way past a screen that should not stand out ("Skip"). */ soft?: boolean; /** Her page's address on "My page is ready:": blue, in the middle of the screen. */ address?: boolean }) {
  const colors = useColors();
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={name ?? label} onPress={onPress} style={[styles.link, address && styles.linkCentred]} hitSlop={4}>
      <Text style={soft ? [styles.softLink, { color: colors.soft }] : [styles.words, styles.linkWords, address && styles.centred, { color: address ? colors.address : colors.accent }]}>{label}</Text>
    </Pressable>
  );
}

/**
 * A step that takes something away ("Unlink" beside a connected account, "Remove" under a photo), as small
 * underlined words in place of a button: there for whoever looks for it, without inviting a press. The screen
 * asks before it is done. The words are small, the place a finger can touch is not (`shape.touch` high, and wider
 * than the words). `says` is what a screen reader reads, where two on a screen carry the same word.
 */
export function QuietLink({ label, onPress, busy = false, disabled = false, says }: { label: string; onPress: () => void; busy?: boolean; disabled?: boolean; says?: string }) {
  const colors = useColors();
  const off = busy || disabled;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={says ?? label}
      accessibilityState={{ disabled: off, busy }}
      disabled={off}
      onPress={onPress}
      hitSlop={{ left: 12, right: 12 }}
      style={({ pressed }) => [styles.link, { opacity: off || pressed ? 0.6 : 1 }]}
    >
      {busy ? <ActivityIndicator color={colors.soft} /> : <Text style={[styles.quietWords, { color: colors.soft }]}>{label}</Text>}
    </Pressable>
  );
}

/**
 * The way back, at the top of a screen that was opened from another: to where the person came
 * from, or to the front page when the screen was opened by a link from outside.
 */
export function BackLink({ onBack }: { onBack: () => void }) {
  const colors = useColors();
  // Its sign points back along the reading: in Arabic to the right, at the right of the word (plans/171, part 6, rule 3).
  const signs = useSigns();
  const { back } = useWords("app");
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={back} onPress={onBack} style={styles.back} hitSlop={4}>
      <Text style={[styles.words, { color: colors.accent, fontWeight: "600" }]}>{signs.back} {back}</Text>
    </Pressable>
  );
}

/**
 * One paragraph with links inside the line (plans/171): plain stretches of words, and stretches that are a
 * link, in the order they are read. A sentence is drawn this way where its links cannot be cut out and put
 * under it, because in another language they stand in another place.
 */
export function LinkedWords({ parts, soft = false }: { parts: readonly (string | { label: string; onPress: () => void })[]; soft?: boolean }) {
  const colors = useColors();
  if (parts.length === 0) return null;
  return (
    <Text style={[styles.words, { color: soft ? colors.soft : colors.text }]}>
      {parts.map((part, at) =>
        typeof part === "string" ? (
          part
        ) : (
          // The two unseen letters keep the link's own direction (Unicode's "isolate"): in a sentence written from
          // the right, two English names with only a comma between them would otherwise swap places.
          <Text key={at} accessibilityRole="link" onPress={part.onPress} style={[styles.linkWords, { color: colors.accent }]}>
            {`\u2068${part.label}\u2069`}
          </Text>
        ),
      )}
    </Text>
  );
}

/**
 * A sentence of a word list with marked stretches in it, each mark a link inside the line:
 * "See our <privacy>Privacy Policy</privacy>.". `links` says, for each mark's name, what pressing it does.
 * A mark that `links` does not name is drawn as plain words.
 */
export function MarkedWords({ sentence, links, soft = false }: { sentence: string; links: Record<string, () => void>; soft?: boolean }) {
  return <LinkedWords parts={linkedParts(sentence, links)} soft={soft} />;
}

/** The same sentence as the parts of a paragraph, for one that holds more than this sentence. */
export function linkedParts(sentence: string, links: Record<string, () => void>) {
  return partsOf(sentence).map((part) => (typeof part === "string" ? part : Object.hasOwn(links, part.mark) ? { label: part.text, onPress: links[part.mark] } : part.text));
}

/** Something the person should know: a result, a rule, what happens next. */
export function Notice({ children }: { children: ReactNode }) {
  const colors = useColors();
  return (
    <View accessibilityRole="alert" style={[styles.notice, { backgroundColor: colors.notice, borderColor: colors.noticeLine }]}>
      <Text style={[styles.words, { color: colors.text }]}>{children}</Text>
    </View>
  );
}

/** Shown while the app is waiting for the server. */
export function Loading({ words }: { words?: string }) {
  const colors = useColors();
  const { oneMoment } = useWords("app");
  const said = words ?? oneMoment;
  return (
    <View style={styles.centre} accessibilityRole="progressbar" accessibilityLabel={said}>
      <ActivityIndicator size="large" color={colors.accent} />
      <Text style={[styles.words, { color: colors.soft }]}>{said}</Text>
    </View>
  );
}

/**
 * Something went wrong: what the server said (or that it could not be reached), and a way to try again. On a screen
 * that was opened from another, also the way back (`onBack`): "Try again" cannot help while the answer stays "no",
 * and an iPhone has no back button of its own (plans/61-walk-findings.md). `more`: one more line under the sentence.
 */
export function Problem({ words, more, also, onRetry, onBack }: { words: string; more?: string; /** The one thing to do about it, where there is one (opening the store's page). */ also?: { label: string; onPress: () => void }; onRetry?: () => void; onBack?: () => void }) {
  const colors = useColors();
  const app = useWords("app");
  return (
    <View style={styles.centre}>
      <Text accessibilityRole="alert" style={[styles.words, styles.centred, { color: colors.text }]}>
        {words}
      </Text>
      {more ? <Text style={[styles.words, styles.centred, { color: colors.soft }]}>{more}</Text> : null}
      {also ? <Button label={also.label} onPress={also.onPress} /> : null}
      {onRetry ? <Button label={app.tryAgain} onPress={onRetry} kind="plain" /> : null}
      {onBack ? <Button label={app.back} onPress={onBack} kind="plain" /> : null}
    </View>
  );
}

/**
 * The screen for something that is not there, or is not this person's: "Not found", the screen's own line under
 * it, and "Back" (plans/171, part 4, piece 4a). The two lines every such screen shares are said here, in the
 * language in effect, each from where it stands once: "Not found" is the heading of a call that is not there (the
 * area "call"), and "Back" one of the app's own small words (the area "app"). `words`: the line under the heading,
 * which each screen says for itself.
 */
export function NotFound({ words, onBack }: { words: string; onBack: () => void }) {
  const { notFoundTitle } = useWords("call");
  const { back } = useWords("app");
  return (
    <Page title={notFoundTitle}>
      <Words soft>{words}</Words>
      <Button label={back} kind="plain" onPress={onBack} />
    </Page>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { padding: shape.gap, gap: shape.gap, paddingBottom: 48 },
  foot: { paddingHorizontal: shape.gap, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  title: { fontSize: type.title, fontWeight: "700", letterSpacing: -0.3, lineHeight: 32 },
  heading: { fontSize: type.heading, fontWeight: "700", lineHeight: 28 },
  words: { fontSize: type.body, lineHeight: 26 },
  centred: { textAlign: "center" },
  card: { borderWidth: 1, borderRadius: shape.card, padding: shape.pad, gap: 12 },
  cardTight: { padding: shape.gap, gap: 8 },
  button: { minHeight: shape.touch, minWidth: shape.touch, borderWidth: 1, borderRadius: shape.pill, paddingVertical: 12, paddingHorizontal: 24, alignItems: "center", justifyContent: "center" },
  buttonLabel: { fontSize: type.body, fontWeight: "700" },
  field: { gap: 6 },
  inputTall: { minHeight: 104, textAlignVertical: "top" },
  label: { fontSize: type.body, fontWeight: "600" },
  input: { minHeight: shape.touch, borderWidth: 1, borderRadius: shape.field, paddingVertical: 10, paddingHorizontal: 14, fontSize: type.body },
  // As tall as the field and at least as wide as a finger needs.
  peek: { position: "absolute", top: 0, end: 0, bottom: 0, minWidth: shape.touch, paddingHorizontal: 14, justifyContent: "center", alignItems: "center" },
  peekWords: { fontSize: type.small, fontWeight: "600" },
  fieldStart: { position: "absolute", top: 0, left: 0, bottom: 0, paddingLeft: 14, justifyContent: "center", alignItems: "center" },
  startWords: { fontSize: type.body },
  fieldEnd: { position: "absolute", top: 0, end: 0, bottom: 0, paddingHorizontal: 14, justifyContent: "center", alignItems: "center" },
  problem: { fontSize: type.small, lineHeight: 20 },
  notice: { borderWidth: 1, borderRadius: shape.field, padding: 12 },
  tick: { flexDirection: "row", alignItems: "flex-start", gap: 12, minHeight: shape.touch, paddingVertical: 6 },
  tickBox: { width: 28, height: 28, borderWidth: 2, borderRadius: 8, alignItems: "center", justifyContent: "center", marginTop: 2 },
  tickMark: { fontSize: 18, fontWeight: "800", lineHeight: 22 },
  radioBox: { borderRadius: 14 },
  radioDot: { width: 14, height: 14, borderRadius: 7 },
  tickWords: { flex: 1 },
  // "For [3] weeks": one row, in the middle of its height; at the phone's largest text the words after the number go to the next line.
  tickNumber: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8, minHeight: shape.touch, paddingVertical: 6 },
  tickNumberLead: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: shape.touch },
  tickNumberBox: { marginTop: 0 },
  tickNumberInput: { minWidth: 64, textAlign: "center", paddingHorizontal: 10 },
  tickNumberTail: { minHeight: shape.touch, justifyContent: "center" },
  link: { minHeight: shape.touch, justifyContent: "center", alignSelf: "flex-start" },
  linkCentred: { alignSelf: "center" },
  back: { minHeight: shape.touch, justifyContent: "center", alignSelf: "flex-start", marginBottom: -8 },
  linkWords: { textDecorationLine: "underline", fontWeight: "600" },
  softLink: { fontSize: type.small, lineHeight: 22, textDecorationLine: "underline" },
  quietWords: { fontSize: type.small, lineHeight: 20, textDecorationLine: "underline" },
  centre: { flex: 1, alignItems: "center", justifyContent: "center", gap: shape.gap, padding: shape.pad },
});
