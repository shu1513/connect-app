/**
 * What waits for a person's own choice (plans/142-what-waits-is-on-top.md, rule C), as the phone apps get it: the
 * website's rows (src/lib/booking/waiting-choices.ts) in the website's words, field by field. It decides nothing.
 *
 * Times a host proposed name the time she cannot do (plans/143-home-rows-say-what-they-are.md, rule C3): "Cannot do ",
 * the time that was asked for, a full stop, and the link "Proposed other times" (the founder, 17 December 2026). An app built before that plan draws
 * the same row from the same parts. (A proposal with no request behind it cannot exist; it would keep "Proposed
 * another time", as on the website.)
 */
import type { WaitingChoice } from "@/lib/booking/waiting-choices";
import { INVITE_WORDS } from "@/lib/booking/proposal-words";
import { HOME_LIST_WORDS } from "@/lib/home/words";
import type { AppWaitingChoice } from "./types";

export function appChoices(choices: WaitingChoice[], photos?: ReadonlyMap<string, string>): AppWaitingChoice[] {
  // The host's photo beside her name (the founder, 23 December 2026), by the row's own id; null: her letter.
  return choices.map((choice) => ({ ...rowOf(choice), photoId: photos?.get(choice.id) ?? null }));
}

function rowOf(choice: WaitingChoice): AppWaitingChoice {
  return (
    choice.kind === "kept"
      ? { id: choice.id, kind: "kept", name: choice.name, before: HOME_LIST_WORDS.keeping, at: choice.startsAt, after: HOME_LIST_WORDS.keptFor, button: HOME_LIST_WORDS.bookIt, handle: choice.handle }
      : choice.invited
        ? // An invitation (plans/155): it stands in place of no time, so the row names none.
          { id: choice.id, kind: "proposal", name: choice.name, before: INVITE_WORDS.homeLine, at: null, after: "", button: INVITE_WORDS.homeButton, handle: null }
        : { id: choice.id, kind: "proposal", name: choice.name, before: choice.askedAt ? HOME_LIST_WORDS.cannotDo : HOME_LIST_WORDS.proposed, at: choice.askedAt, after: choice.askedAt ? HOME_LIST_WORDS.cannotDoEnd : "", button: HOME_LIST_WORDS.proposedOther, handle: null }
  );
}
