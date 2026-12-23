import Link from "next/link";
import { Fragment } from "react";
import { CHECK_IN_WORDS, isBellKind, nameJoin, type Reminder } from "@/lib/home/check-in";
import { personPage } from "@/lib/home/we-talked";

/** The page about a person, with her notes about them open (plans/158-check-in.md; a page of their own since plans/164-we-talked.md). */
export const personBox = (customerId: string) => personPage(customerId, true);

/**
 * What a reminder says in its yellow row on her home page (plans/158-check-in.md, plans/159-reminders-on-the-calendar.md).
 *
 * The bell's kind, one person and no words: "Check in with Sam", all of it one link to Sam's box. With words of
 * her own: her words, and under them the names, each a link to that person's box. With no words and several
 * people: "Check in with Sam and Priya", each name a link. With nobody: her words alone, and nothing to open.
 * Nothing else is said: no sentence about what a reminder is.
 */
export function ReminderWords({ reminder }: { reminder: Reminder }) {
  const { text, people } = reminder;
  if (isBellKind(reminder)) {
    return (
      <Link href={personBox(people[0].id)} className="inline-flex min-h-11 min-w-0 flex-1 items-center font-bold underline-offset-2 hover:underline">
        <span className="break-words">{CHECK_IN_WORDS.due(people[0].name)}</span>
      </Link>
    );
  }
  const worded = text !== "";
  return (
    <div className="min-w-0 flex-1 py-2.5">
      {worded && (
        <p className="font-bold break-words" data-check-in-text>
          {text}
        </p>
      )}
      {people.length > 0 && (
        <p className={`break-words ${worded ? "mt-0.5" : "font-bold"}`} data-check-in-people>
          {!worded && `${CHECK_IN_WORDS.dueLead} `}
          {people.map((person, index) => (
            <Fragment key={person.id}>
              {worded ? (index > 0 ? ", " : "") : nameJoin(index, people.length)}
              <Link href={personBox(person.id)} className="underline underline-offset-2">
                {person.name}
              </Link>
            </Fragment>
          ))}
        </p>
      )}
    </div>
  );
}
