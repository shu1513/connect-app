import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AppState, StyleSheet, View } from "react-native";
import type { AppCheckInSaved, AppContacts } from "../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { UNREACHABLE, whereNext, type Answer } from "@/lib/api-rules";
import { useWatch } from "@/lib/here";
import { dateOnly } from "@/lib/home-rules";
import { useOpening } from "@/lib/opening";
import { isCheckInSaved, isContacts, reminderShown } from "@/lib/people-rules";
import { MemberRow } from "@/memberships/member-row";
import { useMemberSteps } from "@/memberships/member-steps";
import { WriteTo } from "@/messages/write-to";
import { Asker } from "@/requests/asker";
import { NotePage, NotePencil } from "@/requests/note-page";
import { BackLink, Button, Card, Loading, Notice, Page, Problem, TextLink, Title, Words } from "@/ui/pieces";
import { Sentence } from "@/ui/sentence";

const NOT_KNOWN = "We could not tell whether that was done. Look at what the screen shows now before you try again.";

/**
 * "People you have talked to" (plans/45-phone-apps/17-contacts-and-following.md): everyone this
 * person has had a call with, as on the website's page. Each box starts with the person's photo, name and
 * connected accounts, where this person is handed them, and ends with "Past calls", which folds open
 * (plans/139-a-persons-box-and-notes.md, part 3). Under someone who was their host: the way to that host's page,
 * to book again. A host has more under someone who was her customer: "Message" while messages are in the app,
 * and beside it the pencil that opens her private notes in place, a page that saves by itself; how the person
 * stands with her membership, with "Invite" or "Take the invitation back" where the server offers one, and
 * "Manage membership" for a member, which opens their row in place (plans/138, part 2). Beside the pencil, the bell
 * of "Remind me to check in" (plans/158-check-in.md, part 2): it opens "Next week" and "Next month", and while a
 * reminder is set the box says "Reminder: Dec 28" with a small grey "Remove".
 *
 * Opened for one person (from "Check in with Sam" on the home screen, or from that reminder's notification): the
 * page goes to that person's box, with her notes about them open.
 *
 * Who is on the list, what may be done with each person and every sentence are the server's. A
 * person is named back to the server by the mark the list sent for them; the app is never sent
 * an account id. Whenever the screen comes to the front it asks afresh.
 */
export default function ContactsScreen() {
  const { refresh: askOpening } = useOpening();
  const [page, setPage] = useState<AppContacts | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [pulling, setPulling] = useState(false);
  /** The people whose notes are open. */
  const [notes, setNotes] = useState<string[]>([]);
  /** The people whose notes were opened since the list came on the screen: their page stays, folded shut, with what was typed in it. */
  const [made, setMade] = useState<string[]>([]);
  /** Whether a note is stored about a person, where her notes page has said so since the list was read. */
  const [noted, setNoted] = useState<Record<string, boolean>>({});
  /** The people whose "Past calls" are open. */
  const [calls, setCalls] = useState<string[]>([]);
  /** Whose "Next week" and "Next month" are open under the bell. */
  const [choosing, setChoosing] = useState<string | null>(null);
  /** The person this screen was opened for, by their mark; and where their box begins on the page, once it is known. */
  const { person } = useLocalSearchParams<{ person?: string }>();
  const [place, setPlace] = useState<{ y: number } | undefined>(undefined);
  const shownPerson = useRef(false);
  const openedPerson = useRef(false);
  /** The people whose "Manage membership" is open. */
  const [managing, setManaging] = useState<string[]>([]);
  /** Whose box the sentence about a step with a member stands in; null for a sentence that stands at the top. */
  const [saidAt, setSaidAt] = useState<string | null>(null);
  /**
   * A press on "Invite" or "Take the invitation back" got no answer, and the list could not be read since: it is
   * not known what the press did. The two buttons stay off until a reading shows how things stand, so that a second
   * press cannot send a second invitation over the first. The same after a step with a member, done or not known:
   * the row on the screen is the old one until the list has been read.
   */
  const [unsure, setUnsure] = useState(false);
  const watch = useWatch();
  /** Only the newest reading counts, and none that was begun before a step was answered. */
  const newest = useRef(0);
  const working = useRef(false);
  /** Counts the refusals that took the list off the screen. A step compares it before and after: its answer is not shown if one came meanwhile. */
  const refusals = useRef(0);
  /** Whether the screen a step with a member was pressed on is still the one in front. */
  const memberStill = useRef<() => boolean>(() => true);

  /**
   * A refusal that says "this person may not be here" (the sign-in ran out, the email address or "18 and terms" is
   * to be done again, this copy is too old), whichever request met it: the list and every note on it are taken off
   * the screen at once, an answer still on its way no longer counts, and the opening question is asked. True when
   * the answer was such a refusal.
   */
  const shutOut = useCallback(
    (answer: Answer<unknown>): boolean => {
      if (answer.ok || whereNext(answer.code) === "stay") return false;
      newest.current++;
      refusals.current++;
      setPage(null);
      setProblem(answer.message);
      void askOpening();
      return true;
    },
    [askOpening],
  );

  const read = useCallback(async () => {
    const mine = ++newest.current;
    const answer = await ask<AppContacts>("/api/app/contacts");
    if (mine !== newest.current) return;
    if (answer.ok && isContacts(answer.data)) {
      setPage(answer.data);
      setProblem(null);
      setUnsure(false);
      // Opened for one person: her notes about them open once, when a list that names them is in.
      if (typeof person === "string" && !openedPerson.current && answer.data.people.some((one) => one.key === person && one.note)) {
        openedPerson.current = true;
        setMade((was) => (was.includes(person) ? was : [...was, person]));
        setNotes((was) => (was.includes(person) ? was : [...was, person]));
      }
    } else if (!answer.ok && answer.code !== "unreachable") {
      // The server no longer takes this person for who they were: nothing of the list stays on the screen.
      refusals.current++;
      setPage(null);
      setProblem(answer.message);
      void askOpening();
    } else {
      // Connect could not be reached. What is on the screen stays (a note may be half typed), with a line saying so.
      setProblem(UNREACHABLE);
    }
  }, [askOpening, person]);

  useFocusEffect(
    useCallback(() => {
      // What an earlier visit's press answered belongs to that visit.
      setSaid(null);
      void read();
      // Also when the person comes back to the app with this screen open: who is on the list may have changed meanwhile.
      const listener = AppState.addEventListener("change", (state) => {
        if (state === "active" && !working.current) void read();
      });
      return () => listener.remove();
    }, [read]),
  );

  /**
   * "Next week", "Next month" and "Remove" for one person's reminder (plans/158, part 2). The server answers with the
   * reminder she has about that person now, which is put into their box as it is. A refusal is the server's own
   * sentence, said in that box; no answer is "not known", and the list is read again.
   */
  async function remind(key: string, name: "check-in" | "check-in-remove", body: { when?: "week" | "month"; id?: string }) {
    if (working.current) return;
    working.current = true;
    const still = watch();
    setBusy(`${name}:${body.when ?? ""}:${key}`);
    setSaid(null);
    setSaidAt(null);
    const refusalsBefore = refusals.current;
    // A reading that is under way now is older than this step: it no longer counts. One begun while the step is on
    // its way does (she left and came back): the list it brings is the newest there is.
    const begun = ++newest.current;
    const answer = await ask<AppCheckInSaved>(`/api/app/contacts/${key}/${name}`, { body });
    if (refusals.current !== refusalsBefore) {
      // The list was taken off the screen meanwhile: this answer does not put anything back.
    } else if (answer.ok && isCheckInSaved(answer.data)) {
      const { set, any } = answer.data;
      setPage((was) => (was ? { ...was, people: was.people.map((one) => (one.key === key && one.checkIn ? { ...one, checkIn: { ...one.checkIn, set, any } } : one)) } : was));
      setChoosing(null);
      // A reading begun meanwhile may have asked before the step was done: the list is read once more.
      if (newest.current !== begun) void read();
    } else if (!shutOut(answer)) {
      const refused = !answer.ok && answer.code !== "unreachable";
      if (refused && answer.code !== "not_valid") void askOpening();
      await read();
      if (still()) {
        setSaidAt(key);
        setSaid(refused ? answer.message : NOT_KNOWN);
      }
    }
    working.current = false;
    setBusy(null);
  }

  /** "Invite" or "Take the invitation back" for one person: the server's answer is the list read again, with its sentence. */
  async function step(key: string, name: "invite" | "take-back", body: unknown) {
    if (working.current) return;
    working.current = true;
    const still = watch();
    setBusy(`${name}:${key}`);
    setSaid(null);
    setSaidAt(null);
    const refusalsBefore = refusals.current;
    const answer = await ask<AppContacts>(`/api/app/contacts/${key}/${name}`, { body });
    // A reading that was under way when the button was pressed may be older than the step: it no longer counts.
    newest.current++;
    if (refusals.current !== refusalsBefore) {
      // The list was taken off the screen while this press was on its way (the sign-in ran out, say). Its answer does
      // not put the list back: the opening question, already asked, says where this person belongs.
    } else if (answer.ok && isContacts(answer.data)) {
      setPage(answer.data);
      setProblem(null);
      setUnsure(false);
      if (still()) setSaid(answer.data.said);
    } else if (!shutOut(answer)) {
      // A refusal is the server's own sentence. No answer, or one that cannot be read, is "not known": the two buttons
      // stay off until the list has been read. Either way the list is read again.
      const refused = !answer.ok && answer.code !== "unreachable";
      if (!refused) setUnsure(true);
      if (refused && answer.code !== "not_valid") void askOpening();
      await read();
      if (still()) setSaid(refused ? answer.message : NOT_KNOWN);
    }
    working.current = false;
    setBusy(null);
  }

  /**
   * A host's steps with a member, from "Manage membership" in that person's box: the very steps of her membership
   * screen (memberships/member-steps.ts). What became of one is said in the box it was pressed in, and the list is
   * read again, so the row shows how things stand.
   */
  const steps = useMemberSteps({
    acting: working,
    begin: (row) => {
      newest.current++;
      memberStill.current = watch();
      setSaid(null);
      setSaidAt(page?.people.find((one) => one.manage?.row.id === row.id)?.key ?? null);
    },
    done: async (next) => {
      // The row on the screen is out of date now: every button stays off until the list has been read (a reading that goes through switches them on again).
      setUnsure(true);
      await read();
      if (memberStill.current()) setSaid(next.notice);
    },
    refused: async (message, stays) => {
      if (!stays) {
        // This person may not be here any more: nothing of the list stays on the screen, as after any such refusal.
        newest.current++;
        refusals.current++;
        setPage(null);
        setProblem(message);
        void askOpening();
        return;
      }
      await read();
      if (memberStill.current()) setSaid(message);
    },
    // "Not known" is never taken for done: every button stays off until the list has been read.
    notKnown: async () => {
      setUnsure(true);
      await read();
      if (memberStill.current()) setSaid(NOT_KNOWN);
    },
  });
  const idle = busy === null && steps.busy === null && !unsure;

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));
  return (
    <Page
      said={saidAt === null ? said : null}
      place={place}
      refreshing={pulling}
      onRefresh={() => {
        if (working.current) return;
        setPulling(true);
        void read().finally(() => setPulling(false));
      }}
    >
      <BackLink onBack={back} />
      <Title>{page?.title ?? "People you have talked to"}</Title>
      {said && saidAt === null ? <Notice>{said}</Notice> : null}
      {page ? (
        <>
          {page.intro ? <Words soft>{page.intro}</Words> : null}
          {problem ? <Notice>{problem}</Notice> : null}
          {page.none ? <Words soft>{page.none}</Words> : null}
          {page.people.map((one) => {
            // Her nearest reminder this person is on: of any kind, where the server sends that (plans/159, part 3).
            const set = reminderShown(one.checkIn);
            const noteOpen = notes.includes(one.key);
            const manageOpen = managing.includes(one.key);
            const callsOpen = calls.includes(one.key);
            // "Message"; a server from before plans/139 sends "Write to Ben" alone.
            const message = one.message ? one.message.label : typeof one.write === "string" && one.write !== "" ? one.write : null;
            const openNotes = () => {
              setMade((was) => (was.includes(one.key) ? was : [...was, one.key]));
              setNotes((was) => (was.includes(one.key) ? was : [...was, one.key]));
            };
            return (
              <Card
                key={one.key}
                // The person this screen was opened for: the page goes to their box, once.
                onLayout={
                  one.key === person
                    ? (event) => {
                        if (shownPerson.current) return;
                        shownPerson.current = true;
                        setPlace({ y: event.nativeEvent.layout.y });
                      }
                    : undefined
                }
              >
                <Asker name={one.name} photoId={one.photoId ?? null} accounts={one.accounts} rating={null} ratingWords={null} idConfirmed={false} />
                {/* A server from before plans/139 sends no past calls: its one line about them stays. */}
                {one.pastCalls ? null : <Sentence parts={one.calls} soft />}
                {one.page ? <TextLink label={one.page.label} onPress={() => router.push({ pathname: "/h/[handle]", params: { handle: one.page!.handle } })} /> : null}
                {/* "Message", for a host beside someone who was her customer, only where the server offers it; and the pencil that opens her notes about them. */}
                {message || one.note ? (
                  <View style={styles.row}>
                    {message ? (
                      <View style={styles.grow}>
                        <WriteTo label={message} says={one.message?.says} contact={one.key} />
                      </View>
                    ) : null}
                    {one.note ? <NotePencil label={one.note.title} open={noteOpen} hasNote={noted[one.key] ?? Boolean(one.note.text)} onPress={() => (noteOpen ? setNotes(notes.filter((key) => key !== one.key)) : openNotes())} /> : null}
                    {/* The bell of "Remind me to check in", with the pencil's dot while a reminder is set. Only where the server sends one. */}
                    {one.note && one.checkIn ? <NotePencil bell label={one.checkIn.says} open={choosing === one.key} hasNote={reminderShown(one.checkIn) !== null} onPress={() => setChoosing(choosing === one.key ? null : one.key)} /> : null}
                  </View>
                ) : null}
                {one.checkIn && choosing === one.key ? (
                  <View style={styles.choices}>
                    <Button label={one.checkIn.week} kind="plain" busy={busy === `check-in:week:${one.key}`} disabled={busy !== null} onPress={() => void remind(one.key, "check-in", { when: "week" })} />
                    <Button label={one.checkIn.month} kind="plain" busy={busy === `check-in:month:${one.key}`} disabled={busy !== null} onPress={() => void remind(one.key, "check-in", { when: "month" })} />
                  </View>
                ) : null}
                {one.checkIn && set ? (
                  <View style={styles.set}>
                    <Words>{set.words}</Words>
                    {/* Small grey text, not a button: taking something away is never the loud thing in a box (plans/137). */}
                    <TextLink soft label={one.checkIn.remove} name={`${one.checkIn.remove}: ${set.words}`} onPress={() => void remind(one.key, "check-in-remove", { id: set.id })} />
                  </View>
                ) : null}
                {/* Her private notes about this person, in place. Made on the first opening and then only folded shut, so what she typed stays. */}
                {one.note && made.includes(one.key) ? (
                  <View style={noteOpen ? null : styles.away}>
                    <NotePage
                      path={`/api/app/contacts/${one.key}`}
                      note={one.note}
                      shut={!noteOpen}
                      onStored={(has) => setNoted((was) => ({ ...was, [one.key]: has }))}
                      // A change that could not be sent is said in the page too, so a page folded shut opens.
                      onUnsent={openNotes}
                      // A refusal is shown in the page, so the page opens; the list is read again, which also finds the newer note.
                      onRefused={(answer) => {
                        if (shutOut(answer)) return;
                        openNotes();
                        void read();
                      }}
                    />
                  </View>
                ) : null}
                {/* What became of a step with this member, in their own box. */}
                {said && saidAt === one.key ? <Notice>{said}</Notice> : null}
                {one.membership ? <Sentence parts={one.membership.words} /> : null}
                {one.membership?.takeBack ? (
                  <Button
                    label={one.membership.takeBack.label}
                    kind="plain"
                    busy={busy === `take-back:${one.key}`}
                    disabled={!idle}
                    // The mark of the invitation this button was shown for goes back with the press: a later invitation is never taken back by it.
                    onPress={() => void step(one.key, "take-back", { invitation: one.membership!.takeBack!.invitation })}
                  />
                ) : null}
                {/* "Manage membership": the member's row as on her membership screen, in place. Only where the server sends one. */}
                {one.manage ? <TextLink label={manageOpen ? one.manage.close : one.manage.button} onPress={() => setManaging(manageOpen ? managing.filter((key) => key !== one.key) : [...managing, one.key])} /> : null}
                {one.manage && manageOpen ? (
                  <Card tight>
                    <MemberRow row={one.manage.row} steps={steps} off={!idle} />
                  </Card>
                ) : null}
                {one.invite ? <Button label={one.invite} kind="plain" busy={busy === `invite:${one.key}`} disabled={!idle} onPress={() => (one.inviteHours ? router.push({ pathname: "/invite-hours", params: { key: one.key, name: one.inviteHours.name, week: String(one.inviteHours.week) } }) : void step(one.key, "invite", {}))} /> : null}
                {/* "Past calls (3)": each call's day and length, the newest first. */}
                {one.pastCalls ? <TextLink label={`${callsOpen ? "▾" : "▸"} ${one.pastCalls.label}`} onPress={() => setCalls(callsOpen ? calls.filter((key) => key !== one.key) : [...calls, one.key])} /> : null}
                {one.pastCalls && callsOpen
                  ? one.pastCalls.lines.map((line, at) => (
                      <Words key={at} soft>
                        {dateOnly(line.at)} · {line.length}
                      </Words>
                    ))
                  : null}
              </Card>
            );
          })}
        </>
      ) : problem ? (
        <Problem words={problem} onRetry={() => void read()} />
      ) : (
        <Loading />
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  grow: { flex: 1, gap: 8 },
  away: { display: "none" },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  set: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 16 },
});
