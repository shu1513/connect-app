import Link from "next/link";
import { Fragment } from "react";
import { isBellKind, type Reminder } from "@/lib/home/check-in";
import { dueParts, dueSaid, namesParts, type ReminderSaid } from "@/lib/home/reminder-words";
import { personPage } from "@/lib/home/we-talked";

/** The page about a person, with her notes about them open (plans/158-check-in.md; a page of their own since plans/164-we-talked.md). */
export const personBox = (customerId: string) => personPage(customerId);

/**
 * What a reminder says in its yellow row on her home page (plans/158-check-in.md, plans/159-reminders-on-the-calendar.md).
 *
 * The bell's kind, one person and no words: "Check in with Sam", all of it one link to Sam's box. With words of
 * her own: her words, and under them the names, each a link to that person's box. With no words and several
 * people: "Check in with Sam and Priya", each name a link. With nobody: her words alone, and nothing to open.
 * Nothing else is said: no sentence about what a reminder is.
 *
 * `said`: the area "reminders" in her language (plans/171, part 3, piece 3r). "Check in with …" is one sentence,
 * cut around its names, so a language puts the names where they belong and joins them its own way.
 */
export function ReminderWords({ reminder, said }: { reminder: Reminder; said: ReminderSaid }) {
  const { text, people } = reminder;
  if (isBellKind(reminder)) {
    return (
      <Link href={personBox(people[0].id)} className="inline-flex min-h-11 min-w-0 flex-1 items-center font-bold underline-offset-2 hover:underline">
        <span className="break-words">{dueSaid(said, [people[0].name])}</span>
      </Link>
    );
  }
  const worded = text !== "";
  return (
    <div className="min-w-0 flex-1 py-2.5">
      {worded && (
        <p className="font-bold break-words" dir="auto" data-check-in-text>
          {text}
        </p>
      )}
      {people.length > 0 && (
        <p className={`break-words ${worded ? "mt-0.5" : "font-bold"}`} data-check-in-people>
          {(worded ? namesParts(said, people.length) : dueParts(said, people.length)).map((part, index) =>
            typeof part === "string" ? (
              <Fragment key={index}>{part}</Fragment>
            ) : (
              <Link key={index} href={personBox(people[part].id)} className="underline underline-offset-2">
                {people[part].name}
              </Link>
            ),
          )}
        </p>
      )}
    </div>
  );
}
