/**
 * The stand-ins for a person whose name cannot be said, all of them together, in the reader's language
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3a).
 *
 * Each stands once, in the area that first needed it: part 2 put six into the areas of its screens, and piece 3a
 * added the rest to the area "person" (src/lib/home/person-words.ts). Nobody has to remember which area holds
 * which: a page or a door file asks here.
 *
 *   const who = standIns(language);
 *   say(W.hostWaits, { name: other?.name ?? who.customer.the }, language)
 *
 * Each person has the forms that are said of them somewhere: `a` as a heading ("A customer"), `the` and `this`
 * inside a sentence, `theFirst` and `thisFirst` at the start of one. No code makes one form out of another.
 *
 * For the server only, like ./areas.ts. The phone apps are sent a name or its stand-in with every answer.
 */
import type { Language } from "@/lib/home/languages";
import { words } from "./areas";

export type StandIns = {
  customer: { a: string; the: string; theFirst: string; this: string; thisFirst: string };
  host: { a: string; the: string; theFirst: string; this: string; thisFirst: string };
  /** The other person of a call, where the sentence is the same whoever reads it. */
  other: { the: string; theFirst: string };
  member: { the: string; theFirst: string };
};

export function standIns(language: Language): StandIns {
  const call = words(language, "call");
  const person = words(language, "person");
  return {
    customer: { a: person.aCustomer, the: call.theCustomer, theFirst: call.customerFirst, this: person.thisCustomer, thisFirst: person.thisCustomerFirst },
    host: { a: words(language, "following").namelessHost, the: call.theHost, theFirst: words(language, "room").theHost, this: person.thisHost, thisFirst: words(language, "request").thisHost },
    other: { the: person.theOther, theFirst: person.theOtherFirst },
    member: { the: person.theMember, theFirst: person.theMemberFirst },
  };
}
