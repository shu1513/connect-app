import { router, useFocusEffect, useLocalSearchParams, usePreventRemove } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { askAt } from "@/ui/ask-box";
import type { AppCalendar, AppContacts, AppInviteHours, AppResults } from "../../../src/lib/app-door/types";
import { isChanged, setOf, startDraft, type Draft } from "../../../src/lib/home/hours-draft";
import { missingInWeek } from "../../../src/lib/home/invite-hours";
import { inviteLineSaid, inviteSendSaid, inviteTitleSaid } from "../../../src/lib/home/invite-words";
import { HoursGrid } from "@/hosting/hours-grid";
import { ask } from "@/lib/api";
import { UNREACHABLE } from "@/lib/api-rules";
import { hoursStamp, isCalendar, savedHoursOf } from "@/lib/calendar-rules";
import { useLanguage, useWords } from "@/lib/language";
import { isContacts } from "@/lib/people-rules";
import { isResults } from "@/lib/results-rules";
import { useOpening } from "@/lib/opening";
import { BackLink, Button, Loading, Notice, Page, Problem, Title } from "@/ui/pieces";

/**
 * "Invite Sam" (plans/163-add-time-then-invite.md; the founder, 22 December 2026): a host pressed "Invite Sam to your
 * membership", on her list of people or right after a call, and her hours have no room for one more member. This
 * screen holds the calendar of her hours. One line says how much to add to her week, counting down as she marks
 * time; what she marks starts as "Members only"; the one button, "Save and invite Sam", can be pressed once it is
 * enough. It sends what she painted with the step that invites, and the server saves her hours first.
 *
 * Who is invited is named by the screen she came from: `key` (a person of her list) or `call` (the call whose
 * customer it is). The server decides whether she may invite them, and checks the room again. After it, she is back
 * where she came from, and that screen says the person is invited. A refusal is the server's own sentence, and her
 * hours are read again: they may be saved though nobody was invited.
 *
 * The screen's own lines are in the language in effect (plans/171, part 3, piece 3o; the area "invite", with "Stay"
 * "Leave" and "Saving…" from the areas that wrote them first). The calendar's own words are the calendar's.
 */
export default function InviteHoursScreen() {
  const { refresh: askOpening } = useOpening();
  const own = useWords("invite");
  const time = useWords("time");
  const stay = useWords("propose-form").unsentStay;
  const { leave } = useWords("room");
  const { saving } = useWords("sign-in");
  const language = useLanguage();
  const params = useLocalSearchParams<{ key?: string | string[]; call?: string | string[] }>();
  const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const key = first(params.key);
  const call = first(params.call);
  const address = key ? `/api/app/contacts/${encodeURIComponent(key)}/invite` : call ? `/api/app/calls/${encodeURIComponent(call)}/invite` : null;

  const [page, setPage] = useState<AppCalendar | null>(null);
  /** Who is invited and what her week must hold: the server's word, never the link's that opened this screen. */
  const [asked, setAsked] = useState<AppInviteHours | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  /** The server names nothing to add for this person. */
  const [gone, setGone] = useState(false);
  /** What she painted and has not sent, with the name of the saved hours it was painted on: once the server holds other hours, it is gone. */
  const [held, setHeld] = useState<{ stamp: string; draft: Draft } | null>(null);
  const [holding, setHolding] = useState(false);
  const working = useRef(false);

  /** The screen she came from holds it: her list of people for a person, the call's own screen for its customer. Null: nothing to add for them (any more). */
  const readAsked = useCallback(async (): Promise<AppInviteHours | null | "unknown"> => {
    if (key) {
      const list = await ask<AppContacts>("/api/app/contacts");
      if (!list.ok || !isContacts(list.data)) return "unknown";
      return list.data.people.find((one) => one.key === key)?.inviteHours ?? null;
    }
    const results = await ask<AppResults>(`/api/app/calls/${encodeURIComponent(call ?? "")}/results`);
    if (!results.ok || !isResults(results.data)) return "unknown";
    return results.data.invite?.kind === "invite" ? (results.data.invite.hours ?? null) : null;
  }, [key, call]);

  const read = useCallback(async (): Promise<boolean> => {
    const [answer, who] = await Promise.all([ask<AppCalendar>("/api/app/hosting/calendar"), readAsked()]);
    // After a refusal the number is read again, so the line and the button go by what the server holds now. One that
    // is gone (her hours are enough now) leaves the last one standing: the refusal's sentence stays on this screen.
    if (who !== "unknown" && who !== null) setAsked(who);
    else if (who === null) setGone(true);
    if (answer.ok && isCalendar(answer.data) && who !== "unknown") {
      setPage(answer.data);
      setProblem(null);
      return true;
    }
    setProblem(answer.ok ? UNREACHABLE : answer.message);
    if (!answer.ok && answer.code !== "unreachable") void askOpening();
    return false;
  }, [askOpening, readAsked]);

  useFocusEffect(
    useCallback(() => {
      void read();
    }, [read]),
  );

  const stamp = hoursStamp(page?.grid);
  const savedHours = page ? savedHoursOf(page.grid) : { weekly: [], dates: {} };
  const draft = held && held.stamp === stamp ? held.draft : startDraft(savedHours);
  const painted = held !== null && (page === null || isChanged(savedHours, draft));

  const back = useCallback(() => (router.canGoBack() ? router.back() : router.replace("/contacts")), []);
  // Leaving with time that was marked and not sent asks first. While it is being sent the screen stays.
  usePreventRemove((painted && !sent) || busy, ({ repeat }) => {
    if (busy) return;
    askAt(own.leave, own.leaveAsk, [
      { text: stay, style: "cancel" },
      {
        text: leave,
        style: "destructive",
        onPress: () => {
          setHeld(null);
          repeat();
        },
      },
    ]);
  });
  // Invited: back to where she came from, which reads itself again and says so. The same when the screen was opened
  // for someone there is nothing to add for (an old link, or she is invited already): that screen shows how it stands.
  useEffect(() => {
    if ((sent && !busy) || (gone && !asked)) back();
  }, [sent, busy, gone, asked, back]);

  async function send() {
    if (working.current || !address || !page || sent) return;
    working.current = true;
    setBusy(true);
    setSaid(null);
    const answer = await ask<unknown>(address, { body: { hours: setOf(savedHours, draft) } });
    if (answer.ok) {
      setHeld(null);
      setSent(true);
    } else {
      const refused = answer.code !== "unreachable";
      // The answer never came, or cannot be read: she may be invited or not.
      setSaid(refused ? answer.message : own.notKnown);
      if (refused && answer.code !== "not_valid") void askOpening();
      // Her hours may be saved though nobody was invited: the calendar is read again.
      await read();
    }
    working.current = false;
    setBusy(false);
  }

  if (!address) {
    return (
      <Page>
        <BackLink onBack={back} />
        <Problem words={UNREACHABLE} onRetry={back} />
      </Page>
    );
  }
  if (!page || !asked) {
    return (
      <Page>
        <BackLink onBack={back} />
        {problem ? <Problem words={problem} onRetry={() => void read()} /> : <Loading />}
      </Page>
    );
  }

  const missing = missingInWeek(asked.week, draft.weekly);
  return (
    <Page
      still={holding}
      said={said}
      // The one button saves and invites: always in sight at the bottom, and pressed only once she has added enough.
      // ("Saving…" is read where the calendar of her hours reads it: the area "sign-in".)
      foot={<Button label={busy ? saving : inviteSendSaid(own, asked.name, language)} busy={busy} disabled={busy || sent || page.paused !== null || missing > 0} onPress={() => void send()} />}
    >
      <BackLink onBack={back} />
      <Title>{inviteTitleSaid(own, asked.name, language)}</Title>
      {page.paused ? <Notice>{page.paused}</Notice> : null}
      {said ? <Notice>{said}</Notice> : null}
      <HoursGrid
        grid={page.grid}
        saved={savedHours}
        draft={draft}
        onDraft={(next) => {
          if (busy || sent) return;
          setSaid(null);
          setHeld({ stamp, draft: next });
        }}
        tick={page.hours.membersTick}
        // She adds the time for a member: what she marks starts as "Members only" (she can change a block to "Everyone").
        startMembers
        saving={busy}
        disabled={busy || sent || page.paused !== null}
        onSave={() => void send()}
        onHold={setHolding}
        invite={{ line: missing > 0 ? inviteLineSaid(own, time, asked.name, missing, language) : null }}
      />
    </Page>
  );
}
