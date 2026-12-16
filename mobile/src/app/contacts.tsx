import { router, useFocusEffect } from "expo-router";
import { Fragment, useCallback, useRef, useState } from "react";
import { AppState } from "react-native";
import type { AppContacts } from "../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { UNREACHABLE, whereNext, type Answer } from "@/lib/api-rules";
import { useWatch } from "@/lib/here";
import { useOpening } from "@/lib/opening";
import { isContacts } from "@/lib/people-rules";
import { MemberRow } from "@/memberships/member-row";
import { useMemberSteps } from "@/memberships/member-steps";
import { WriteTo } from "@/messages/write-to";
import { DatedNotes } from "@/requests/dated-notes";
import { NoteBox } from "@/requests/note-box";
import { BackLink, Button, Card, Heading, Loading, Notice, Page, Problem, TextLink, Title, Words } from "@/ui/pieces";
import { Sentence } from "@/ui/sentence";

const NOT_KNOWN = "We could not tell whether that was done. Look at what the screen shows now before you try again.";

/**
 * "People you have talked to" (plans/45-phone-apps/17-contacts-and-following.md): everyone this
 * person has had a call with, as on the website's page. Under someone who was their host: the way
 * to that host's page, to book again. A host has more under someone who was her customer: how the
 * person stands with her membership, with "Invite" or "Take the invitation back" where the server
 * offers one, "Manage membership" for a member, which opens their row in place (plans/138, part 2), "Write to …"
 * while messages are in the app, and her private note, which opens in place.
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
  /** Counts the plain readings of the list: a note box looks at each new one once (requests/note-box.tsx). */
  const [reading, setReading] = useState(0);
  /** The people whose note box is open. */
  const [notes, setNotes] = useState<string[]>([]);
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
      setReading((count) => count + 1);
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
  }, [askOpening]);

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
            const noteOpen = notes.includes(one.key);
            const manageOpen = managing.includes(one.key);
            return (
              <Fragment key={one.key}>
                <Card>
                  <Heading>{one.name}</Heading>
                  <Sentence parts={one.calls} soft />
                  {one.page ? <TextLink label={one.page.label} onPress={() => router.push({ pathname: "/h/[handle]", params: { handle: one.page!.handle } })} /> : null}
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
                  {one.invite ? <Button label={one.invite} kind="plain" busy={busy === `invite:${one.key}`} disabled={!idle} onPress={() => void step(one.key, "invite", {})} /> : null}
                  {/* "Write to …": for a host beside someone who was her customer, only where the server offers it. */}
                  {typeof one.write === "string" && one.write !== "" ? <WriteTo label={one.write} contact={one.key} /> : null}
                  {one.note ? <TextLink label={noteOpen ? "Close your notes" : "Your notes"} onPress={() => setNotes(noteOpen ? notes.filter((key) => key !== one.key) : [...notes, one.key])} /> : null}
                </Card>
                {/* Her private note about this person, in place: the same box as on a request and after a call. */}
                {one.note && noteOpen ? <NoteBox path={`/api/app/contacts/${one.key}`} note={one.note} reading={reading} onSettled={(answer) => (shutOut(answer) ? undefined : void read())} /> : null}
                {/* And her notes with a date about them, under it (plans/69-home-page-in-order.md, decision 3). */}
                {one.datedNotes && noteOpen ? <DatedNotes path={`/api/app/contacts/${one.key}`} notes={one.datedNotes} onSettled={(answer) => (shutOut(answer) ? undefined : void read())} /> : null}
              </Fragment>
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
