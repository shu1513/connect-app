import { useState, type RefObject } from "react";
import { Alert } from "react-native";
import type { AppHostMember, AppHostMembership, AppSure } from "../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { plainWords } from "@/lib/book-rules";
import { useWatch } from "@/lib/here";
import { localTime } from "@/lib/home-rules";
import { afterStep, staysAfter } from "@/lib/host-membership-rules";

const PATH = "/api/app/host/membership";

/** A host's steps with one member. Each is answered with her membership as it stands afterwards. */
export type MemberStep = "pause" | "undo-pause" | "end" | "take-back-offer" | "offer-more" | "cancel-more" | "offer-less";

/** "Offer more time" or "Offer less time" is open for this member, with the time chosen in its list. */
export type Offering = { id: string; minutes: number; less?: boolean };

/** Everything a member's row needs to be drawn and pressed (member-row.tsx). */
export type MemberSteps = {
  /** The button that is at work, by its step and its row. */
  busy: string | null;
  offering: Offering | null;
  setOffering: (offering: Offering | null) => void;
  confirm: (sure: AppSure, yes: () => void) => void;
  act: (step: MemberStep, row: AppHostMember, body: Record<string, unknown>, button?: string) => Promise<void>;
  pause: (row: AppHostMember) => void;
};

/**
 * A host's steps with one of her members, written once for the two screens that draw a member's row: her
 * membership screen, and "Manage membership" on her list of people
 * (plans/137-manage-membership-on-the-people-list.md, part 2).
 *
 * A step that cannot be undone is asked about once more, in the server's sentence, which names the member. The
 * "yes" goes to the member of the row that was pressed, and for "Pause" it carries the month and the effect the
 * question was about, exactly as they came. What became of a step is handed to the screen: done (with her
 * membership as it stands, and its sentence), refused in the server's own words, or "not known", which is never
 * taken for done and never for refused. A step is never sent a second time by itself.
 *
 * `acting` is the screen's own mark that a step is under way: its readings wait for it.
 */
export function useMemberSteps(on: {
  acting: RefObject<boolean>;
  /** A step begins, with the row that was pressed: what was said about the one before is taken away, and a reading under way no longer counts. */
  begin: (row: AppHostMember) => void;
  done: (page: AppHostMembership) => void | Promise<void>;
  /** `stays`: the screen shows the sentence and stays; otherwise the person is led elsewhere, as everywhere in the app. */
  refused: (message: string, stays: boolean) => void | Promise<void>;
  notKnown: () => void | Promise<void>;
}): MemberSteps {
  const watch = useWatch();
  const [busy, setBusy] = useState<string | null>(null);
  const [offering, setOffering] = useState<Offering | null>(null);

  /** Asks once more, in the server's words. A "yes" only counts while this screen is still the one in front. */
  function confirm(sure: AppSure, yes: () => void) {
    const still = watch();
    Alert.alert(sure.title, plainWords(sure.words, (iso) => localTime(iso)), [
      { text: sure.no, style: "cancel" },
      { text: sure.yes, style: "destructive", onPress: () => (still() ? yes() : undefined) },
    ]);
  }

  /**
   * One step with one member. `row` is the row that was pressed: its id is the one the step goes to, also after a
   * question, whatever the list looks like by then. If the server finds that the step needs a question first
   * (things have changed since the screen was read), nothing is done: the question is asked, and the step sent
   * again with the answer and with what that question was about.
   */
  async function act(step: MemberStep, row: AppHostMember, body: Record<string, unknown>, button: string = step) {
    if (on.acting.current) return;
    on.acting.current = true;
    on.begin(row);
    setBusy(`${button}:${row.id}`);
    // A question the server sends back is asked only on the screen the press was made on.
    const still = watch();
    const outcome = afterStep(await ask<unknown>(`${PATH}/members/${row.id}/${step}`, { body }));
    on.acting.current = false;
    if (outcome.kind === "ask") {
      setBusy(null);
      const { ask: question, pause: asked } = outcome.ask;
      if (!still()) return;
      confirm(question, () => void act(step, row, { ...(asked ?? {}), sure: true }, button));
      return;
    }
    // The button stays at work until the screen has taken the answer in, so a second press cannot ride on a row that is out of date.
    if (outcome.kind === "done") {
      // (A list that was open for an offer is closed: the row no longer has it, and a later one starts afresh.)
      setOffering(null);
      await on.done(outcome.page);
    } else if (outcome.kind === "refused") await on.refused(outcome.message, staysAfter(outcome.code));
    // No answer, or one that cannot be read: the step may have been carried out.
    else await on.notKnown();
    setBusy(null);
  }

  /** "Pause after this month" or "Pause now": with its question first where the server sent one, and always with the month and the effect the row showed. */
  function pause(row: AppHostMember) {
    if (!row.pause) return;
    const { month, effect, offer, sure } = row.pause;
    if (sure) confirm(sure, () => void act("pause", row, { month, effect, offer, sure: true }));
    else void act("pause", row, { month, effect, offer });
  }

  return { busy, offering, setOffering, confirm, act, pause };
}
