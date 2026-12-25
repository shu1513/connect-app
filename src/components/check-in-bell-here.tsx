"use client";

import { type ReactNode, useState } from "react";
import { removeCheckInNow, setCheckInNow } from "@/app/contacts/actions";
import { type CheckIn, type CheckInWhen } from "@/lib/home/check-in";
import { bellSaid, reminderSetSaid } from "@/lib/home/reminder-words";
import { useReminderSaid } from "./reminder-said";

/**
 * "Remind me to check in" on the page about one person (plans/158-check-in.md; a page of their own since plans/164): the bell beside "Message", and what it opens
 * under the row. Two pieces of one thing, handed back apart, because the row and what stands under it are drawn by
 * `MessageAndBell` below.
 *
 * A press on the bell opens "Next week" and "Next month"; a press on one saves the reminder in place of the one
 * she had. While one is set, the box says "Reminder: Dec 28" with a small grey "Remove", and the bell has an orange dot. Nothing else is said: no sentence about what a reminder is.
 *
 * `checkIn`: `undefined` where the box has no bell at all (then both pieces are nothing); `null` for none set.
 *
 * Its words are the area "reminders", in her language, as the page said them (`ReminderSaidHere`).
 */
export function useCheckInBell({ hostId, customerId, name, checkIn }: { hostId: string; customerId: string; name: string; checkIn: CheckIn | null | undefined }): { bell: ReactNode; under: ReactNode } {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState<CheckIn | null>(checkIn ?? null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const said = useReminderSaid();
  if (checkIn === undefined) return { bell: null, under: null };

  /** One step at a time; a refusal is said in the box, and what was set stays as it was. */
  const step = async (work: () => Promise<{ ok: true; checkIn: CheckIn | null } | { ok: false; error: string }>) => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const answer = await work();
      if (answer.ok) {
        setCurrent(answer.checkIn);
        setOpen(false);
      } else setProblem(answer.error);
    } catch {
      setProblem(said.wentWrong);
    } finally {
      setBusy(false);
    }
  };
  const choose = (when: CheckInWhen) => step(() => setCheckInNow({ hostId, customerId, when }));
  const choice = "rounded border border-neutral-500 px-3 py-1.5 text-sm";

  const bell = (
    <button
      type="button"
      aria-expanded={open}
      aria-label={bellSaid(said, name)}
      data-check-in-bell={current ? "set" : "empty"}
      className={`relative inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-neutral-500 p-0 ${open ? "bg-[#ffedd5]" : ""}`}
      onClick={() => setOpen(!open)}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 9a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9z" />
        <path d="M10 19a2 2 0 0 0 4 0" />
      </svg>
      {current && <span className="absolute -top-0.5 -right-0.5 size-3 rounded-full border-2 border-white bg-[#c2410c]" />}
    </button>
  );
  const under = (
    <>
      {open && (
        <div className="mt-3 flex flex-wrap gap-3" data-check-in-choices>
          <button type="button" className={choice} disabled={busy} onClick={() => void choose("week")}>
            {said.words.week}
          </button>
          <button type="button" className={choice} disabled={busy} onClick={() => void choose("month")}>
            {said.words.month}
          </button>
        </div>
      )}
      {current && (
        <p className="mt-3 flex flex-wrap items-center gap-x-4" data-check-in={current.day}>
          <span>{reminderSetSaid(said, current.day)}</span>
          {/* Small grey text, not a button: taking something away is never the loud thing in a box (plans/137). */}
          <button
            type="button"
            className="min-h-11 text-sm text-[#78716c] underline underline-offset-2"
            disabled={busy}
            onClick={() => void step(() => removeCheckInNow({ hostId, customerId, id: current.id }))}
          >
            {said.words.remove}
          </button>
        </p>
      )}
      {problem && (
        <p role="alert" className="mt-2 text-red-700">
          {problem}
        </p>
      )}
    </>
  );
  return { bell, under };
}

/** "Message" and the bell in one row, and under the row what the bell opens: the part that runs in the browser. */
export function MessageAndBellHere({ children, hostId, customerId, name, checkIn }: { children?: ReactNode; hostId: string; customerId: string; name: string; checkIn: CheckIn | null }) {
  const reminder = useCheckInBell({ hostId, customerId, name, checkIn });
  return (
    <>
      <div className="mt-3 flex items-center gap-3">
        {children}
        {reminder.bell}
      </div>
      {reminder.under}
    </>
  );
}
