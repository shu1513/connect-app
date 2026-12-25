"use client";

import { type FormEvent, useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { type KeepAnswer, keepCardAction, keepTimeAction, keepTimeNow } from "@/app/host/calendar/actions";
import type { KeepCard, KeepWeek } from "@/lib/booking/kept-times";
import { WAITING_WORDS } from "@/lib/booking/waiting-words";
import { HOURS_GRID } from "@/lib/home/hours-draft";
import { startOfField } from "@/lib/home/keep-draft";
import { chosenSaid, type KeepSaid } from "@/lib/home/kept-time-words";
import { AboutCustomer } from "./about-customer";
import { CustomerAccounts } from "./customer-accounts";
import { HostPhoto } from "./host-photo";
import { usePageLanguage } from "./page-language";
import { hintOf, PickWeek } from "./pick-week";
import { Rating } from "./rating";

const field = "mt-1 rounded border border-neutral-400 bg-transparent px-3 py-2";

/**
 * The fields of "A time for one person" (plans/97-keep-a-time-on-a-calendar.md; the founder, 7 December 2026: "maybe
 * the host gets to see this user's profile? also the slot itself can it be a calendar drag and drop thing?").
 *
 * The form sends what it always sent: a person, a start ("2026-12-10T15:00", read in her calendar's time zone) and
 * a length, to the step that holds them to every rule of plans/56 (`keepTime`). With the page's script it is sent
 * without loading the page anew: the server's answer stands beside the button, and after a refusal what she chose is
 * still there to change; after a time is kept the fields are empty again. Without the script the form is sent as a
 * plain form, as before. This piece helps her choose:
 *
 * - Under the list of people stands a card of the person chosen: what a host may see about a customer beside a
 *   request, fetched for that one person when she chooses them.
 * - A week of her calendar (three days on a narrow screen), in her calendar's time zone, on which a press puts the
 *   block of the call (`PickWeek`, which "Propose another time" on a request uses too). The block and the typed
 *   field always hold the same time.
 *
 * What it shows about "taken" and "too soon" is a hint from what the page was sent, on the clock: the server
 * decides when she presses "Keep this time". The calendar is drawn for the eye and is hidden from a screen reader;
 * the typed field and the line under the calendar say the same. Before the page's script runs there is no calendar
 * and no card, only the fields.
 *
 * It runs in the browser, which holds no translations: the page that draws it hands it its words in the reader's
 * language (`texts`; plans/171, part 3, piece 3n).
 */
export function KeepTime({
  owner,
  people,
  timeZone,
  today,
  startLabel,
  lengths,
  firstLength,
  week,
  texts,
}: {
  /** Whose page this is. It goes with the question for a card: a tab left open while someone else signed in in this browser is shown no card. */
  owner: string;
  /** Who she can keep a time for: the value that is sent, and the words of the list (the name, and the day of the last call). */
  people: Array<{ id: string; words: string }>;
  /** Her calendar's time zone, and today's date in it. */
  timeZone: string;
  today: string;
  startLabel: string;
  lengths: Array<{ minutes: number; words: string }>;
  firstLength: number | null;
  week: KeepWeek;
  /** The form's own words, the word "Length", the three hints of the calendar, and the small words of a person's average, as the page says them to its reader. */
  texts: KeepSaid;
}) {
  const language = usePageLanguage();
  const words = texts.words;
  const [picked, setPerson] = useState("");
  // Someone who is no longer on the list (a block, a pause or a closed account, seen when the page was drawn again) is no longer chosen, and their card goes with them.
  const person = people.some((one) => one.id === picked) ? picked : "";
  const [card, setCard] = useState<{ of: string; card: KeepCard | null } | null>(null);
  const [, startLook] = useTransition();
  const [start, setStart] = useState("");
  const [length, setLength] = useState(firstLength ?? lengths[0]?.minutes ?? 0);
  /** What the server answered to "Keep this time", until she changes something. */
  const [said, setSaid] = useState<KeepAnswer | null>(null);
  const [sending, startSend] = useTransition();

  const send = (event: FormEvent) => {
    event.preventDefault();
    if (sending) return;
    startSend(async () => {
      let answer: KeepAnswer;
      try {
        answer = await keepTimeNow(owner, { person, start, length });
      } catch (error) {
        // A host paused meanwhile is sent to the page that says so: that is the router's to carry out, not a failure to say here.
        unstable_rethrow(error);
        answer = { refused: words.notSent };
      }
      setSaid(answer);
      // Kept: the fields start empty again. Refused: what she chose stays.
      if ("kept" in answer) {
        setPerson("");
        setCard(null);
        setStart("");
      }
    });
  };
  const choose = (id: string) => {
    setSaid(null);
    setPerson(id);
    setCard(null);
    if (!id) return;
    startLook(async () => {
      let got: KeepCard | null = null;
      try {
        got = await keepCardAction(owner, id);
      } catch {
        // Shown as "nothing to show": the list and the form work without the card.
      }
      setCard({ of: id, card: got });
    });
  };
  /** The block was put or moved, or a time was typed. */
  const startChosen = (next: string) => {
    setSaid(null);
    setStart(next);
  };

  const begun = startOfField(start);
  const minutes = length > 0 ? length : HOURS_GRID.stepMinutes;
  const hint = hintOf(week, start, minutes, timeZone, texts.hints);
  // The day and the time of the line under the calendar are written the way of this browser's own language, where that is the page's.
  const own = typeof navigator === "undefined" ? null : navigator.language;
  const about = card && card.of === person ? card : null;

  return (
    <form action={keepTimeAction} onSubmit={send} className="mt-4 text-sm" data-keep-time>
      <label className="block max-w-full">
        {words.person}
        {/* Never wider than the screen: a long name with its date would push the list past the edge of a phone. */}
        <select name="person" required value={person} className={`${field} block max-w-full`} onChange={(event) => choose(event.target.value)}>
          <option value="">{words.choose}</option>
          {people.map((one) => (
            // The date of the last call stands beside the name, so two people with one name can be told apart (plans/75-easier-to-use.md, choice U). Who is chosen is the value, never the words.
            <option key={one.id} value={one.id}>
              {one.words}
            </option>
          ))}
        </select>
      </label>

      {about &&
        (about.card ? (
          <div className="mt-3 max-w-xl rounded border border-neutral-400 p-3" data-keep-card={person}>
            <div className="flex items-center gap-3">
              <HostPhoto photoId={about.card.photoId} name={about.card.name} small />
              <div className="min-w-0">
                <p className="font-semibold break-words">{about.card.name}</p>
                <CustomerAccounts accounts={about.card.accounts} />
                <p className="opacity-80">{about.card.line}</p>
                <p>
                  {/* plans/171, part 3: a host's screen, moved later. ("Rating: New" and "ID confirmed" are the words of "Requests for calls", another piece's: src/lib/booking/waiting-words.ts.) */}
                  <Rating shown={about.card.rating} newText={WAITING_WORDS.newCustomer} words={texts.small} language={language} />
                  {about.card.idConfirmed && <span className="text-green-700"> · {WAITING_WORDS.idConfirmed}</span>}
                </p>
              </div>
            </div>
            {about.card.note !== null && <AboutCustomer key={person} name={about.card.name} text={about.card.note} folded />}
          </div>
        ) : (
          <p className="mt-3 opacity-80" data-keep-card="">
            {words.noCard}
          </p>
        ))}

      <PickWeek timeZone={timeZone} today={today} week={week} minutes={minutes} start={start} onStart={startChosen} said={{ how: words.gridHow, keys: { taken: texts.busy, shut: words.keyShut, asked: words.keyAsked, block: words.keyBlock }, hints: texts.hints }} />

      <div className="mt-4 flex flex-wrap items-end gap-2">
        <label>
          {startLabel}
          <input name="start" type="datetime-local" required value={start} className={`${field} block`} onChange={(event) => startChosen(event.target.value)} />
        </label>
        <label>
          {texts.length}
          <select name="length" value={length} className={`${field} block`} onChange={(event) => (setSaid(null), setLength(Number(event.target.value)))}>
            {lengths.map((one) => (
              <option key={one.minutes} value={one.minutes}>
                {one.words}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" disabled={sending} className="rounded border border-neutral-500 px-3 py-1.5 text-sm">
          {words.keep}
        </button>
      </div>
      {/* The server's answer, where she is looking: by the button. */}
      {said && (
        <p role={"refused" in said ? "alert" : "status"} className={`mt-3 max-w-xl rounded border p-3 ${"refused" in said ? "border-red-600" : "border-neutral-400"}`} data-keep-answer={"refused" in said ? "refused" : "kept"}>
          {"refused" in said ? said.refused : said.kept}
        </p>
      )}
      {/* What is chosen, in words, and what stands in its way: said aloud too, since the calendar is for the eye. */}
      <p className={`mt-2 ${hint ? "font-semibold text-[#b91c1c]" : "text-[#57534e]"}`} role="status" data-keep-said={hint ? "hint" : begun ? "chosen" : ""}>
        {begun ? chosenSaid(words, begun, { minutes: length, said: lengths.find((one) => one.minutes === length)?.words ?? "" }, hint, language, own) : ""}
      </p>
    </form>
  );
}
