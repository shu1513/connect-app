import { router, useFocusEffect, useLocalSearchParams, usePreventRemove } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { askAt } from "@/ui/ask-box";
import type { AppCalendar, AppCalendarCut, AppKeepCard, AppNumberChoice } from "../../../../src/lib/app-door/types";
import { ask, unreachable } from "@/lib/api";
import { guidedAfter, guidedEnd, isHosting } from "@/lib/hosting-rules";
import { isChanged, setOf, startDraft, type Draft, type HoursToSave } from "../../../../src/lib/home/hours-draft";
import { HoursGrid } from "@/hosting/hours-grid";
import { KeepWeek } from "@/hosting/keep-week";
import { sentenceLanguage } from "../../../../src/lib/home/day-names";
import { HOURS_WORDS } from "../../../../src/lib/home/hours-words";
import { ENGLISH, type Language } from "../../../../src/lib/home/languages";
import { lengthSaid } from "../../../../src/lib/home/length-words";
import { say } from "../../../../src/lib/home/say";
import { choicesOf, choicesWithLengths, cutBody, datesBody, doneOf, hoursStamp, isCalendar, keepCardOf, lengthOf, lengthPriceWords, lengthRowsOf, minutesTyped, savedHoursOf, startNotes, startPicks, wordsOf, type ChoicesForm, type Pick } from "@/lib/calendar-rules";
import { useLanguage, useWords } from "@/lib/language";
import { useOpening } from "@/lib/opening";
import { Asker } from "@/requests/asker";
import { zoneShown } from "@/lib/where-rules";
import { BackLink, Button, Card, Field, Heading, Loading, Notice, Page, Problem, TextLink, Tick, Title, Words } from "@/ui/pieces";
import { WhenField } from "@/ui/when";
import { ZoneList } from "@/ui/zone-list";
import { shape, type, useColors } from "@/ui/theme";

// What this screen says by itself is the area "hours" in the phone's language (plans/171, part 3, piece 3l); every
// other sentence of her hours and choices is the server's, which answers in that language.

/**
 * The name a screen reader says for the link that changes a choice, with the choice's label in brackets. English has
 * always written the label in small letters there ("Change (calendar time zone)"), and still does, also while the
 * sentence waits for its translation; a translated sentence keeps the label as it is written, because its capitals
 * may belong to it (a German noun has one).
 */
const changeNamed = (said: string, label: string, language: Language) => say(said, { what: sentenceLanguage(said, HOURS_WORDS.app.changeNamed, language) === ENGLISH ? label.toLowerCase() : label }, language);

/**
 * One value chosen from a list the server sent: what is chosen now, and the list on demand. While a step is on its
 * way (`disabled`), a list that was already open is not shown: a choice made then would be lost when the step ends.
 */
function Chooser({ label, choices, value, open, onToggle, onPick, disabled }: { label: string; choices: readonly AppNumberChoice[]; value: number; open: boolean; onToggle: () => void; onPick: (value: number) => void; disabled: boolean }) {
  const language = useLanguage();
  const mine = useWords("hours").app;
  const app = useWords("app");
  return (
    <>
      <Words>{say(mine.chosen, { label, value: wordsOf(choices, value) }, language)}</Words>
      {disabled ? null : <TextLink label={open ? app.closeList : mine.change} name={open ? undefined : changeNamed(mine.changeNamed, label, language)} onPress={onToggle} />}
      {open && !disabled ? choices.map((one) => <Tick key={one.value} label={one.words} checked={one.value === value} onChange={() => onPick(one.value)} />) : null}
    </>
  );
}

/**
 * Her call lengths (plans/146-three-typed-call-lengths.md): one to three rows, each a box for the minutes with the
 * phone's number keyboard, the word "minutes" (plans/194, part 3), the price of such a call on the right as she
 * types, and a × that takes the row away;
 * "Add length" under them while there are fewer than the most. From an hour on, the length stands in words under its
 * box. Whether a number is a length is the server's to say when she saves: a number it would refuse shows no price.
 */
function LengthRows({ lengths, rows, onRows, disabled }: { lengths: AppCalendar["choices"]["lengths"]; rows: readonly string[]; onRows: (rows: string[]) => void; disabled: boolean }) {
  const colors = useColors();
  const language = useLanguage();
  const lengthsSaid = useWords("lengths");
  // The box that was just added takes the cursor.
  const [added, setAdded] = useState<number | null>(null);
  const price = lengths.pricePer15Cents ?? null;
  // "[15] minutes … $25.00": the word stands beside each box and no headings stand over the rows (plans/194, part 3).
  // A server from before that sends no such word: the two headings are drawn as they were.
  const word = lengths.minutesWord ?? null;
  return (
    <View style={lengthStyles.rows}>
      {word === null ? (
        <View style={lengthStyles.row}>
          <Text style={[lengthStyles.small, lengthStyles.box, { color: colors.soft }]}>{lengths.minutesLabel}</Text>
          <Text style={[lengthStyles.small, lengthStyles.price, { color: colors.soft }]}>{price === null ? "" : lengths.priceLabel}</Text>
          <View style={lengthStyles.remove} />
        </View>
      ) : null}
      {rows.map((typed, index) => {
        const minutes = lengthOf(typed, lengths);
        return (
          <View key={index} style={lengthStyles.one}>
            <View style={lengthStyles.row}>
              <TextInput
                accessibilityLabel={lengths.minutesLabel}
                keyboardType="number-pad"
                inputMode="numeric"
                maxLength={3}
                editable={!disabled}
                autoFocus={added === index}
                value={typed}
                onChangeText={(next) => onRows(rows.map((row, at) => (at === index ? minutesTyped(next) : row)))}
                style={[lengthStyles.input, word === null ? lengthStyles.box : lengthStyles.shortBox, { backgroundColor: colors.surface, borderColor: colors.edge, color: colors.text }]}
              />
              {word === null ? (
                <Text style={[lengthStyles.body, lengthStyles.price, { color: colors.text }]}>{minutes !== null && price !== null ? lengthPriceWords(price, minutes, lengths.currency) : ""}</Text>
              ) : (
                // The word and the amount share the room between the box and the ×. Where both do not fit on one line
                // (a narrow phone, a long amount such as "CZK 2,400.00"), the amount goes under the word, whole.
                <View style={lengthStyles.wordAndPrice}>
                  {/* Not read out: the box is already read out as "Minutes". */}
                  <Text accessible={false} importantForAccessibility="no" style={[lengthStyles.body, { color: colors.text }]}>
                    {word}
                  </Text>
                  <Text style={[lengthStyles.body, lengthStyles.priceAtEnd, { color: colors.text }]}>{minutes !== null && price !== null ? lengthPriceWords(price, minutes, lengths.currency) : ""}</Text>
                </View>
              )}
              {rows.length > 1 && !disabled ? (
                <Pressable accessibilityRole="button" accessibilityLabel={lengths.remove} onPress={() => (Keyboard.dismiss(), setAdded(null), onRows(rows.filter((_, at) => at !== index)))} style={[lengthStyles.remove, lengthStyles.removeButton, { borderColor: colors.edge }]}>
                  <Text style={[lengthStyles.body, { color: colors.text }]}>×</Text>
                </Pressable>
              ) : (
                <View style={lengthStyles.remove} />
              )}
            </View>
            {minutes !== null && minutes >= 60 ? <Text style={[lengthStyles.small, { color: colors.soft }]}>{lengthSaid(lengthsSaid, minutes, language)}</Text> : null}
          </View>
        );
      })}
      {rows.length < (lengths.most ?? 0) && !disabled ? <TextLink label={`+ ${lengths.add}`} onPress={() => (setAdded(rows.length), onRows([...rows, ""]))} /> : null}
    </View>
  );
}

const lengthStyles = StyleSheet.create({
  rows: { gap: 8 },
  one: { gap: 2 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  box: { width: 104 },
  // With the word "minutes" beside it, the box is as wide as three digits need.
  shortBox: { width: 76 },
  wordAndPrice: { flex: 1, flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 12 },
  // (Pushed to the end of its line, also when it stands alone on the second one.)
  priceAtEnd: { marginStart: "auto" },
  input: { minHeight: shape.touch, borderWidth: 1, borderRadius: shape.field, paddingVertical: 10, paddingHorizontal: 14, fontSize: type.body },
  // ("right" is the end of the line here: a phone reads it the other way round by itself where the screen is read from the right.)
  price: { flex: 1, textAlign: "right" },
  remove: { width: shape.touch, height: shape.touch },
  removeButton: { borderWidth: 1, borderRadius: shape.field, alignItems: "center", justifyContent: "center" },
  small: { fontSize: type.small, lineHeight: 20 },
  body: { fontSize: type.body, lineHeight: 22 },
});

/**
 * A host's calendar (plans/45-phone-apps/15-a-hosts-hours.md): her hours and her
 * choices, as on the website's page "Available hours", on the same functions.
 *
 * Her hours are set on a calendar she paints on (plans/94-available-hours-calendar.md, part 3;
 * `hosting/hours-grid.tsx`), by the rules the website's calendar uses. Nothing she paints counts
 * until she presses Save: then all of it goes to the server as one set, and is saved together or
 * not at all. What she painted is kept here, so it is still there after the step for her members
 * and after the screen was read again; leaving the screen with changes that are not saved asks first.
 *
 * Every list of choices and every sentence of the server is the server's; every time is in the
 * calendar's own time zone, which the screen names, and no time is converted on the phone. A cut
 * in hours that would touch her members is not saved by the first press: the server answers with
 * what it would do, she chooses for each member, and her choices go back with the mark of what she
 * was shown.
 */
export default function HostCalendarScreen() {
  const { refresh: askOpening } = useOpening();
  const language = useLanguage();
  const mine = useWords("hours");
  const app = useWords("app");
  /** She came by "Add hours just for members" on her Membership screen (plans/123): what she adds on the calendar is for members only, until she saves. */
  const { members: cameForMembers, waiting: cameForWaiting, guided } = useLocalSearchParams<{ members?: string; waiting?: string; guided?: string }>();
  // Opened by "Continue" after a new profile (plans/181): once she has saved hours, "Continue" leads on to her accounts while her page lacks one, else back to the Hosting screen, where the button of step 3 stands.
  const goOn = useWords("sign-in").goOn;
  /** She came by her home page's line about the people who wait (plans/162, part 2): once, the calendar shows the most wanted hour she can still open, and the page goes there. */
  const [landing, setLanding] = useState(cameForWaiting === "1");
  const [ahead, setAhead] = useState(0);
  const [place, setPlace] = useState<{ y: number } | undefined>(undefined);
  const hoursAt = useRef<{ top: number | null; down: number | null }>({ top: null, down: null });
  /** The days her hours calendar showed last: "Back to calendar" from her members step opens it there again, where she took the hours off. */
  const [daysShown, setDaysShown] = useState<string | null>(null);
  const goThere = () => {
    const { top, down } = hoursAt.current;
    if (top === null || down === null) return;
    hoursAt.current.down = null;
    setPlace({ y: top + down });
  };
  const [openForMembers, setOpenForMembers] = useState(cameForMembers === "1");
  const [page, setPage] = useState<AppCalendar | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  /** Which step the sentence answers. For the part "A time for one person", far down a long screen, it is said beside the button, not at the top (plans/61-walk-findings.md). */
  const [saidFor, setSaidFor] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [pulling, setPulling] = useState(false);
  /** What she painted on the calendar of hours and has not saved, with the name of the saved hours it was painted on: once the server holds other hours, it is gone. */
  const [held, setHeld] = useState<{ stamp: string; draft: Draft; changed: boolean } | null>(null);
  /** What the part "A time for one person" says by itself, around what the server sends (plans/171, part 3, piece 3n): the area "kept-time", and two small words of the app's own (`app`). */
  const keptSaid = useWords("kept-time");
  /** A time kept for one person: who (the server's choice, as it came), when, and how long (null: the length the server starts with). */
  const [keeping, setKeeping] = useState<{ person: string | null; start: string; length: number | null }>({ person: null, start: "", length: null });
  /** The card of the person chosen there (plans/97): whose it is, and what the server said (null: nothing may be shown). Only the card of the person chosen now is ever drawn. */
  const [card, setCard] = useState<{ of: string; card: AppKeepCard["card"] } | null>(null);
  const cardAsked = useRef(0);
  /** Whose card was last asked for and may be on the screen: read where the state itself cannot be. */
  const cardOf = useRef<string | null>(null);
  /** Asks for one person's card. Only the answer to the question asked last is kept: an earlier one that comes late (also about the same person) would put back what a later one took away. */
  const askCard = useCallback(async (key: string) => {
    const asked = ++cardAsked.current;
    const answer = await ask<unknown>("/api/app/hosting/calendar/kept-about", { body: { person: key } });
    const got = answer.ok ? keepCardOf(answer.data) : undefined;
    if (got !== undefined && cardAsked.current === asked && cardOf.current === key) setCard({ of: key, card: got });
  }, []);
  /** Only what she changed in "My choices" and has not saved: everything else is always what the server last said. */
  const [changed, setChanged] = useState<Partial<ChoicesForm>>({});
  // Her call lengths as she is typing them; null while they stand as the server last said (plans/146-three-typed-call-lengths.md).
  const [typedLengths, setTypedLengths] = useState<string[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  /**
   * The step for a cut in hours: the set it is about, what the server said it does, and her choices so far. For the
   * step about dates she took off (plans/191, rule 2; `ask.kind` "dates"): `notes` is what she wrote to each
   * member she pauses, by membership, and `earlier` her choices in the step for a shorter week when that one came first (they go back with it).
   */
  const [cut, setCut] = useState<{ set: HoursToSave; ask: AppCalendarCut; picks: Record<string, Pick>; notes: Record<string, string>; earlier?: ReturnType<typeof cutBody> } | null>(null);
  /** What she wrote to members in the step for dates, kept across a Save that was refused: the step closes then, and comes back with her words. Emptied by a Save that went through. */
  const drafts = useRef<Record<string, string>>({});
  /** The reading that was started last: only its answer is put on the screen. */
  const newest = useRef<Promise<boolean> | null>(null);
  const working = useRef(false);

  /** Reads everything again. It says "true" only when the screen now shows what the server said. */
  const read = useCallback((): Promise<boolean> => {
    const once = async (): Promise<boolean> => {
      // (`members=1`: she came for hours for members only, so the tick for them is sent before she has offered a membership too, plans/193.)
      const answer = await ask<AppCalendar>(cameForMembers === "1" ? "/api/app/hosting/calendar?members=1" : "/api/app/hosting/calendar");
      // A newer reading was started meanwhile. This answer is not shown, and whether the screen is up to date is
      // what the newer reading says: if that one fails, this one has not succeeded either.
      if (newest.current !== mine) return newest.current ?? false;
      if (answer.ok && isCalendar(answer.data)) {
        setPage(answer.data);
        // (How far the server's clock is ahead of this phone's, for the numbers of the people who wait: measured at every reading, and kept here, so a step that takes the calendar off the screen does not turn the clock back.)
        setAhead(answer.data.grid.booking ? Date.parse(answer.data.grid.booking.now) - Date.now() : 0);
        // Someone who is no longer on her list is no longer chosen, and their card goes: back on the list later,
        // they are chosen, and asked about, anew. (A card that comes late for them is not shown: nobody is chosen.)
        const people = answer.data.kept.people;
        setKeeping((was) => (was.person === null || people.some((one) => one.key === was.person) ? was : { ...was, person: null }));
        setCard((was) => (was === null || people.some((one) => one.key === was.of) ? was : null));
        // The card of the person still chosen is asked for anew with the calendar: what it shows of them (their
        // photo, their connected accounts) is then never older than the screen around it.
        const still = cardOf.current;
        if (still !== null && people.some((one) => one.key === still)) void askCard(still);
        else cardOf.current = null;
        setProblem(null);
        return true;
      }
      setProblem(answer.ok ? unreachable() : answer.message);
      if (!answer.ok && answer.code !== "unreachable") void askOpening();
      return false;
    };
    const mine = once();
    newest.current = mine;
    return mine;
  }, [askOpening, askCard]);

  useFocusEffect(
    useCallback(() => {
      void read();
    }, [read]),
  );

  /**
   * She chose who the time is for: the card of that person is asked for (plans/97-keep-a-time-on-a-calendar.md,
   * part 2). It reads, and changes nothing. An answer that never came, or cannot be read, shows no card: the fields
   * work without it. Not asked of a server that sends no calendar for this part (an older one).
   */
  async function choosePerson(key: string, withCard: boolean) {
    setKeeping((was) => ({ ...was, person: key }));
    setOpen(null);
    setCard(null);
    cardAsked.current++;
    cardOf.current = withCard ? key : null;
    if (withCard) await askCard(key);
  }

  /**
   * One step: what it sends, the server's sentence about it, and everything read again. `onSettled` runs when the
   * step was done, and also when it is not known whether it was: what the screen then shows must be the server's.
   */
  async function step(key: string, name: string, body: unknown, onSettled?: () => void) {
    if (working.current) return;
    working.current = true;
    setBusy(key);
    setSaidFor(key);
    const answer = await ask<unknown>(`/api/app/hosting/calendar/${name}`, { body });
    const done = answer.ok ? doneOf(answer.data) : null;
    // An answer that cannot be read, or that never came, is "not known". A refusal is the server's own sentence.
    const refused = !answer.ok && answer.code !== "unreachable";
    const words = done && "said" in done ? done.said : refused ? answer.message : mine.app.notKnown;
    if (!refused) onSettled?.();
    if (refused && answer.code !== "not_valid") void askOpening();
    if (!(await read())) setPage(null);
    setSaid(words);
    working.current = false;
    setBusy(null);
  }

  /**
   * Save on the calendar of hours: everything she painted as one set, and from the step for her members her choices
   * with it. Saved: the screen is read again, and the calendar starts from what is saved. Answered with the step for
   * her members: nothing was saved, she is shown it, and what she painted stays. Refused: nothing was saved and what
   * she painted stays, with the server's sentence; a refusal of her choices closes the step, and Save shows it again
   * as things stand then. Not known: the screen is read again, and what the server holds decides.
   */
  async function saveSet(set: HoursToSave, choices?: ReturnType<typeof cutBody>, dateChoices?: ReturnType<typeof datesBody>) {
    if (working.current) return;
    working.current = true;
    setBusy(choices || dateChoices ? "cut" : "set");
    setSaidFor("set");
    if (dateChoices && cut) drafts.current = cut.notes;
    // (`datesStep`: this app knows the step for dates she took off, plans/191, rule 2. A server before it reads past both.)
    const answer = await ask<unknown>("/api/app/hosting/calendar/set", { body: { ...set, datesStep: true, ...(choices ? { cut: choices } : {}), ...(dateChoices ? { datesCut: dateChoices } : {}) } });
    const done = answer.ok ? doneOf(answer.data) : null;
    if (done && "ask" in done) {
      setCut({ set, ask: done.ask, picks: startPicks(done.ask), notes: { ...startNotes(done.ask), ...drafts.current }, earlier: done.ask.kind === "dates" ? choices : undefined });
      // (The landing from her home page is used up: coming back from this step must not move the page to that hour again.)
      setPlace(undefined);
      setSaid(null);
      working.current = false;
      setBusy(null);
      return;
    }
    const refused = !answer.ok && answer.code !== "unreachable";
    const words = done && "said" in done ? done.said : refused ? answer.message : mine.app.notKnown;
    if (refused && answer.code !== "not_valid") void askOpening();
    // Saved: nothing is held any more, also if the reading that follows fails (leaving must not ask about hours that are saved).
    if (done && "said" in done) {
      setHeld(null);
      drafts.current = {};
      // (Only now: after a save that failed, what she paints next is still for members.)
      setOpenForMembers(false);
    }
    setCut(null);
    if (!refused && !(await read())) setPage(null);
    setSaid(words);
    working.current = false;
    setBusy(null);
  }

  // Her hours as the server holds them, and what she painted on them. (Before the early answers below: leaving the screen asks about it.)
  const stamp = hoursStamp(page?.grid);
  const savedHours = page ? savedHoursOf(page.grid) : { weekly: [], dates: {} };
  const draft = held && held.stamp === stamp ? held.draft : startDraft(savedHours);
  // (When the screen could not be read again after a step, what she painted is still held: leaving asks then too.)
  const painted = page !== null ? isChanged(savedHours, draft) : held?.changed === true;
  // Someone who cannot see "Save changes" and "Cancel" appear is told that something is not saved: no sentence stands on the screen for it (the founder, 22 December 2026). Said here, once for what she painted: the step for her members takes the calendar off the screen and brings it back.
  // (The calendar's own two sentences, in the language in effect: plans/171, part 3, piece 3m.)
  const gridWords = useWords("hours-grid");
  const notSaved = gridWords.unsaved;
  useEffect(() => {
    if (painted) AccessibilityInfo.announceForAccessibility(notSaved);
  }, [painted, notSaved]);
  const [holding, setHolding] = useState(false);
  /** She painted something: the sentence about the last step no longer describes what she sees. */
  const paint = (next: Draft) => {
    if (busy) return;
    setSaid(null);
    setHeld({ stamp, draft: next, changed: isChanged(savedHours, next) });
  };
  // Leaving with hours that are not saved asks first: the link back, the phone's own way back, and a swipe.
  // ("Leave" drops what she painted and then goes where she was going: this router only lets a screen go once nothing is held back.)
  usePreventRemove(painted, ({ repeat }) =>
    askAt(notSaved, gridWords.leaveAsk, [
      { text: mine.app.stay, style: "cancel" },
      {
        text: mine.app.leave,
        style: "destructive",
        onPress: () => {
          setHeld(null);
          repeat();
        },
      },
    ]),
  );

  const back = () => (router.canGoBack() ? router.back() : router.replace("/hosting"));
  // "Continue" on the guided way: what her page still lacks is read at the press (this screen knows only her hours).
  // An answer that does not come keeps her here, told so, to press again; one that comes after she has left this
  // screen leads nowhere; a second press while the first is on its way does nothing (Astra's check). While it
  // waits the screen is busy, as during a save, so her hours cannot change under the answer (CodeRabbit).
  const leadTurn = useRef(0);
  const leadingNow = useRef(false);
  useFocusEffect(
    useCallback(
      () => () => {
        leadTurn.current += 1;
        leadingNow.current = false;
        setBusy((was) => (was === "lead" ? null : was));
      },
      [],
    ),
  );
  const leadOn = async () => {
    if (leadingNow.current || busy) return;
    leadingNow.current = true;
    const turn = ++leadTurn.current;
    setBusy("lead");
    const answer = await ask<unknown>("/api/app/hosting");
    if (turn !== leadTurn.current) return;
    leadingNow.current = false;
    setBusy(null);
    if (!answer.ok || !isHosting(answer.data)) return setProblem(answer.ok ? unreachable() : answer.message);
    const next = guidedAfter(answer.data);
    // Her hours are missing after all (taken away elsewhere since): the screen is read again, and she stays.
    if (next === "/hosting/calendar") return void read();
    if (next) router.replace({ pathname: next, params: { guided: "1" } });
    // Nothing is missing: "My page is ready:" where her page is open to everyone, the Hosting screen where not.
    // (Put on top of this screen, so that "Back" there shows her hours again.)
    else if (guidedEnd(answer.data) === "/hosting/live") router.push("/hosting/live");
    else router.dismissTo("/hosting");
  };
  if (!page) {
    return (
      <Page>
        <BackLink onBack={back} />
        <Title>{mine.title}</Title>
        {said ? <Notice>{said}</Notice> : null}
        {problem ? <Problem words={problem} onRetry={() => void read()} /> : <Loading />}
      </Page>
    );
  }

  const off_ = Boolean(busy) || page.paused !== null;
  const { hours, choices } = page;
  const tick = hours.membersTick;
  const toggle = (key: string) => setOpen(open === key ? null : key);

  if (cut) {
    const { ask: shown, picks } = cut;
    const dates = shown.kind === "dates";
    // "Back to calendar" (for dates: right under how many hours to add), and what she painted is still there.
    const back = <Button label={shown.cancel} kind="plain" disabled={Boolean(busy)} onPress={() => setCut(null)} />;
    // While her choices are on their way, nothing on this step answers: what she sees stays what was sent.
    const pick = (id: string, next: Partial<Pick>) => (busy ? undefined : setCut({ ...cut, picks: { ...picks, [id]: { ...picks[id], ...next } } }));
    return (
      <Page said={shown.mark}>
        <BackLink onBack={() => (busy ? undefined : setCut(null))} />
        <Title>{shown.title}</Title>
        <Words>{shown.change}</Words>
        {shown.lines.map((line) => (
          <Words key={line}>• {line}</Words>
        ))}
        {/* Every member still fits: the lines say everything, nothing to choose, and each is sent back as kept. */}
        {dates ? back : null}
        {shown.plain ? null : <Heading>{shown.heading}</Heading>}
        {shown.plain || shown.intro === "" ? null : <Words soft>{shown.intro}</Words>}
        {!shown.plain && shown.none ? <Words>{shown.none}</Words> : null}
        {(shown.plain ? [] : shown.members).map((member) => {
          const chosen = picks[member.membershipId];
          return (
            <Card key={member.membershipId}>
              <Words>{member.words}</Words>
              {member.notes.map((note) => (
                <Words key={note} soft>
                  {note}
                </Words>
              ))}
              <Tick radio label={member.keep} checked={chosen?.choice === "keep"} onChange={() => pick(member.membershipId, { choice: "keep" })} />
              {member.less ? (
                <>
                  <Tick radio label={`${member.less.label} ${wordsOf(member.less.choices, chosen?.minutes ?? member.less.start)} ${member.less.tail}`} checked={chosen?.choice === "less"} onChange={() => pick(member.membershipId, { choice: "less" })} />
                  {chosen?.choice === "less" ? member.less.choices.map((one) => <Tick radio key={one.value} label={`     ${one.words}`} checked={chosen.minutes === one.value} onChange={() => pick(member.membershipId, { minutes: one.value })} />) : null}
                </>
              ) : null}
              <Tick radio label={member.pause} checked={chosen?.choice === "pause"} onChange={() => pick(member.membershipId, { choice: "pause" })} />
              {/* Her message to this member, only while "Pause" is their choice; what she typed stays if she comes back to it. */}
              {shown.message && chosen?.choice === "pause" ? (
                <Field label={shown.message.label} accessibilityLabel={`${shown.message.label}: ${member.words}`} value={cut.notes[member.membershipId] ?? ""} multiline maxLength={shown.message.most} editable={!busy} onChangeText={(note: string) => setCut({ ...cut, notes: { ...cut.notes, [member.membershipId]: note } })} />
              ) : null}
            </Card>
          );
        })}
        {(shown.plain ? [] : shown.after).map((line) => (
          <Words key={line} soft>
            • {line}
          </Words>
        ))}
        <Button label={shown.save} busy={busy === "cut"} disabled={off_} onPress={() => void (dates ? saveSet(cut.set, cut.earlier, datesBody(shown, picks, cut.notes)) : saveSet(cut.set, cutBody(shown, picks)))} />
        {dates ? null : back}
      </Page>
    );
  }

  const saved = choicesOf(page);
  const form: ChoicesForm = { ...saved, ...changed };
  // Her lengths for typing, or null from a server that only knows a shortest and a longest call (then the two lists are shown, and sent).
  const savedLengths = lengthRowsOf(page);
  const lengthRows = typedLengths ?? savedLengths ?? [];
  const unsaved = (Object.keys(changed) as (keyof ChoicesForm)[]).some((key) => changed[key] !== saved[key]) || (typedLengths !== null && typedLengths.join(",") !== (savedLengths ?? []).join(","));
  const change = (next: Partial<ChoicesForm>) => setChanged({ ...changed, ...next });
  // The card of the person chosen now, and the length chosen now (null: the one the server starts with).
  // Someone who is no longer on the list she was sent (a block, a closed account) is no longer chosen: not shown, not sent, and no card.
  const keptPerson = page.kept.people.some((one) => one.key === keeping.person) ? keeping.person : null;
  /** That person's line of the list, for "For: …"; undefined while nobody is chosen. */
  const keptFor = page.kept.people.find((one) => one.key === keptPerson)?.name;
  // (No card either where the server sends no calendar for this part: an older one.)
  const shownCard = card !== null && card.of === keptPerson && page.kept.week !== undefined ? card : null;
  const keptLength = keeping.length;
  // What a press in "A time for one person" was answered with is said beside its button (where the form is shown).
  const atKept = said !== null && saidFor !== null && saidFor.startsWith("kept") && !page.kept.none;
  return (
    <Page
      still={holding}
      place={place}
      said={atKept ? null : said}
      refreshing={pulling}
      onRefresh={() => {
        if (busy) return;
        setPulling(true);
        void read().finally(() => setPulling(false));
      }}
    >
      <BackLink onBack={back} />
      <Title>{page.title}</Title>
      {page.paused ? <Notice>{page.paused}</Notice> : null}
      {said && !atKept ? <Notice>{said}</Notice> : null}
      {problem ? <Notice>{problem}</Notice> : null}
      {/* The guided way after a new profile (plans/181): with hours saved, and nothing painted that is not, on to her
          accounts while her page still lacks one, else to the Hosting screen, wherever she came from. At the top, under "Your hours are saved.": a save brings the screen back up here. */}
      {guided && !hours.none && !painted ? <Button label={goOn} busy={busy === "lead"} disabled={Boolean(busy)} onPress={() => void leadOn()} /> : null}
      {/* The opening sentence was taken out (the founder, 7 December 2026): the server sends no words for it. */}
      {page.intro ? <Words soft>{page.intro}</Words> : null}

      {/* Her hours, set on a calendar she paints on (plans/94): the old "Add hours" form and the list of weekly hours are both this. */}
      {hours.none ? <Words>{hours.none}</Words> : null}
      {/* Her calendar's time zone, right over the calendar, to change there (the founder, 30 December 2026: no sentence about it, and no word "Time zone" over it). A zone she picks is saved at once, by a step of its own: her other choices stay as the server holds them. */}
      {off_ ? <Words soft>{zoneShown(saved.timeZone, choices.zone.common)}</Words> : <TextLink label={open === "zone" ? app.closeList : zoneShown(saved.timeZone, choices.zone.common)} name={open === "zone" ? undefined : changeNamed(mine.app.changeNamed, choices.zone.label, language)} onPress={() => toggle("zone")} />}
      {open === "zone" && !off_ ? <ZoneList common={choices.zone.common} zones={choices.zone.zones} value={saved.timeZone} onPick={(timeZone) => (setOpen(null), void step("zone", "zone", { timeZone }))} /> : null}
      {choices.zone.hint ? <Words soft>{choices.zone.hint}</Words> : null}
      {/* (Where the calendar is on the page, for the landing from her home page's line about the people who wait.) */}
      <View
        onLayout={(event) => {
          hoursAt.current.top = event.nativeEvent.layout.y;
          goThere();
        }}
      >
        <HoursGrid
          grid={page.grid}
          saved={savedHours}
          draft={draft}
          onDraft={paint}
          tick={tick}
          startMembers={openForMembers}
          saving={busy === "set"}
          disabled={off_}
          onSave={() => void saveSet(setOf(savedHours, draft))}
          onHold={setHolding}
          taken={page.kept.week?.taken}
          land={landing}
          startAt={daysShown}
          onShown={setDaysShown}
          ahead={ahead}
          onLand={(down) => {
            setLanding(false);
            hoursAt.current.down = down;
            goThere();
          }}
        />
      </View>

      {page.own ? (
        <Card>
          <Heading>{page.own.title}</Heading>
          {page.own.words ? <Words soft>{page.own.words}</Words> : null}
          {page.own.list.map((one) => (
            <TextLink key={one.bookingId} label={one.words} onPress={() => router.push({ pathname: "/bookings/[id]", params: { id: one.bookingId } })} />
          ))}
        </Card>
      ) : null}

      <Card>
        <Heading>{page.kept.title}</Heading>
        {page.kept.words ? <Words soft>{page.kept.words}</Words> : null}
        {page.kept.none ? (
          <Words>{page.kept.none}</Words>
        ) : (
          <>
            <Words>{keptFor === undefined ? keptSaid.forNobody : say(keptSaid.forPerson, { person: keptFor }, language)}</Words>
            {off_ ? null : <TextLink label={open === "kept:person" ? app.closeList : keptSaid.choosePerson} onPress={() => toggle("kept:person")} />}
            {open === "kept:person" ? page.kept.people.map((one) => <Tick key={one.key} label={one.name} checked={one.key === keptPerson} onChange={() => void choosePerson(one.key, page.kept.week !== undefined)} />) : null}
            {/* Who it is for, as she may know them (plans/97): what stands beside a request of theirs, and her own note. */}
            {shownCard ? (
              shownCard.card ? (
                <Card>
                  <Asker name={shownCard.card.name} photoId={shownCard.card.photoId} accounts={shownCard.card.accounts} rating={shownCard.card.rating} ratingWords={shownCard.card.ratingWords} idConfirmed={shownCard.card.idConfirmed} line={shownCard.card.line} />
                  {shownCard.card.note ? (
                    <>
                      <Heading>{shownCard.card.note.title}</Heading>
                      <Words>{shownCard.card.note.text}</Words>
                    </>
                  ) : null}
                </Card>
              ) : (
                <Words soft>{page.kept.week?.noCard ?? ""}</Words>
              )
            ) : null}
            {/* The calendar she chooses the time on. The field under it holds the same time, and is the way for a screen reader. */}
            {page.kept.week && page.kept.lengthStart !== null ? (
              <KeepWeek week={page.kept.week} start={keeping.start} minutes={keptLength ?? page.kept.lengthStart} lengthWords={wordsOf(page.kept.lengths, keptLength ?? page.kept.lengthStart)} disabled={off_} onStart={(start) => setKeeping((was) => ({ ...was, start }))} />
            ) : null}
            <WhenField label={page.kept.labels.start} kind="moment" value={keeping.start} onChange={(start) => setKeeping({ ...keeping, start })} disabled={off_} />
            {page.kept.lengthStart !== null ? (
              <Chooser label={page.kept.labels.length} choices={page.kept.lengths} value={keeping.length ?? page.kept.lengthStart} open={open === "kept:length"} onToggle={() => toggle("kept:length")} onPick={(length) => (setKeeping({ ...keeping, length }), setOpen(null))} disabled={off_} />
            ) : null}
            {atKept ? <Notice>{said}</Notice> : null}
            <Button
              label={page.kept.labels.keep}
              busy={busy === "kept"}
              disabled={off_}
              onPress={() => void step("kept", "kept", { person: keptPerson ?? undefined, start: keeping.start, length: keeping.length ?? page.kept.lengthStart ?? undefined }, () => (setKeeping({ person: null, start: "", length: null }), setCard(null)))}
            />
          </>
        )}
        {page.kept.list.length > 0 ? <Heading>{page.kept.listTitle}</Heading> : null}
        {page.kept.list.map((one) => (
          <Card key={one.id}>
            <Words>{one.words}</Words>
            {off_ ? null : (
              <TextLink
                label={say(keptSaid.removeOne, { time: one.words }, language)}
                onPress={() =>
                  // Asked first: removing cannot be taken back, and the person is told.
                  askAt(page.kept.labels.remove, `${one.words}\n\n${keptSaid.removeSure}`, [
                    { text: app.notNow, style: "cancel" },
                    { text: page.kept.labels.remove, style: "destructive", onPress: () => void step(`kept:${one.id}`, "kept-remove", { id: one.id }) },
                  ])
                }
              />
            )}
          </Card>
        ))}
      </Card>

      <Card>
        <Heading>{choices.title}</Heading>
        {/* (Her time zone stands over the calendar now, plans/193.) */}
        <Heading>{choices.lengths.label}</Heading>
        {savedLengths ? (
          <LengthRows lengths={choices.lengths} rows={lengthRows} onRows={setTypedLengths} disabled={off_} />
        ) : (
          <>
            <Chooser label={choices.lengths.shortestLabel} choices={choices.lengths.choices} value={form.shortest} open={open === "shortest"} onToggle={() => toggle("shortest")} onPick={(shortest) => (change({ shortest }), setOpen(null))} disabled={off_} />
            <Chooser label={choices.lengths.longestLabel} choices={choices.lengths.choices} value={form.longest} open={open === "longest"} onToggle={() => toggle("longest")} onPick={(longest) => (change({ longest }), setOpen(null))} disabled={off_} />
            {choices.lengths.hint ? <Words soft>{choices.lengths.hint}</Words> : null}
          </>
        )}

        <Chooser label={choices.notice.label} choices={choices.notice.choices} value={form.noticeMinutes} open={open === "notice"} onToggle={() => toggle("notice")} onPick={(noticeMinutes) => (change({ noticeMinutes }), setOpen(null))} disabled={off_} />
        {choices.notice.hint ? <Words soft>{choices.notice.hint}</Words> : null}
        <Chooser label={choices.horizon.label} choices={choices.horizon.choices} value={form.horizonWeeks} open={open === "horizon"} onToggle={() => toggle("horizon")} onPick={(horizonWeeks) => (change({ horizonWeeks }), setOpen(null))} disabled={off_} />
        <Chooser label={choices.break.label} choices={choices.break.choices} value={form.breakMinutes} open={open === "break"} onToggle={() => toggle("break")} onPick={(breakMinutes) => (change({ breakMinutes }), setOpen(null))} disabled={off_} />
        {choices.break.hint ? <Words soft>{choices.break.hint}</Words> : null}
        {unsaved ? <Words soft>{mine.app.notSaved}</Words> : null}
        {/* (The number keyboard of a length has no key that closes it: Save closes it, so that the answer can be seen.) */}
        <Button label={choices.save} busy={busy === "choices"} disabled={off_} onPress={() => (Keyboard.dismiss(), void step("choices", "choices", savedLengths ? choicesWithLengths(form, lengthRows) : form, () => (setChanged({}), setTypedLengths(null))))} />
      </Card>
    </Page>
  );
}
