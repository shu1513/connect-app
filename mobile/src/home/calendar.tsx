import { router } from "expo-router";
import { useRef, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { AppAsk, AppCall, AppDatedNoteDone, AppDayNote, AppKeptBlock, AppOwnAsk, AppReminder, AppReminderDone } from "../../../src/lib/app-door/types";
import { reminderMark } from "../../../src/lib/home/check-in";
import { CALENDAR, EMPTY_GRID, dayToMoveTo, lineIn, linesIn } from "../../../src/lib/home/calendar";
import { callBlockSaid, callTitle, dayHeading, ownBlockSaid, ownLineSaid } from "../../../src/lib/home/home-calendar-words";
import { type DatedHostSentence, askBlockSaid, askSaid, askTitleSaid, earnedBlockParts, earnedCallSaid, earnedSaidName, insideHostSaid, keptLineSaid, keptSaid, reminderSaid, reminderSaidName, weekLine } from "../../../src/lib/home/host-calendar-words";
import { HOME_WORDS } from "../../../src/lib/home/home-words";
import { dayAfter, dayOf } from "../../../src/lib/home/rules";
import { say } from "../../../src/lib/home/say";
import type { SentencePart } from "../../../src/lib/home/sentence-parts";
import { ask, unreachable } from "@/lib/api";
import type { Answer } from "@/lib/api-rules";
import { isDatedNoteDone } from "@/lib/book-rules";
import { dateLocaleNow } from "@/lib/date-locale";
import { calendarView, clockAlone, datesOf, dayName, firstNameOf, lengthOf, localTime, monthsOf, phoneZone, placeOf, rowsInOrder, timeOnly } from "@/lib/home-rules";
import { useDateLocale, useDirection, useLanguage, useWords } from "@/lib/language";
import { arrowSigns, laneAcross } from "@/lib/turn-rules";
import { Button, Notice } from "@/ui/pieces";
import { type, useColors } from "@/ui/theme";
import { CalendarBox, RequestsAt } from "./calendar-box";
import { CallRow } from "./call-row";
import { ReminderBell, ReminderForm, ReminderShown } from "./reminder-box";

/** The look of a call's block: hosted, booked, finished. The same in light and dark, as on the website: light blocks, dark words. */
const LOOK = {
  hosting: { fill: "#fed7aa", ink: "#7c2d12" },
  booked: { fill: "#99f6e4", ink: "#134e4a" },
  finished: { fill: "#e7e5e4", ink: "#44403c" },
} as const;
/** A time people asked her for: the one block that waits for her, in the colour of the main button ("Accept"), with bold white words, as on the website (plans/93-calendar-pop-up.md). */
const ASK = { fill: "#c2410c", ink: "#ffffff" } as const;
/** A request she sent herself: a dashed block in the colour of a call she booked, as on the website. */
const OWN = { fill: "#ffffff", ink: "#134e4a", line: "#0f766e" } as const;
/** A time she is keeping for one person: a dotted block, as on the website. */
const KEPT = { fill: "#fff7ed", ink: "#7c2d12", line: "#9a3412" } as const;
/** A note she wrote for a day: a thin, quiet mark at the top of that day, as on the website. */
const NOTE = { fill: "#fafaf9", ink: "#44403c", line: "#a8a29e" } as const;
/**
 * How far the words inside the grid grow with the phone's text size. The grid's hours and columns have a fixed
 * size, so at the largest text the hours wrapped ("1 A" / "M") and a call's words no longer fitted its block
 * (plans/61-walk-findings.md). The words inside a call's block do not grow at all: the shortest call's block is
 * exactly one line of them high. The row under the grid, and the list view, grow all the way.
 */
const GRID_TEXT = 1.3;
/** A reminder of her own (plans/159): a thin yellow mark at the top of its day, as on the website. */
const REMINDER_LOOK = { fill: "#fef9c3", ink: "#713f12", line: "#fde047" } as const;
/** Two touches on one day this close together make a new reminder for it, as on the website. */
const QUICK_TOUCHES_MS = 450;
/** How tall one line of a block's words usually is (`styles.blockWords`): a block says its words over as many lines as it is tall. */
const BLOCK_LINE = 14;
/**
 * The lines of a block with so many points of room for its words, and how tall each is: the usual height, or only as
 * much as the block has (the block of a 15-minute call is a little lower than a usual line, since an hour is drawn 52
 * points tall, and its one line is then as tall as the block, so the words are not cut at their feet).
 */
const linesOf = (room: number) => {
  const lineHeight = lineIn(room, BLOCK_LINE);
  return { numberOfLines: linesIn(room, lineHeight), lineHeight };
};
/** A plain day's short name alone: "Wed". */
const weekday = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString(dateLocaleNow(), { weekday: "short", timeZone: "UTC" });
const lookOf = (call: AppCall) => (call.finished ? LOOK.finished : call.hosting ? LOOK.hosting : LOOK.booked);
const clock = (iso: string) => new Date(iso).toLocaleTimeString(dateLocaleNow(), { hour: "numeric", minute: "2-digit" });
/**
 * A day's long name and a clock time written a given way, "Friday, November 20" and "2:00 PM": for one that stands
 * INSIDE a host's sentence, which is written in that sentence's language (the American way while the sentence still
 * waits in English in another language; plans/171, piece 3s). Undefined is the phone's own way, as everywhere.
 */
const longDayIn = (day: string, written: string | undefined) => new Date(`${day}T12:00:00Z`).toLocaleDateString(written, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const clockIn = (iso: string, written: string | undefined) => new Date(iso).toLocaleTimeString(written, { hour: "numeric", minute: "2-digit" });
/** The same for a block's words, with a plain space before "PM": an iPhone writes a space there at which a line cannot end, and a narrow block then broke the time as "2:00 P / M". */
const blockClock = (iso: string) => clock(iso).replace(/[\u202f\u00a0]/g, " ");

/**
 * "My calendar" on the home page (plans/43, and plans/45-phone-apps/04-the-home-page.md,
 * decision 3): three days across, the hours down, and a block for every call at its time, laid out
 * by the website's own rules in the phone's own time zone. The calls this person hosts, the calls
 * they booked and the calls that are over each have their look, named in words underneath, each only
 * while a call of that kind is in view. A time people have asked her for is a block in the colour of the main
 * button, with bold white words that say how many asked. A line says what the calls she hosts in these
 * three days earned and are still to bring ("scheduled"), and everything she has earned as a host
 * (plans/95-calendar-week-line.md), in the website's own words.
 *
 * A tap on a block opens a box over the screen, and she stays where she is (plans/93-calendar-pop-up.md; before,
 * a call's row was drawn under the hours and the page was moved there, and a requested time could not be tapped
 * at all). For a requested time the box holds the people who asked, with Accept, Decline and "Propose another
 * time", as the Requests screen has them. For a call it holds what its row says and one button to the call's own
 * page, or to its results once it is over. Her own request and a kept time open the same box. The part of a call
 * that began the day before says which day and when it began ("Wed 10:15 PM Ben"), and a block's words
 * take as many lines as the block is tall, so a tall, narrow one does not say "10:…". (The red line for "now" was taken out, as the founder decided:
 * plans/75-easier-to-use.md, part 8.)
 *
 * A request this person sent herself and that is still alive (plans/69-home-page-in-order.md,
 * choices F and F3) is a dashed block, "Request: Maria" (the founder, 16 December 2026; before: "Asked: Maria"); its box says how it stands and has the
 * way to its own screen, where "Finish booking" is. Such a request is also in the list view, and
 * one on a day that is not in view is named in a line under the calendar, so the way to it is
 * never out of sight.
 *
 * A host's dated notes (plans/69-home-page-in-order.md, decision 3 and choice G) sit in a thin row
 * at the top of their day and say only "Note: Sam": creators often show their screen. The text,
 * and "Remove", appear right under that row when she taps one. The list view has them under the day's heading. A time
 * she is keeping for one person, a proposed one included (choice H), is a dotted block, "Kept:
 * Ben"; its box leads to her calendar screen, where she can remove it.
 *
 * When the days in view hold nothing of all this (no call, no request either way, no kept time, no
 * note), a short grid is drawn (plans/76-empty-week-grid.md): the day names, the hours from 9 AM to
 * 5 PM in lower rows, today's column lightly shaded, and in the middle a small box, "Nothing booked
 * this week", with the button "Find a host", which opens the Search place (`findHost`). A host who
 * has a link to share reads only the words: her one "Share my link" is at the top of Home
 * (plans/161-post-results.md, part 5). No key under it.
 *
 * `day` is the day the server's answer is for, and the calendar shows those days and no others:
 * the calls it has are the calls around that day. While other days have been asked for and have
 * not come yet (`moving`), it says so, and still shows the days it has, so that it never says
 * "no calls" of days it has not been told about.
 *
 * It draws what it is given and decides nothing about who may see what. Its steps are "Remove" on a
 * note and the answers in a requested time's box, which the server decides; the home screen is then
 * read again (`onChanged`).
 *
 * Its own sentences are said in the language in effect (plans/171, piece 2d: the area "home-calendar", with four
 * of the area "home" and the Search place's name). What only a host reads here is said in it too (part 3: the
 * areas "host-calendar" and "reminders", and the words of "Requests for calls"): the times people asked her for,
 * the times she keeps, her notes and reminders, what a call earned, and the line of the days' money.
 */
export function Calendar({
  calls,
  asks,
  own,
  notes,
  reminders,
  remind,
  kept,
  serverNow,
  day,
  moving,
  cut,
  most,
  allTimeCents,
  allTimeText,
  currency,
  nextId,
  findHost,
  callComing,
  onDay,
  onChanged,
  onAnswered,
  refused,
}: {
  calls: AppCall[];
  asks: AppAsk[];
  own: AppOwnAsk[];
  notes: AppDayNote[];
  /** Her reminders of the days around the day in view (plans/159, part 3); none from a server from before it. */
  reminders: AppReminder[];
  /** She can make a reminder here: a host. Then there is a "+" beside the arrows, and two quick touches on a day make one for it. */
  remind: boolean;
  kept: AppKeptBlock[];
  serverNow: string;
  day: string | null;
  moving: boolean;
  cut: boolean;
  most: number;
  /** Everything she has earned as a host, in cents: "All time" in the line over the calendar. Her US dollars alone (plans/182, part 12). */
  allTimeCents: number;
  /** The same already written by the server, only for a host who earned in another money too: "$80.00 + A$40.00". The line says it in place of the number. */
  allTimeText?: string;
  /** The money of her price today, which stands first of two in the line; the server names it only where it is not US dollars. */
  currency?: string;
  /** The call whose card is shown above, if one is. */
  nextId: string | null;
  /** The full address of her own page, for a host who has a link to share; null or nothing for everybody else. */
  findHost: boolean;
  /** A call of this person's is still to come, on whatever day: the box "Nothing booked this week" then stays away (plans/141). */
  callComing: boolean;
  onDay: (day: string | null) => void;
  /** A note was removed, or could not be, or a request was answered in its box: the home screen reads the server again. */
  onChanged: () => void;
  /** The last request of a time was answered in its box, and this is what the server said. The home screen says it where the calendar is no longer drawn (it was the only thing on it). */
  onAnswered: (said: string) => void;
  /** The home page's own handler for a refusal that says "this person may not be here" (use-home.ts): it empties the page at once. True when the answer was one. */
  refused: (answer: Answer<unknown>) => boolean;
}) {
  const colors = useColors();
  // Written from the right (Arabic), the days run from the right by themselves; each arrow points to the side its days lie on (lib/turn-rules.ts).
  const signs = arrowSigns(useDirection());
  // Dates and clock times here follow the language in effect (plans/171, part 2, rule 7): drawn again when it changes.
  const locale = useDateLocale();
  const language = useLanguage();
  const words = useWords("home-calendar");
  const home = useWords("home");
  // What only a host reads here (plans/171, part 3, piece 3s): the times people asked her for, the times she keeps,
  // her notes, a reminder's mark, what a call earned, the line of the week's money. "Remove" is the saved cards' word.
  const host = useWords("host-calendar");
  const remove = useWords("cards").remove;
  // The heading of a reminder's box and "New reminder" are her reminders' own words (the area "reminders").
  const remindWords = useWords("reminders");
  const writtenIn = (name: DatedHostSentence) => (insideHostSaid(host, name, language) === language ? locale : "en-US");
  // The button of days that hold nothing is the Search place's own name, as on the website.
  const findHostWords = useWords("search").title;
  const [chosen, setChosen] = useState<string | null>(null);
  const [view, setView] = useState<"calendar" | "list">("calendar");
  /** "Remove" on a note is on its way; and what the server said about the last one, or about the last answer given in a requested time's box. */
  const [removing, setRemoving] = useState(false);
  const [noteSaid, setNoteSaid] = useState<string | null>(null);
  const zone = phoneZone();
  const { days, today, hours: usualHours, pieces, notesInView, remindersInView, empty, inView, firstDayOf, ownInView, firstDayOfOwn, total } = calendarView({ calls, asks, own, notes, reminders, kept, day, serverNow, zone, first: currency });
  const shown = day ?? today;
  // The line over the calendar, in the website's own words (plans/95): never an amount that is nothing.
  // One whole sentence for each thing it can say; when not every call around these days could be loaded, it says that the sums are of the ones that were.
  // Each money is added up by itself (plans/182, part 12): a host with calls in two reads "$80.00 + A$40.00 earned".
  const line = weekLine(host, total, { days: days.length, holdsToday: days.includes(today) }, allTimeText ?? allTimeCents, cut, language);
  // Days that hold nothing get the short grid (plans/76-empty-week-grid.md): daytime hours only, in lower rows.
  const hours = empty ? EMPTY_GRID.hours : usualHours;
  const hourPixels = empty ? EMPTY_GRID.hourPixels : CALENDAR.hourPixels;
  const height = (hours.to - hours.from) * hourPixels;
  const chosenCall = inView.find((call) => call.id === chosen) ?? null;
  const chosenOwn = ownInView.find((ask) => ask.id === chosen) ?? null;
  const chosenNote = notesInView.find((note) => note.id === chosen) ?? null;
  // The block whose box is open: a requested time and a kept time are named with a word in front, so no two kinds share a name.
  const chosenAsk = asks.find((one) => `ask:${one.startsAt}` === chosen) ?? null;
  const chosenKept = kept.find((one) => `kept:${one.id}` === chosen) ?? null;
  // A reminder of hers that is open, and the day a new one is being made for.
  const chosenReminder = remindersInView.find((one) => `reminder:${one.id}` === chosen) ?? null;
  const newFor = remind && chosen?.startsWith("new:") ? chosen.slice(4) : null;
  const close = () => setChosen(null);
  // Two quick touches on a day, today or later, that are on no block: a new reminder for that day. (A touch on a
  // call or any other block is that block's own.)
  const lastTouch = useRef<{ day: string; at: number } | null>(null);
  const dayTouch = (one: string) => () => {
    if (!remind || one < today) return;
    const was = lastTouch.current;
    const at = Date.now();
    if (was && was.day === one && at - was.at < QUICK_TOUCHES_MS) {
      lastTouch.current = null;
      setNoteSaid(null);
      setChosen(`new:${one}`);
    } else lastTouch.current = { day: one, at };
  };
  // The "+": for today when today is in view, else for the first day in view that has not passed, else for today.
  const dayForNew = days.includes(today) ? today : (days.find((one) => one > today) ?? today);
  /** An answer given in a requested time's box is on its way: the box stays until the server has said what happened. */
  const [answering, setAnswering] = useState(false);
  /** A press in a box that leads to another screen: the box is put away first, or that screen would open underneath it. */
  const leave = (go: () => void) => () => {
    close();
    go();
  };

  /** She removes one of her notes: named by its id, through the mark of the person it is about. The server says what happened. */
  async function removeNote(note: AppDayNote) {
    // (While one is on its way the button is off, so a second press sends nothing.)
    if (removing) return;
    setRemoving(true);
    setNoteSaid(null);
    const answer = await ask<AppDatedNoteDone>(`/api/app/contacts/${note.key}/dated-note-remove`, { body: { id: note.id } });
    setRemoving(false);
    // The sign-in ran out, say: the page, with the open note, is taken off the screen at once, whatever becomes of the next reading.
    if (refused(answer)) return;
    const removed = answer.ok && isDatedNoteDone(answer.data) ? answer.data.said : null;
    setNoteSaid(removed ?? (answer.ok ? unreachable() : answer.message));
    // Removed: the open note is closed at once. Until the page has been read again it would still stand there with its
    // "Remove", and a second press would put "no longer there" over "was removed".
    if (removed !== null) setChosen(null);
    onChanged();
  }
  /** A note, folded: only whom it is about. A tap shows its text. */
  const noteButton = (note: AppDayNote, inGrid: boolean) => (
    <Pressable
      key={note.id}
      accessibilityRole="button"
      accessibilityLabel={say(host.noteSaid, { name: note.name, day: longDayIn(note.day, writtenIn("noteSaid")) }, language)}
      accessibilityState={{ expanded: chosen === note.id }}
      onPress={() => {
        setNoteSaid(null);
        setChosen(chosen === note.id ? null : note.id);
      }}
      hitSlop={6}
      style={inGrid ? [styles.note, { backgroundColor: NOTE.fill, borderColor: chosen === note.id ? colors.text : NOTE.line }, chosen === note.id ? { borderWidth: 2 } : null] : styles.noteInList}
    >
      {inGrid ? (
        <Text numberOfLines={1} allowFontScaling={false} style={[styles.blockWords, { color: NOTE.ink }]}>
          {say(host.noteBlock, { name: firstNameOf(note.name) }, language)}
        </Text>
      ) : (
        <Text style={[styles.small, { color: colors.accent, textDecorationLine: "underline" }, chosen === note.id ? styles.bold : null]}>{say(host.noteBlock, { name: firstNameOf(note.name) }, language)}</Text>
      )}
    </Pressable>
  );
  const noteShown = (note: AppDayNote) => <NoteShown note={note} head={say(host.noteHead, { name: note.name, day: longDayIn(note.day, writtenIn("noteHead")) }, language)} remove={remove} busy={removing} onRemove={() => void removeNote(note)} />;
  /** She removes one of her reminders, whole. Whatever came of it, the box closes and the screen is read again: it shows what there is. */
  async function removeReminder(reminder: AppReminder) {
    if (removing) return;
    setRemoving(true);
    setNoteSaid(null);
    const answer = await ask<AppReminderDone>("/api/app/reminders/remove", { body: { id: reminder.id } });
    setRemoving(false);
    if (refused(answer)) return;
    // Its own box is closed; a box she opened meanwhile (a new reminder, say) stays.
    if (answer.ok) setChosen((now) => (now === `reminder:${reminder.id}` ? null : now));
    else setNoteSaid(answer.message);
    onChanged();
  }
  /** A reminder, folded: the bell and whom it is about, never her words. A touch opens its box. */
  const reminderButton = (reminder: AppReminder, inGrid: boolean) => {
    const mark = reminderMark(reminder.people.map((person) => ({ id: person.key, name: person.name })));
    return (
      <Pressable
        key={reminder.id}
        accessibilityRole="button"
        accessibilityLabel={reminderSaid(host, mark, longDayIn(reminder.day, writtenIn(reminderSaidName(mark))), language)}
        onPress={() => {
          setNoteSaid(null);
          setChosen(`reminder:${reminder.id}`);
        }}
        hitSlop={6}
        style={inGrid ? [styles.note, styles.reminder, { backgroundColor: REMINDER_LOOK.fill, borderColor: REMINDER_LOOK.line }] : [styles.noteInList, styles.reminderInList]}
      >
        <ReminderBell size={inGrid ? 11 : 16} color={inGrid ? REMINDER_LOOK.ink : colors.accent} />
        {inGrid ? (
          mark ? (
            <Text numberOfLines={1} allowFontScaling={false} style={[styles.blockWords, styles.reminderWords, { color: REMINDER_LOOK.ink }]}>
              {mark}
            </Text>
          ) : null
        ) : (
          <Text style={[styles.small, { color: colors.accent, textDecorationLine: "underline" }]}>{mark || remindWords.reminder}</Text>
        )}
      </Pressable>
    );
  };
  // A call's row leads on, as the website's does: to the call's own page (paying, cancelling, the room), or to the results of one that is over.
  const open = (call: AppCall) => () => (call.finished ? router.push({ pathname: "/results", params: { call: call.id } }) : router.push({ pathname: "/calls/[id]", params: { id: call.id } }));
  // The day a block starts on and its clock time, as a screen reader is told them: "Friday, November 20" and "2:00 PM".
  const startOf = (iso: string) => ({ day: dayName(dayOf(new Date(iso), zone), true), time: clock(iso) });
  // The same inside one of a host's sentences, written as that sentence is.
  const startIn = (iso: string, written: string | undefined) => ({ day: longDayIn(dayOf(new Date(iso), zone), written), time: clockIn(iso, written) });
  const said = (call: AppCall) => {
    // What a call earned is said to its host alone: a finished call she hosted (the server sends it for no other).
    if (call.earned && call.hosting && call.finished) return earnedCallSaid(host, home, call.earned, { ...startIn(call.startsAt, writtenIn(earnedSaidName(call.earned))), length: typeof call.noLength === "string" && call.noLength !== "" ? call.noLength : { minutes: call.minutes }, name: call.name }, language);
    const { day: startDay, time } = startOf(call.startsAt);
    return callBlockSaid(words, call, { day: startDay, time, length: (inside) => lengthOf(call, inside === language ? home : HOME_WORDS, inside), name: call.name }, language);
  };
  // What the box holds: the block that was tapped, as the server sent it last. Once it is no longer sent, nothing, and the box is closed.
  // What a reminder's box holds (its form, her words, the names, "Remove") is said by the box itself, from the same words.
  const inBox: { title: string; body: ReactNode } | null = newFor
    ? {
        title: remindWords.reminder,
        body: (
          <ReminderForm
            key={newFor}
            day={newFor}
            today={today}
            refused={refused}
            onSaved={() => {
              close();
              onChanged();
            }}
          />
        ),
      }
    : chosenReminder
      ? {
          title: remindWords.reminder,
          body: (
            <>
              {/* What the server said when "Remove" did not work: here, in the open box, not under it. */}
              {noteSaid ? <Notice>{noteSaid}</Notice> : null}
              <ReminderShown reminder={chosenReminder} busy={removing} onPerson={(key) => leave(() => router.push({ pathname: "/contacts", params: { person: key } }))()} onRemove={() => void removeReminder(chosenReminder)} />
            </>
          ),
        }
      : chosenAsk
    ? {
        title: askTitleSaid(host, chosenAsk.count, language),
        body: (
          <RequestsAt
            key={chosenAsk.startsAt}
            at={chosenAsk.startsAt}
            onLeave={close}
            onChanged={onChanged}
            // Nobody is left for this time: the box closes, and what was said about the last answer stands over the days.
            onGone={(told) => {
              close();
              if (told) {
                setNoteSaid(told);
                // (Also kept by the home screen: after her only request the calendar itself may go.)
                onAnswered(told);
              }
              onChanged();
            }}
            onBusy={setAnswering}
          />
        ),
      }
    : chosenCall
      ? {
          title: callTitle(words, chosenCall),
          body: (
            <>
              {/* The details of the next call are in the card above, once: its row here goes without them, but for "We talked 7 times" and her note, which stand open in every call's box (plans/164, rule 6). (Only while the card is shown: then `nextId` is set.) */}
              <CallRow key={chosenCall.id} call={chosenCall} plain={chosenCall.id === nextId} alone box onPerson={(key) => leave(() => router.push({ pathname: "/contacts", params: { person: key } }))()} />
              <Button label={chosenCall.finished ? words.seeDetails : home.openThisCall} onPress={leave(open(chosenCall))} />
            </>
          ),
        }
      : chosenOwn
        ? {
            title: words.ownTitle,
            body: (
              <>
                <View style={styles.ownWords}>
                  <Text style={[styles.ownTitle, { color: colors.text }]}>
                    {localTime(chosenOwn.startsAt)} · {chosenOwn.name}
                  </Text>
                  <Text style={[styles.small, { color: colors.soft }]}>{ownLineSaid(words, chosenOwn)}</Text>
                </View>
              </>
            ),
          }
        : chosenKept
          ? {
              title: host.keptTitle,
              body: (
                <>
                  <View style={styles.ownWords}>
                    <Text style={[styles.ownTitle, { color: colors.text }]}>
                      {localTime(chosenKept.startsAt)} · {chosenKept.name}
                    </Text>
                    <Text style={[styles.small, { color: colors.soft }]}>{keptLineSaid(host, Math.round((Date.parse(chosenKept.endsAt) - Date.parse(chosenKept.startsAt)) / 60_000), chosenKept.name, language)}</Text>
                  </View>
                  <Button label={host.openHours} onPress={leave(() => router.push("/hosting/calendar"))} />
                </>
              ),
            }
          : null;
  const round = [styles.round, { borderColor: colors.edge }];
  const tab = (on: boolean) => [styles.tab, on ? { backgroundColor: colors.text, borderColor: colors.text } : { borderColor: colors.edge }];

  return (
    <View style={styles.all}>
      <View style={styles.top}>
        <Text accessibilityLiveRegion="polite" style={[styles.months, { color: colors.text }]}>
          {/* Over days that hold nothing the heading names the first and the last day: their list view has no day names, so this is what shows that a press on an arrow did something (plans/76, choice H). */}
          {empty ? datesOf(days) : monthsOf(days)}
        </Text>
        <View style={styles.moves}>
          <Pressable accessibilityRole="button" accessibilityLabel={words.threeBefore} style={round} onPress={() => onDay(dayToMoveTo(shown, 3, -1))}>
            <Text style={[styles.arrow, { color: colors.text }]}>{signs.before}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={words.today} style={[styles.todayButton, { borderColor: colors.edge }]} onPress={() => onDay(null)}>
            <Text style={[styles.small, { color: colors.text }]}>{words.today}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={words.threeAfter} style={round} onPress={() => onDay(dayToMoveTo(shown, 3, 1))}>
            <Text style={[styles.arrow, { color: colors.text }]}>{signs.after}</Text>
          </Pressable>
          {/* A new reminder of her own (plans/159): for a host only. */}
          {remind ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={remindWords.add}
              style={round}
              onPress={() => {
                setNoteSaid(null);
                setChosen(`new:${dayForNew}`);
              }}
            >
              <Text style={[styles.arrow, { color: colors.text }]}>+</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
      {moving ? <Text style={[styles.small, { color: colors.accentDeep }]}>{words.loadingDays}</Text> : null}
      {/* The line of what the calls she hosts earned and are still to bring is read by a host alone. An amount that is nothing is never said: there is no sentence with "$0.00 earned". */}
      {line ? (
        <Text style={[styles.small, { color: colors.soft }]}>
          {line.days ? <Stressed parts={line.days} /> : null}
          {line.days && line.allTime ? " · " : ""}
          {line.allTime ? <Stressed parts={line.allTime} /> : null}
        </Text>
      ) : null}
      <View style={styles.tabs}>
        <Pressable accessibilityRole="button" accessibilityLabel={words.showCalendar} accessibilityState={{ selected: view === "calendar" }} style={tab(view === "calendar")} onPress={() => setView("calendar")}>
          <Text style={[styles.small, view === "calendar" ? { color: colors.page, fontWeight: "700" } : { color: colors.text }]}>{words.calendar}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={words.showList} accessibilityState={{ selected: view === "list" }} style={tab(view === "list")} onPress={() => setView("list")}>
          <Text style={[styles.small, view === "list" ? { color: colors.page, fontWeight: "700" } : { color: colors.text }]}>{words.list}</Text>
        </Pressable>
      </View>
      {cut ? <Text style={[styles.small, { color: colors.accentDeep }]}>{say(words.cut, { most }, language)}</Text> : null}
      {/* What the server said about "Remove" on a note, or about the answer that closed a requested time's box. */}
      {noteSaid ? (
        <Text accessibilityLiveRegion="polite" style={[styles.small, { color: colors.accentDeep }]}>
          {noteSaid}
        </Text>
      ) : null}

      {view === "list" ? null : (
        <>
          <View style={styles.heads}>
            <View style={styles.gutter} />
            {days.map((one) => (
              <Text key={one} numberOfLines={1} maxFontSizeMultiplier={GRID_TEXT} accessibilityRole="text" onPress={remind ? dayTouch(one) : undefined} suppressHighlighting style={[styles.head, { borderBottomColor: colors.edge, color: one === today ? colors.accentDeep : colors.soft }, one === today ? styles.bold : null]}>
                {dayName(one)}
              </Text>
            ))}
          </View>
          {/* Her reminders and notes for these days: a thin row over the hours, only when there is one. */}
          {notesInView.length > 0 || remindersInView.length > 0 ? (
            <View style={styles.heads}>
              <View style={styles.gutter} />
              {days.map((one) => (
                <Pressable key={one} accessible={false} onPress={dayTouch(one)} style={[styles.notes, { borderStartColor: colors.line }]}>
                  {remindersInView.filter((reminder) => reminder.day === one).map((reminder) => reminderButton(reminder, true))}
                  {notesInView.filter((note) => note.day === one).map((note) => noteButton(note, true))}
                </Pressable>
              ))}
            </View>
          ) : null}
          {/* The note she tapped, right under its row: under the hours it would be a screen away (the website has it under its calendar). */}
          {chosenNote ? noteShown(chosenNote) : null}
          <View style={[styles.grid, { height }]}>
            <View style={[styles.gutter, { height }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {Array.from({ length: hours.to - hours.from }, (_, index) =>
                index === 0 ? null : (
                  <Text key={index} numberOfLines={1} maxFontSizeMultiplier={GRID_TEXT} style={[styles.hour, { top: index * hourPixels - 8, color: colors.soft }]}>
                    {new Date(Date.UTC(2020, 0, 1, hours.from + index)).toLocaleTimeString(locale, { hour: "numeric", timeZone: "UTC" })}
                  </Text>
                ),
              )}
            </View>
            {days.map((one) => (
              // In the short grid today's column is lightly shaded: it says which day is today.
              // (The column itself takes the two quick touches for a new reminder; it is not a button to a screen reader, which has the "+".)
              <Pressable key={one} accessible={false} onPress={dayTouch(one)} style={[styles.column, { height, borderStartColor: colors.line }, empty && one === today ? { backgroundColor: colors.notice } : null]}>
                {Array.from({ length: hours.to - hours.from }, (_, index) => (
                  <View key={index} style={[styles.hourLine, { top: index * hourPixels, backgroundColor: colors.line }]} />
                ))}
                {pieces
                  .filter((piece) => piece.day === one)
                  .map((piece) => {
                    // Three or more side by side: less room is left at the sides and the words are a little smaller, so "10:20" stays whole in a block a third of the day wide.
                    const sides = piece.lanes > 2 ? styles.tight : null;
                    const small = piece.lanes > 2 ? styles.tightWords : null;
                    const place = { ...placeOf(piece, hours), ...laneAcross(piece.lane, piece.lanes) };
                    // The lines of its words: a call's block has its whole height for them, a block with a line around it two points less.
                    const whole = linesOf(place.height);
                    const bordered = linesOf(place.height - 2);
                    if (piece.ask) {
                      const time = piece.ask;
                      const count = askBlockSaid(host, time.count, language);
                      return (
                        // A time people asked for: how many, never who. A tap opens the people who asked, with Accept and Decline.
                        <Pressable
                          key={piece.key}
                          accessibilityRole="button"
                          accessibilityLabel={askSaid(host, { ...startIn(time.startsAt, writtenIn("askSaid")), count: time.count }, language)}
                          onPress={() => setChosen(`ask:${time.startsAt}`)}
                          hitSlop={6}
                          style={[styles.block, place, sides, { backgroundColor: ASK.fill }]}
                        >
                          <Text numberOfLines={whole.numberOfLines} allowFontScaling={false} style={[styles.blockWords, styles.bold, small, { lineHeight: whole.lineHeight, color: ASK.ink }]}>
                            {count}
                          </Text>
                        </Pressable>
                      );
                    }
                    if (piece.kept) {
                      const time = piece.kept;
                      return (
                        // A time she is keeping for one person: a dotted block. Its box leads to her calendar screen, where she can remove it.
                        <Pressable
                          key={piece.key}
                          accessibilityRole="button"
                          accessibilityLabel={keptSaid(host, { ...startIn(time.startsAt, writtenIn("keptSaid")), name: time.name }, language)}
                          onPress={() => setChosen(`kept:${time.id}`)}
                          hitSlop={6}
                          style={[styles.block, styles.kept, place, sides, { borderColor: KEPT.line, backgroundColor: KEPT.fill }]}
                        >
                          <Text numberOfLines={bordered.numberOfLines} allowFontScaling={false} style={[styles.blockWords, small, { lineHeight: bordered.lineHeight, color:KEPT.ink }]}>
                            {say(host.keptBlock, { name: firstNameOf(time.name) }, language)}
                          </Text>
                        </Pressable>
                      );
                    }
                    if (piece.own) {
                      const ask = piece.own;
                      return (
                        // A request she sent herself: a dashed block. Its box says how it stands, and has the way to it.
                        <Pressable
                          key={piece.key}
                          accessibilityRole="button"
                          accessibilityLabel={ownBlockSaid(words, ask, { ...startOf(ask.startsAt), name: ask.name }, language)}
                          onPress={() => setChosen(ask.id)}
                          hitSlop={6}
                          style={[styles.block, styles.ask, place, sides, { borderColor: OWN.line, backgroundColor: OWN.fill }]}
                        >
                          <Text numberOfLines={bordered.numberOfLines} allowFontScaling={false} style={[styles.blockWords, small, { lineHeight: bordered.lineHeight, color:OWN.ink }]}>
                            {say(words.ownBlock, { name: firstNameOf(ask.name) }, language)}
                          </Text>
                        </Pressable>
                      );
                    }
                    const call = piece.call!;
                    const look = lookOf(call);
                    return (
                      <Pressable
                        key={piece.key}
                        accessibilityRole="button"
                        accessibilityLabel={said(call)}
                        onPress={() => setChosen(call.id)}
                        hitSlop={6}
                        style={[styles.block, place, sides, { backgroundColor: look.fill }]}
                      >
                        <Text numberOfLines={whole.numberOfLines} allowFontScaling={false} style={[styles.blockWords, small, { lineHeight: whole.lineHeight, color: look.ink }]}>
                          {/* A finished call she hosted says what it earned, first, so it is what stays when the block is narrow. */}
                          {call.earned ? (
                            <Stressed parts={earnedBlockParts(host, call.earned, firstNameOf(call.name), language)} />
                          ) : (
                            // When it began, without "AM" or "PM", as on the website: the hours at the side say which. On the part of a
                            // call that began the day before, the day and the whole time: "Wed 10:15 PM Ben".
                            dayOf(new Date(call.startsAt), zone) === one ? `${clockAlone(call.startsAt)} ${firstNameOf(call.name)}` : `${weekday(dayOf(new Date(call.startsAt), zone))} ${blockClock(call.startsAt)} ${firstNameOf(call.name)}`
                          )}
                        </Text>
                      </Pressable>
                    );
                  })}
              </Pressable>
            ))}
            {/* The box in the middle of the short grid, over the hours and beside their names. */}
            {empty && !callComing ? (
              // (Touches beside the box go through to the days under it.)
              <View style={styles.emptyOver} pointerEvents="box-none">
                <View style={[styles.emptyBox, { backgroundColor: colors.surface, borderColor: colors.edge }]}>
                  <Text maxFontSizeMultiplier={1.5} style={[styles.small, styles.bold, styles.emptyWords, { color: colors.text }]}>
                    {words.nothingBooked}
                  </Text>
                  {findHost ? <Button label={findHostWords} kind="plain" onPress={() => router.push("/search")} /> : null}
                </View>
              </View>
            ) : null}
          </View>
          {empty ? null : (
              <View style={styles.keys}>
                {/* A kind of call is named only when one is in view. */}
                {inView.some((call) => lookOf(call) === LOOK.hosting) ? <Key fill={LOOK.hosting.fill} words={words.keyHost} /> : null}
                {inView.some((call) => lookOf(call) === LOOK.booked) ? <Key fill={LOOK.booked.fill} words={words.keyBooked} /> : null}
                {inView.some((call) => lookOf(call) === LOOK.finished) ? <Key fill={LOOK.finished.fill} words={words.finished} /> : null}
                {/* (The two looks only a host has: a time people asked her for, and a time she keeps.) */}
                {pieces.some((piece) => piece.ask) ? <Key fill={ASK.fill} words={host.keyAsk} /> : null}
                {pieces.some((piece) => piece.own) ? <Key fill={OWN.fill} dashed line={OWN.line} words={words.keyOwn} /> : null}
                {pieces.some((piece) => piece.kept) ? <Key fill={KEPT.fill} dashed dotted line={KEPT.line} words={host.keyKept} /> : null}
              </View>
          )}
        </>
      )}
      {view === "list" ? (
        <View>
          {inView.length === 0 && ownInView.length === 0 && notesInView.length === 0 && remindersInView.length === 0 ? <Text style={[styles.small, { color: colors.soft }]}>{words.noCalls}</Text> : null}
          {days.map((one) => {
            // A call that began the day before the first day in view is listed under that first day, with its own date.
            const starting = inView.filter((call) => firstDayOf.get(call.id) === one);
            const asked = ownInView.filter((ask) => firstDayOfOwn.get(ask.id) === one);
            const noted = notesInView.filter((note) => note.day === one);
            const reminded = remindersInView.filter((reminder) => reminder.day === one);
            if (starting.length === 0 && asked.length === 0 && noted.length === 0 && reminded.length === 0) return null;
            return (
              <View key={one} style={styles.listDay}>
                <Text accessibilityRole="header" maxFontSizeMultiplier={1.5} style={[styles.small, styles.bold, { color: colors.accentDeep }]}>
                  {dayHeading(words, one, today, dayAfter(today), dayName(one, true))}
                </Text>
                {/* Her reminders for the day: the bell and whom each is about. A touch opens its box. */}
                {reminded.length > 0 ? <View style={styles.notesInList}>{reminded.map((reminder) => reminderButton(reminder, false))}</View> : null}
                {/* Her notes for the day, folded as in the calendar: the text appears when she taps one. */}
                {noted.length > 0 ? <View style={styles.notesInList}>{noted.map((note) => noteButton(note, false))}</View> : null}
                {chosenNote && chosenNote.day === one ? noteShown(chosenNote) : null}
                {/* Calls and her own requests as one list, by start time. */}
                {rowsInOrder(starting, asked).map((row) =>
                  row.call ? (
                    <CallRow key={row.call.id} call={row.call} withTimeOnly={dayOf(new Date(row.call.startsAt), zone) === one} plain={row.call.id === nextId} onOpen={open(row.call)} />
                  ) : (
                    <OwnAskRow key={row.ask.id} ask={row.ask} withTimeOnly={dayOf(new Date(row.ask.startsAt), zone) === one} />
                  ),
                )}
              </View>
            );
          })}
        </View>
      ) : null}
      <CalendarBox open={inBox !== null} title={inBox?.title ?? ""} close={words.close} onClose={() => (answering ? undefined : close())}>
        {inBox?.body}
      </CalendarBox>
    </View>
  );
}

/** A sentence drawn in its parts: the stressed words in bold, wherever in the sentence a language puts them. (None of the calendar's sentences holds a moment.) */
function Stressed({ parts }: { parts: SentencePart[] }) {
  return (
    <>
      {parts.map((part, at) =>
        typeof part === "string" ? (
          part
        ) : "bold" in part ? (
          <Text key={at} style={styles.bold}>
            {part.bold}
          </Text>
        ) : null,
      )}
    </>
  );
}

/** A request this person sent herself, as a row: when, whom she asked, how it stands. What can be done with it is in "My requests", over the calendar (plans/141). */
function OwnAskRow({ ask, withTimeOnly = false, alone = false }: { ask: AppOwnAsk; withTimeOnly?: boolean; alone?: boolean }) {
  const colors = useColors();
  const language = useLanguage();
  const words = useWords("home-calendar");
  const when = withTimeOnly ? timeOnly(ask.startsAt) : localTime(ask.startsAt);
  // How it stands, as one whole sentence: "My request: waiting for the host's answer".
  const line = ownLineSaid(words, ask);
  return (
    <View accessible accessibilityLabel={say(words.ownRowSaid, { when, name: ask.name, line }, language)} style={[styles.ownRow, { borderTopColor: colors.line }, alone ? styles.ownRowAlone : null]}>
      <View style={styles.ownWords}>
        <Text style={[styles.ownTitle, { color: colors.text }]}>
          {when} · {ask.name}
        </Text>
        <Text style={[styles.small, { color: colors.soft }]}>{line}</Text>
      </View>
    </View>
  );
}

/** A dated note, opened: whom it is about and its day (`head`: "Note about Sam Lee · Friday, November 20"), its text, and "Remove". Only its own host is ever sent one. */
function NoteShown({ note, head, remove, busy, onRemove }: { note: AppDayNote; head: string; remove: string; busy: boolean; onRemove: () => void }) {
  const colors = useColors();
  return (
    <View style={styles.noteShown}>
      <Text style={[styles.ownTitle, { color: colors.text }]}>{head}</Text>
      <Text style={[styles.small, { color: colors.text }]}>{note.text}</Text>
      <Button label={remove} kind="plain" busy={busy} onPress={onRemove} />
    </View>
  );
}

function Key({ fill, words, dashed = false, dotted = false, line }: { fill: string; words: string; dashed?: boolean; dotted?: boolean; line?: string }) {
  const colors = useColors();
  return (
    <View style={styles.key}>
      <View style={[styles.keyBox, { backgroundColor: fill }, dashed ? { borderWidth: 1, borderStyle: dotted ? "dotted" : "dashed", borderColor: line ?? colors.soft } : null]} />
      <Text style={[styles.tiny, { color: colors.soft }]}>{words}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: 10 },
  top: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
  months: { fontSize: type.body, fontWeight: "700" },
  moves: { flexDirection: "row", alignItems: "center", gap: 8 },
  round: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  arrow: { fontSize: 22, lineHeight: 26 },
  todayButton: { minHeight: 44, borderRadius: 22, borderWidth: 1, paddingHorizontal: 16, alignItems: "center", justifyContent: "center" },
  tabs: { flexDirection: "row", gap: 8 },
  tab: { minHeight: 44, borderRadius: 22, borderWidth: 1, paddingHorizontal: 16, alignItems: "center", justifyContent: "center" },
  small: { fontSize: type.small, lineHeight: 20 },
  tiny: { fontSize: 12, lineHeight: 16 },
  bold: { fontWeight: "700" },
  heads: { flexDirection: "row" },
  // Wide enough for "12 PM" at the grid's largest text.
  gutter: { width: 52 },
  head: { flex: 1, textAlign: "center", fontSize: 12, paddingBottom: 4, borderBottomWidth: 1 },
  grid: { flexDirection: "row" },
  hour: { position: "absolute", end: 6, fontSize: 11 },
  column: { flex: 1, borderStartWidth: 1 },
  hourLine: { position: "absolute", start: 0, end: 0, height: 1 },
  // Over the hours of the short grid, beside their names (the gutter's width).
  emptyOver: { position: "absolute", top: 0, bottom: 0, start: 52, end: 0, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  emptyBox: { maxWidth: "100%", borderWidth: 1, borderRadius: 10, padding: 12, gap: 8, alignItems: "center" },
  emptyWords: { textAlign: "center" },
  block: { position: "absolute", borderRadius: 6, paddingHorizontal: 3, overflow: "hidden", justifyContent: "flex-start" },
  tight: { paddingHorizontal: 1 },
  tightWords: { fontSize: 10, letterSpacing: -0.2 },
  ask: { borderWidth: 1, borderStyle: "dashed" },
  kept: { borderWidth: 1, borderStyle: "dotted" },
  notes: { flex: 1, borderStartWidth: 1, paddingHorizontal: 1, paddingVertical: 3, gap: 2 },
  note: { borderWidth: 1, borderRadius: 6, paddingHorizontal: 3 },
  notesInList: { flexDirection: "row", flexWrap: "wrap", columnGap: 16 },
  noteInList: { minHeight: 44, justifyContent: "center" },
  reminder: { flexDirection: "row", alignItems: "center", gap: 2, overflow: "hidden" },
  reminderWords: { flexShrink: 1 },
  reminderInList: { flexDirection: "row", alignItems: "center", justifyContent: "flex-start", gap: 4 },
  noteShown: { paddingVertical: 8, gap: 6 },
  blockWords: { fontSize: 11, lineHeight: BLOCK_LINE },
  keys: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  key: { flexDirection: "row", alignItems: "center", gap: 6 },
  keyBox: { width: 12, height: 12, borderRadius: 3 },
  listDay: { marginTop: 12 },
  ownRow: { flexDirection: "row", gap: 12, paddingVertical: 12, borderTopWidth: 1, alignItems: "center", minHeight: 44 },
  ownRowAlone: { borderTopWidth: 0, paddingTop: 4 },
  ownWords: { flex: 1, gap: 2 },
  ownTitle: { fontSize: type.body, fontWeight: "700", lineHeight: 22 },
  elsewhere: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
});
