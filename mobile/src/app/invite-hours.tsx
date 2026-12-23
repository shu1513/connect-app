import { router, useFocusEffect, useLocalSearchParams, usePreventRemove } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert } from "react-native";
import type { AppCalendar } from "../../../src/lib/app-door/types";
import { GRID_WORDS, isChanged, setOf, startDraft, type Draft } from "../../../src/lib/home/hours-draft";
import { INVITE_HOURS_WORDS, missingInWeek } from "../../../src/lib/home/invite-hours";
import { HoursGrid } from "@/hosting/hours-grid";
import { ask } from "@/lib/api";
import { UNREACHABLE } from "@/lib/api-rules";
import { hoursStamp, isCalendar, savedHoursOf } from "@/lib/calendar-rules";
import { inviteHoursOf } from "@/lib/people-rules";
import { useOpening } from "@/lib/opening";
import { BackLink, Button, Loading, Notice, Page, Problem, Title } from "@/ui/pieces";

/** Said when the answer never came, or cannot be read: she may be invited or not. */
const NOT_KNOWN = "We could not tell whether that was done. Go back and look at what the screen shows before you try again.";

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
 */
export default function InviteHoursScreen() {
  const { refresh: askOpening } = useOpening();
  const params = useLocalSearchParams<{ key?: string | string[]; call?: string | string[]; name?: string | string[]; week?: string | string[] }>();
  const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const key = first(params.key);
  const call = first(params.call);
  const asked = inviteHoursOf({ name: first(params.name), week: Number(first(params.week)) });
  const address = key ? `/api/app/contacts/${encodeURIComponent(key)}/invite` : call ? `/api/app/calls/${encodeURIComponent(call)}/invite` : null;

  const [page, setPage] = useState<AppCalendar | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  /** What she painted and has not sent, with the name of the saved hours it was painted on: once the server holds other hours, it is gone. */
  const [held, setHeld] = useState<{ stamp: string; draft: Draft } | null>(null);
  const [holding, setHolding] = useState(false);
  const working = useRef(false);

  const read = useCallback(async (): Promise<boolean> => {
    const answer = await ask<AppCalendar>("/api/app/hosting/calendar");
    if (answer.ok && isCalendar(answer.data)) {
      setPage(answer.data);
      setProblem(null);
      return true;
    }
    setProblem(answer.ok ? UNREACHABLE : answer.message);
    if (!answer.ok && answer.code !== "unreachable") void askOpening();
    return false;
  }, [askOpening]);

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
    Alert.alert(INVITE_HOURS_WORDS.leave, INVITE_HOURS_WORDS.leaveAsk, [
      { text: "Stay", style: "cancel" },
      {
        text: "Leave",
        style: "destructive",
        onPress: () => {
          setHeld(null);
          repeat();
        },
      },
    ]);
  });
  // Invited: back to where she came from, which reads itself again and says so.
  useEffect(() => {
    if (sent && !busy) back();
  }, [sent, busy, back]);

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
      setSaid(refused ? answer.message : NOT_KNOWN);
      if (refused && answer.code !== "not_valid") void askOpening();
      // Her hours may be saved though nobody was invited: the calendar is read again.
      await read();
    }
    working.current = false;
    setBusy(false);
  }

  const title = INVITE_HOURS_WORDS.title(asked?.name ?? "");
  if (!asked || !address) {
    return (
      <Page>
        <BackLink onBack={back} />
        <Problem words={UNREACHABLE} onRetry={back} />
      </Page>
    );
  }
  if (!page) {
    return (
      <Page>
        <BackLink onBack={back} />
        <Title>{title}</Title>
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
      foot={<Button label={busy ? GRID_WORDS.saving : INVITE_HOURS_WORDS.send(asked.name)} busy={busy} disabled={busy || sent || page.paused !== null || missing > 0} onPress={() => void send()} />}
    >
      <BackLink onBack={back} />
      <Title>{title}</Title>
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
        invite={{ line: missing > 0 ? INVITE_HOURS_WORDS.line(asked.name, missing) : null }}
      />
    </Page>
  );
}
