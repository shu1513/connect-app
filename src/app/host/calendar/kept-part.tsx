import { KeepTime } from "@/components/keep-time";
import type { KeptTime } from "@/db/schema";
import { keepSaidFor, keptListSaid, keptPersonSaid, keptRemoveSaid, keptStartSaid } from "@/lib/booking/kept-said";
import type { KeepWeek } from "@/lib/booking/kept-times";
import { lengthSaid } from "@/lib/home/length-words";
import { viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";
import { removeKeptAction } from "./actions";

/**
 * "A time for one person" on the page of her hours (plans/56-a-time-for-one-person.md,
 * plans/97-keep-a-time-on-a-calendar.md): who she can keep a time for, the form with its calendar, and the list of
 * the times she is keeping, each with "Remove".
 *
 * A part of its own since plans/171, part 3, piece 3n: every sentence of it is said in the reader's language, from
 * the area "kept-time", and the form (which runs in the browser and holds no translations) is handed its words
 * here. The page reads what is shown; this part only says it.
 */
export async function KeptPart({
  owner,
  timeZone,
  today,
  lengths,
  firstLength,
  keepFor,
  keptTimes,
  keepWeek,
}: {
  /** Whose page this is. */
  owner: string;
  /** Her calendar's time zone, and today's date in it. */
  timeZone: string;
  today: string;
  /** The call lengths she offers, in minutes, and the one the list starts on. */
  lengths: readonly number[];
  firstLength: number | null;
  /** Who she can keep a time for, most recent call first. */
  keepFor: Array<{ userId: string; name: string; lastCallAt: Date }>;
  /** The times she is keeping, soonest first. */
  keptTimes: Array<KeptTime & { name: string }>;
  /** What the form's calendar is drawn from. */
  keepWeek: KeepWeek;
}) {
  const language = await viewerLanguage();
  const said = words(language, "kept-time");
  const lengthWords = words(language, "lengths");
  return (
    <section className="mt-10" data-kept-times>
      {/* The heading alone: no sentence under it (the founder, 25 December 2026). */}
      <h2 className="text-lg font-semibold">{said.title}</h2>
      {keepFor.length === 0 ? (
        <p className="mt-3 text-sm">{said.noPeople}</p>
      ) : (
        // The person's card, and a calendar for the time (plans/97). What it sends is held to every rule of plans/56 by the step it always was.
        <KeepTime
          owner={owner}
          // The date of the last call stands beside the name, so two people with one name can be told apart (plans/75-easier-to-use.md, choice U). Who is chosen is the value, never the words.
          people={keepFor.map((person) => ({ id: person.userId, words: keptPersonSaid(language, timeZone, person) }))}
          timeZone={timeZone}
          today={today}
          startLabel={keptStartSaid(language, timeZone)}
          lengths={lengths.map((minutes) => ({ minutes, words: lengthSaid(lengthWords, minutes, language) }))}
          firstLength={firstLength}
          week={keepWeek}
          texts={keepSaidFor(language, keepWeek.lead)}
        />
      )}
      {keptTimes.length > 0 && (
        <>
          <h3 className="mt-5 text-sm font-semibold">{said.listTitle}</h3>
          <ul className="mt-2 space-y-1 text-sm">
            {keptTimes.map((kept) => (
              <li key={kept.id} className="flex flex-wrap items-center gap-3">
                <span>{keptListSaid(language, timeZone, kept)}</span>
                <form action={removeKeptAction}>
                  <input type="hidden" name="id" value={kept.id} />
                  <button type="submit" className="underline underline-offset-2">
                    {keptRemoveSaid(language)}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
