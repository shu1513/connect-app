import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Alert } from "react-native";
import type { AppCalendar, AppCalendarCut, AppNumberChoice } from "../../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { UNREACHABLE } from "@/lib/api-rules";
import { addHoursBody, choicesOf, cutBody, doneOf, emptyAdding, hoursBody, isCalendar, startPicks, tickDay, wordsOf, type AddHoursForm, type ChoicesForm, type HoursForm, type Pick } from "@/lib/calendar-rules";
import { useOpening } from "@/lib/opening";
import { zonesMatching } from "@/lib/where-rules";
import { BackLink, Button, Card, Field, Heading, Loading, Notice, Page, Problem, TextLink, Tick, Title, Words } from "@/ui/pieces";
import { WhenField } from "@/ui/when";

/** Said when a step's answer cannot be read, or never came: it may have been done or not. */
const NOT_KNOWN = "We could not tell whether that was done. Look at what the screen shows now before you try again.";

/**
 * One value chosen from a list the server sent: what is chosen now, and the list on demand. While a step is on its
 * way (`disabled`), a list that was already open is not shown: a choice made then would be lost when the step ends.
 */
function Chooser({ label, choices, value, open, onToggle, onPick, disabled }: { label: string; choices: readonly AppNumberChoice[]; value: number; open: boolean; onToggle: () => void; onPick: (value: number) => void; disabled: boolean }) {
  return (
    <>
      <Words>
        {label}: {wordsOf(choices, value)}
      </Words>
      {disabled ? null : <TextLink label={open ? "Close the list" : `Change (${label.toLowerCase()})`} onPress={onToggle} />}
      {open && !disabled ? choices.map((one) => <Tick key={one.value} label={one.words} checked={one.value === value} onChange={() => onPick(one.value)} />) : null}
    </>
  );
}

/**
 * A host's calendar (plans/45-phone-apps/15-a-hosts-hours.md): her weekly hours, time off, and
 * her choices, as on the website's calendar page, on the same functions.
 *
 * The app holds no rule of its own. Every list of choices and every sentence is the server's;
 * every time is in the calendar's own time zone, which the screen names, and no time is converted
 * on the phone. A cut in hours that would touch her members is not saved by the first press: the
 * server answers with what it would do, she chooses for each member, and her choices go back with
 * the mark of what she was shown.
 */
export default function HostCalendarScreen() {
  const { refresh: askOpening } = useOpening();
  const [page, setPage] = useState<AppCalendar | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  /** Which step the sentence answers. For the part "A time for one person", far down a long screen, it is said beside the button, not at the top (plans/61-walk-findings.md). */
  const [saidFor, setSaidFor] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [pulling, setPulling] = useState(false);
  const [adding, setAdding] = useState<AddHoursForm>(emptyAdding);
  const [editing, setEditing] = useState<{ id: string; form: HoursForm } | null>(null);
  const [off, setOff] = useState({ from: "", to: "" });
  /** A time kept for one person: who (the server's choice, as it came), when, and how long (null: the length the server starts with). */
  const [keeping, setKeeping] = useState<{ person: string | null; start: string; length: number | null }>({ person: null, start: "", length: null });
  /** Only what she changed in "Your choices" and has not saved: everything else is always what the server last said. */
  const [changed, setChanged] = useState<Partial<ChoicesForm>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [typedZone, setTypedZone] = useState("");
  /** The step for a cut in hours: the change it is about, what the server said it does, and her choices so far. */
  const [cut, setCut] = useState<{ change: { remove: string; add?: HoursForm }; ask: AppCalendarCut; picks: Record<string, Pick>; notice: string | null } | null>(null);
  /** The reading that was started last: only its answer is put on the screen. */
  const newest = useRef<Promise<boolean> | null>(null);
  const working = useRef(false);

  /** Reads everything again. It says "true" only when the screen now shows what the server said. */
  const read = useCallback((): Promise<boolean> => {
    const once = async (): Promise<boolean> => {
      const answer = await ask<AppCalendar>("/api/app/hosting/calendar");
      // A newer reading was started meanwhile. This answer is not shown, and whether the screen is up to date is
      // what the newer reading says: if that one fails, this one has not succeeded either.
      if (newest.current !== mine) return newest.current ?? false;
      if (answer.ok && isCalendar(answer.data)) {
        setPage(answer.data);
        setProblem(null);
        return true;
      }
      setProblem(answer.ok ? UNREACHABLE : answer.message);
      if (!answer.ok && answer.code !== "unreachable") void askOpening();
      return false;
    };
    const mine = once();
    newest.current = mine;
    return mine;
  }, [askOpening]);

  useFocusEffect(
    useCallback(() => {
      void read();
    }, [read]),
  );

  /**
   * One step: what it sends, the server's sentence about it, and everything read again. `change` is given for a
   * stretch removed or changed, which the server may answer with the step for a cut. `onSettled` runs when the step
   * was done, and also when it is not known whether it was: what the screen then shows must be the server's.
   */
  async function step(key: string, name: string, body: unknown, onSettled?: () => void, change?: { remove: string; add?: HoursForm }) {
    if (working.current) return;
    working.current = true;
    setBusy(key);
    setSaidFor(key);
    const answer = await ask<unknown>(`/api/app/hosting/calendar/${name}`, { body });
    const done = answer.ok ? doneOf(answer.data) : null;
    if (done && "ask" in done && change) {
      // Nothing was saved. She is shown what the cut would do, and chooses.
      setCut({ change, ask: done.ask, picks: startPicks(done.ask), notice: null });
      setSaid(null);
      working.current = false;
      setBusy(null);
      return;
    }
    // An answer that cannot be read, or that never came, is "not known". A refusal is the server's own sentence.
    const refused = !answer.ok && answer.code !== "unreachable";
    const words = done && "said" in done ? done.said : refused ? answer.message : NOT_KNOWN;
    if (!refused) onSettled?.();
    if (refused && answer.code !== "not_valid") void askOpening();
    if (refused && key === "cut" && change) {
      // Her choices were not taken (something about her members changed meanwhile, or they do not fit). She is
      // shown the step again as things stand now. This asks only to look: nothing is saved by it.
      const again = await ask<unknown>("/api/app/hosting/calendar/hours", { body: { ...hoursBody(change, page?.hours.membersTick != null), look: true } });
      const fresh = again.ok ? doneOf(again.data) : null;
      if (fresh && "ask" in fresh) {
        setCut({ change, ask: fresh.ask, picks: startPicks(fresh.ask), notice: words });
        working.current = false;
        setBusy(null);
        return;
      }
      if (again.ok || again.code === "unreachable") {
        // The look itself got no answer that can be read. The step stays as it was, with the refusal said: pressing
        // "Save" again is refused again and looks again; nothing can be saved from it that she was not shown.
        setCut((now) => (now ? { ...now, notice: words } : now));
        working.current = false;
        setBusy(null);
        return;
      }
      // The step can no longer be shown, and the server says why (the hours are gone, or the week is no longer made shorter).
      setCut(null);
      if (!(await read())) setPage(null);
      setSaid(again.message);
      working.current = false;
      setBusy(null);
      return;
    }
    // The step for a cut is over: a new press shows it as things stand then.
    setCut(null);
    if (!(await read())) setPage(null);
    setSaid(words);
    working.current = false;
    setBusy(null);
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/hosting"));
  if (!page) {
    return (
      <Page>
        <BackLink onBack={back} />
        <Title>Available hours</Title>
        {said ? <Notice>{said}</Notice> : null}
        {problem ? <Problem words={problem} onRetry={() => void read()} /> : <Loading />}
      </Page>
    );
  }

  const off_ = Boolean(busy) || page.paused !== null;
  const { hours, choices } = page;
  const tick = hours.membersTick;
  const days: AppNumberChoice[] = hours.days.map((words, index) => ({ value: index + 1, words }));
  const toggle = (key: string) => setOpen(open === key ? null : key);

  if (cut) {
    const { ask: shown, picks } = cut;
    // While her choices are on their way, nothing on this step answers: what she sees stays what was sent.
    const pick = (id: string, next: Partial<Pick>) => (busy ? undefined : setCut({ ...cut, picks: { ...picks, [id]: { ...picks[id], ...next } } }));
    return (
      <Page said={cut.notice ?? shown.mark}>
        <BackLink onBack={() => (busy ? undefined : setCut(null))} />
        <Title>{shown.title}</Title>
        {cut.notice ? <Notice>{cut.notice}</Notice> : null}
        <Words>{shown.change}</Words>
        {shown.lines.map((line) => (
          <Words key={line}>• {line}</Words>
        ))}
        <Heading>{shown.heading}</Heading>
        <Words soft>{shown.intro}</Words>
        {shown.none ? <Words>{shown.none}</Words> : null}
        {shown.members.map((member) => {
          const chosen = picks[member.membershipId];
          return (
            <Card key={member.membershipId}>
              <Words>{member.words}</Words>
              {member.notes.map((note) => (
                <Words key={note} soft>
                  {note}
                </Words>
              ))}
              <Tick label={member.keep} checked={chosen?.choice === "keep"} onChange={() => pick(member.membershipId, { choice: "keep" })} />
              {member.less ? (
                <>
                  <Tick label={`${member.less.label} ${wordsOf(member.less.choices, chosen?.minutes ?? member.less.start)} ${member.less.tail}`} checked={chosen?.choice === "less"} onChange={() => pick(member.membershipId, { choice: "less" })} />
                  {chosen?.choice === "less" ? member.less.choices.map((one) => <Tick key={one.value} label={`     ${one.words}`} checked={chosen.minutes === one.value} onChange={() => pick(member.membershipId, { minutes: one.value })} />) : null}
                </>
              ) : null}
              <Tick label={member.pause} checked={chosen?.choice === "pause"} onChange={() => pick(member.membershipId, { choice: "pause" })} />
            </Card>
          );
        })}
        {shown.after.map((line) => (
          <Words key={line} soft>
            • {line}
          </Words>
        ))}
        <Button label={shown.save} busy={busy === "cut"} disabled={off_} onPress={() => void step("cut", "hours", { ...hoursBody(cut.change, tick !== null), cut: cutBody(shown, picks) }, () => setEditing(null), cut.change)} />
        <Button label={shown.cancel} kind="plain" disabled={Boolean(busy)} onPress={() => setCut(null)} />
      </Page>
    );
  }

  const saved = choicesOf(page);
  const form: ChoicesForm = { ...saved, ...changed };
  const unsaved = (Object.keys(changed) as (keyof ChoicesForm)[]).some((key) => changed[key] !== saved[key]);
  const change = (next: Partial<ChoicesForm>) => setChanged({ ...changed, ...next });
  const zones = zonesMatching(typedZone, choices.zone.zones);
  /** The fields of one stretch: its day, from, to, and the "Members only" tick where the server offers it. */
  const stretch = (key: string, value: HoursForm, set: (next: HoursForm) => void) => (
    <>
      <Chooser label={hours.labels.day} choices={days} value={value.weekday} open={open === `${key}:day`} onToggle={() => toggle(`${key}:day`)} onPick={(weekday) => (set({ ...value, weekday }), setOpen(null))} disabled={off_} />
      <WhenField label={hours.labels.from} kind="clock" value={value.from} onChange={(from) => set({ ...value, from })} disabled={off_} />
      <WhenField label={hours.labels.to} kind="clock" value={value.to} onChange={(to) => set({ ...value, to })} disabled={off_} />
      {tick ? <Tick label={tick.label} checked={value.membersOnly} onChange={(membersOnly) => set({ ...value, membersOnly })} /> : null}
    </>
  );

  // What a press in "A time for one person" was answered with is said beside its button (where the form is shown).
  const atKept = said !== null && saidFor !== null && saidFor.startsWith("kept") && !page.kept.none;
  return (
    <Page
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
      {/* The opening sentence was taken out (the founder, 7 December 2026): the server sends no words for it. */}
      {page.intro ? <Words soft>{page.intro}</Words> : null}

      <Card>
        {/* "Add hours" stands above the list, with a tick for each day: the same hours on several days in one go (plans/75-easier-to-use.md, Part 5a). */}
        <Heading>{hours.labels.add}</Heading>
        <Words soft>{hours.zoneWords}</Words>
        {/* While a step is on its way the ticks do not answer: a day ticked then would be lost when the form is emptied. */}
        {days.map((day) => (
          <Tick key={day.value} label={day.words} checked={adding.weekdays.includes(day.value)} onChange={(on) => (busy ? undefined : setAdding({ ...adding, weekdays: tickDay(adding.weekdays, day.value, on) }))} />
        ))}
        <WhenField label={hours.labels.from} kind="clock" value={adding.from} onChange={(from) => setAdding({ ...adding, from })} disabled={off_} />
        <WhenField label={hours.labels.to} kind="clock" value={adding.to} onChange={(to) => setAdding({ ...adding, to })} disabled={off_} />
        {tick ? <Tick label={tick.label} checked={adding.membersOnly} onChange={(membersOnly) => (busy ? undefined : setAdding({ ...adding, membersOnly }))} /> : null}
        <Words soft>{hours.midnight}</Words>
        {tick ? <Words soft>{tick.hint}</Words> : null}
        <Button label={hours.labels.add} busy={busy === "add"} disabled={off_} onPress={() => void step("add", "hours", addHoursBody(adding, tick !== null), () => setAdding(emptyAdding))} />

        <Heading>{hours.title}</Heading>
        {hours.none ? <Words>{hours.none}</Words> : null}
        {hours.list.map((one) => (
          <Card key={one.id}>
            <Words>
              {one.words}
              {one.tag ? ` (${one.tag})` : ""}
            </Words>
            {one.locked ? <Words soft>{one.locked}</Words> : null}
            {one.locked || off_ ? null : editing?.id === one.id ? (
              <>
                {stretch(`edit:${one.id}`, editing.form, (next) => setEditing({ id: one.id, form: next }))}
                <Button label={hours.labels.save} busy={busy === `edit:${one.id}`} disabled={off_} onPress={() => void step(`edit:${one.id}`, "hours", hoursBody({ remove: one.id, add: editing.form }, tick !== null), () => setEditing(null), { remove: one.id, add: editing.form })} />
                <TextLink label="Do not change" onPress={() => setEditing(null)} />
              </>
            ) : (
              <>
                <TextLink label={hours.labels.change} onPress={() => setEditing({ id: one.id, form: { weekday: one.weekday, from: one.from, to: one.to, membersOnly: one.membersOnly } })} />
                <TextLink label={`${hours.labels.remove} (${one.words})`} onPress={() => void step(`remove:${one.id}`, "hours", hoursBody({ remove: one.id }, false), undefined, { remove: one.id })} />
              </>
            )}
          </Card>
        ))}
      </Card>

      {page.own ? (
        <Card>
          <Heading>{page.own.title}</Heading>
          <Words soft>{page.own.words}</Words>
          {page.own.list.map((one) => (
            <TextLink key={one.bookingId} label={one.words} onPress={() => router.push({ pathname: "/bookings/[id]", params: { id: one.bookingId } })} />
          ))}
        </Card>
      ) : null}

      <Card>
        <Heading>{page.off.title}</Heading>
        <Words soft>{page.off.words}</Words>
        {page.off.list.map((one) => (
          <Card key={one.id}>
            <Words>{one.words}</Words>
            {off_ ? null : <TextLink label={`${page.off.labels.remove} (${one.words})`} onPress={() => void step(`off:${one.id}`, "off-remove", { id: one.id })} />}
          </Card>
        ))}
        <WhenField label={page.off.labels.from} kind="moment" value={off.from} onChange={(from) => setOff({ ...off, from })} disabled={off_} />
        <WhenField label={page.off.labels.to} kind="moment" value={off.to} onChange={(to) => setOff({ ...off, to })} disabled={off_} />
        <Button label={page.off.labels.add} busy={busy === "off"} disabled={off_} onPress={() => void step("off", "off", off, () => setOff({ from: "", to: "" }))} />
      </Card>

      <Card>
        <Heading>{page.kept.title}</Heading>
        <Words soft>{page.kept.words}</Words>
        {page.kept.none ? (
          <Words>{page.kept.none}</Words>
        ) : (
          <>
            <Words>
              {page.kept.labels.person}: {page.kept.people.find((one) => one.key === keeping.person)?.name ?? "not chosen yet"}
            </Words>
            {off_ ? null : <TextLink label={open === "kept:person" ? "Close the list" : `Choose (${page.kept.labels.person.toLowerCase()})`} onPress={() => toggle("kept:person")} />}
            {open === "kept:person" ? page.kept.people.map((one) => <Tick key={one.key} label={one.name} checked={one.key === keeping.person} onChange={() => (setKeeping({ ...keeping, person: one.key }), setOpen(null))} />) : null}
            <WhenField label={page.kept.labels.start} kind="moment" value={keeping.start} onChange={(start) => setKeeping({ ...keeping, start })} disabled={off_} />
            {page.kept.lengthStart !== null ? (
              <Chooser label={page.kept.labels.length} choices={page.kept.lengths} value={keeping.length ?? page.kept.lengthStart} open={open === "kept:length"} onToggle={() => toggle("kept:length")} onPick={(length) => (setKeeping({ ...keeping, length }), setOpen(null))} disabled={off_} />
            ) : null}
            {atKept ? <Notice>{said}</Notice> : null}
            <Button
              label={page.kept.labels.keep}
              busy={busy === "kept"}
              disabled={off_}
              onPress={() => void step("kept", "kept", { person: keeping.person ?? undefined, start: keeping.start, length: keeping.length ?? page.kept.lengthStart ?? undefined }, () => setKeeping({ person: null, start: "", length: null }))}
            />
          </>
        )}
        {page.kept.list.length > 0 ? <Heading>{page.kept.listTitle}</Heading> : null}
        {page.kept.list.map((one) => (
          <Card key={one.id}>
            <Words>{one.words}</Words>
            {off_ ? null : (
              <TextLink
                label={`${page.kept.labels.remove} (${one.words})`}
                onPress={() =>
                  // Asked first: removing cannot be taken back, and the person is told.
                  Alert.alert(page.kept.labels.remove, `${one.words}\n\nThis time will no longer be kept, and the person is told.`, [
                    { text: "Not now", style: "cancel" },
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
        <Words>
          {choices.zone.label}: {form.timeZone.replace(/_/g, " ")}
        </Words>
        {off_ ? null : <TextLink label={open === "zone" ? "Close the list" : `Change (${choices.zone.label.toLowerCase()})`} onPress={() => toggle("zone")} />}
        {open === "zone" && !off_ ? (
          <>
            <Field label="Find your time zone" value={typedZone} onChangeText={setTypedZone} autoCapitalize="none" autoCorrect={false} placeholder="A city, for example London" />
            {zones.map((name) => (
              <Button
                key={name}
                label={name}
                kind="plain"
                onPress={() => {
                  change({ timeZone: name });
                  setOpen(null);
                  setTypedZone("");
                }}
              />
            ))}
            {typedZone.trim() && zones.length === 0 ? <Words soft>No time zone with that name. Try the nearest large city.</Words> : null}
          </>
        ) : null}
        <Words soft>{choices.zone.hint}</Words>

        <Heading>{choices.lengths.label}</Heading>
        <Chooser label={choices.lengths.shortestLabel} choices={choices.lengths.choices} value={form.shortest} open={open === "shortest"} onToggle={() => toggle("shortest")} onPick={(shortest) => (change({ shortest }), setOpen(null))} disabled={off_} />
        <Chooser label={choices.lengths.longestLabel} choices={choices.lengths.choices} value={form.longest} open={open === "longest"} onToggle={() => toggle("longest")} onPick={(longest) => (change({ longest }), setOpen(null))} disabled={off_} />
        <Words soft>{choices.lengths.hint}</Words>

        <Chooser label={choices.notice.label} choices={choices.notice.choices} value={form.noticeHours} open={open === "notice"} onToggle={() => toggle("notice")} onPick={(noticeHours) => (change({ noticeHours }), setOpen(null))} disabled={off_} />
        <Words soft>{choices.notice.hint}</Words>
        <Chooser label={choices.horizon.label} choices={choices.horizon.choices} value={form.horizonWeeks} open={open === "horizon"} onToggle={() => toggle("horizon")} onPick={(horizonWeeks) => (change({ horizonWeeks }), setOpen(null))} disabled={off_} />
        <Chooser label={choices.break.label} choices={choices.break.choices} value={form.breakMinutes} open={open === "break"} onToggle={() => toggle("break")} onPick={(breakMinutes) => (change({ breakMinutes }), setOpen(null))} disabled={off_} />
        <Words soft>{choices.break.hint}</Words>
        {unsaved ? <Words soft>Not saved yet.</Words> : null}
        <Button label={choices.save} busy={busy === "choices"} disabled={off_} onPress={() => void step("choices", "choices", form, () => setChanged({}))} />
      </Card>
    </Page>
  );
}
