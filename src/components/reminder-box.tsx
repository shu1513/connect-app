"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useRef, useState } from "react";
import {
  addReminderNow,
  doneCheckInAction,
  reminderPeopleNow,
} from "@/app/contacts/actions";
import {
  type Reminder,
  REMINDER,
  type ReminderPerson,
  tidyReminderText,
} from "@/lib/home/check-in";
import { takeOffSaid } from "@/lib/home/reminder-words";
import { useReminderSaid } from "./reminder-said";
import { personBox } from "./reminder-words";
import { warm } from "./warm-ui";

/** The bell of a reminder, as beside the pencil in a person's box, at the size asked for. */
export function ReminderBell({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d="M6 9a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9z" />
      <path d="M10 19a2 2 0 0 0 4 0" />
    </svg>
  );
}

/**
 * What the box "Reminder" holds for a new one (plans/159-reminders-on-the-calendar.md, rules 1 and 2): the day,
 * one line for her words, the people she linked as chips (a press takes one off), "Add a person" and "Save".
 * Nothing in it explains what a reminder is.
 *
 * "Add a person" asks the server, once, for the people a reminder of hers can be about, the most recent call
 * first; a field narrows them by name. Whether she may, the day and the limits are decided on the server
 * (`addReminder`); a refusal is said here, and what she typed stays.
 *
 * Its words are the area "reminders", in her language, as the page said them (`ReminderSaidHere`;
 * plans/171, part 3, piece 3r).
 */
export function ReminderForm({
  hostId,
  day: first,
  today,
  onSaved,
}: {
  hostId: string;
  day: string;
  today: string;
  onSaved: () => void;
}) {
  const said = useReminderSaid();
  const [day, setDay] = useState(first);
  // Whether this box is still the one on the screen: a save that comes back after she closed it must not close the box she opened since.
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);
  const [text, setText] = useState("");
  const [people, setPeople] = useState<ReminderPerson[]>([]);
  // The people she can add: not asked for yet, on their way, or here.
  const [choices, setChoices] = useState<ReminderPerson[] | "loading" | null>(
    null,
  );
  const [named, setNamed] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // Nobody more can be added: ten are on it, or everyone she could add is.
  const full =
    people.length >= REMINDER.peopleMost ||
    (Array.isArray(choices) && choices.length > 0 && choices.every((one) => people.some((person) => person.id === one.id)));
  const left = Array.isArray(choices)
    ? choices.filter(
        (one) =>
          !people.some((person) => person.id === one.id) &&
          one.name.toLowerCase().includes(named.trim().toLowerCase()),
      )
    : [];
  const openChoices = async () => {
    setChoices("loading");
    try {
      setChoices(await reminderPeopleNow(hostId));
    } catch {
      setChoices(null);
      setProblem(said.wentWrong);
    }
  };
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (tidyReminderText(text) === "" && people.length === 0)
      return setProblem(said.words.needsSomething);
    setBusy(true);
    setProblem(null);
    try {
      const answer = await addReminderNow({
        hostId,
        day,
        text,
        customerIds: people.map((person) => person.id),
      });
      if (!here.current) return;
      if (answer.ok) onSaved();
      else setProblem(answer.error);
    } catch {
      setProblem(said.wentWrong);
    } finally {
      setBusy(false);
    }
  };
  const field =
    "block min-h-11 w-full rounded-lg border border-[#a8a29e] bg-white px-3 text-base";
  const quiet =
    "inline-flex min-h-11 items-center rounded-full border border-[#d6d3d1] px-4 text-sm hover:bg-[#f5f5f4]";

  return (
    <form onSubmit={save} className="space-y-3" data-reminder-form>
      <input
        type="date"
        aria-label={said.words.day}
        value={day}
        min={today}
        required
        onChange={(event) => setDay(event.target.value)}
        className={field}
        data-reminder-day
      />
      <input
        type="text"
        aria-label={said.words.text}
        placeholder={said.words.text}
        value={text}
        maxLength={REMINDER.textMost}
        dir="auto"
        onChange={(event) => {
          setText(event.target.value);
          setProblem(null);
        }}
        className={field}
        data-reminder-text
      />
      {people.length > 0 && (
        <p className="flex flex-wrap gap-2" data-reminder-people>
          {people.map((person) => (
            // The whole chip is the button that takes the person off: a "×" alone would be too small to press.
            <button
              key={person.id}
              type="button"
              aria-label={takeOffSaid(said, person.name)}
              onClick={() =>
                setPeople(people.filter((one) => one.id !== person.id))
              }
              className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border border-[#fde047] bg-[#fef9c3] px-3 text-sm"
            >
              <span className="truncate">{person.name}</span>
              <span aria-hidden>×</span>
            </button>
          ))}
        </p>
      )}
      {choices === null && !full && (
        <button
          type="button"
          onClick={() => void openChoices()}
          className={quiet}
          data-reminder-add-person
        >
          {said.words.addPerson}
        </button>
      )}
      {Array.isArray(choices) && !full && (
        <div data-reminder-choices>
          {choices.length === 0 ? (
            <p className="text-sm text-[#57534e]">
              {said.words.nobodyToAdd}
            </p>
          ) : (
            <>
              <input
                type="search"
                // Enter here is not "Save": it adds the person when the name has narrowed the list to one.
                onKeyDown={(event) => {
                  if (event.key !== "Enter") return;
                  event.preventDefault();
                  if (left.length !== 1) return;
                  setPeople([...people, left[0]]);
                  setNamed("");
                  setProblem(null);
                }}
                aria-label={said.words.name}
                placeholder={said.words.name}
                dir="auto"
                value={named}
                onChange={(event) => setNamed(event.target.value)}
                className={field}
                data-reminder-name
              />
              <ul className="mt-1 max-h-48 overflow-y-auto">
                {left.map((one) => (
                  <li key={one.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setPeople([...people, one]);
                        setNamed("");
                        setProblem(null);
                      }}
                      className="block min-h-11 w-full truncate rounded px-3 text-start text-sm hover:bg-[#f5f5f4]"
                      data-reminder-choice={one.id}
                    >
                      {one.name}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
      {problem && (
        <p role="alert" className="text-sm text-red-700" data-reminder-problem>
          {problem}
        </p>
      )}
      <p>
        <button
          type="submit"
          disabled={busy}
          className={warm.button}
          data-reminder-save
        >
          {said.words.save}
        </button>
      </p>
    </form>
  );
}

/**
 * A reminder, opened on her calendar (rule 3): its day, her words, the names (each opens that person's box, with
 * her notes about them) and a small grey "Remove". Only its own host is ever sent one.
 */
export function ReminderShown({
  reminder,
  dayWords,
}: {
  reminder: Reminder;
  dayWords: string;
}) {
  const said = useReminderSaid();
  return (
    <div className="py-1 text-sm" data-reminder-shown={reminder.id}>
      <p className="text-[#57534e]">{dayWords}</p>
      {reminder.text !== "" && (
        <p className="mt-1 text-base font-bold break-words" dir="auto" data-reminder-words>
          {reminder.text}
        </p>
      )}
      {reminder.people.length > 0 && (
        <p className="flex flex-wrap gap-x-4">
          {reminder.people.map((person) => (
            <Link
              key={person.id}
              href={personBox(person.id)}
              className="inline-flex min-h-11 items-center font-semibold underline underline-offset-2"
            >
              {person.name}
            </Link>
          ))}
        </p>
      )}
      <form action={doneCheckInAction}>
        <input type="hidden" name="id" value={reminder.id} />
        {/* Small grey text, not a button: taking something away is never the loud thing in a box (plans/137). */}
        <button
          type="submit"
          className="min-h-11 text-sm text-[#78716c] underline underline-offset-2"
        >
          {said.words.remove}
        </button>
      </form>
    </div>
  );
}
