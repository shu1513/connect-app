/**
 * What waits for a person's own choice (plans/142-what-waits-is-on-top.md, rule C), as the phone apps get it: the
 * website's rows (src/lib/booking/waiting-choices.ts) in the website's words, field by field. It decides nothing.
 *
 * Times a host proposed name the time she cannot do (plans/143-home-rows-say-what-they-are.md, rule C3): "Cannot do ",
 * the time that was asked for, a full stop, and the link "Proposed other times" (the founder, 17 December 2026). An app built before that plan draws
 * the same row from the same parts. (A proposal with no request behind it cannot exist; it would keep "Proposed
 * another time", as on the website.)
 *
 * `words`: the area "home" as said to the asker (plans/171, part 2, piece 2c). Each row's sentence is one whole
 * sentence with the moment in it, "Keeping <when></when> for you"; the apps are sent what stands before the moment
 * and what stands after it, and write the moment between the two on the phone's own clock.
 *
 * `invite`: an invitation's row as said to the asker (plans/171, part 3, piece 3o): "Invites you to a call." (the
 * area "invite") and "Choose a time" (the area "move-call"). A caller that hands in none gets English.
 */
import type { WaitingChoice } from "@/lib/booking/waiting-choices";
import { MOVE_CALL_WORDS } from "@/lib/booking/proposal-words";
import { aroundWhen, type HomeWords } from "@/lib/home/home-words";
import { INVITE_PAGE_WORDS } from "@/lib/home/invite-words";
import type { AppWaitingChoice } from "./types";

type ChoiceWords = Pick<HomeWords, "keeping" | "bookIt" | "cannotDo" | "proposed" | "proposedOther">;
type InviteRowWords = { homeLine: string; chooseTime: string };

const INVITE_ROW_ENGLISH: InviteRowWords = { homeLine: INVITE_PAGE_WORDS.homeLine, chooseTime: MOVE_CALL_WORDS.theirsChoose };

export function appChoices(words: ChoiceWords, choices: WaitingChoice[], photos?: ReadonlyMap<string, string>, invite: InviteRowWords = INVITE_ROW_ENGLISH): AppWaitingChoice[] {
  // The host's photo beside her name (the founder, 23 December 2026), by the row's own id; null: her letter.
  return choices.map((choice) => ({ ...rowOf(words, invite, choice), photoId: photos?.get(choice.id) ?? null }));
}

function rowOf(words: ChoiceWords, invite: InviteRowWords, choice: WaitingChoice): AppWaitingChoice {
  return (
    choice.kind === "kept"
      ? { id: choice.id, kind: "kept", name: choice.name, ...aroundWhen(words.keeping), at: choice.startsAt, button: words.bookIt, handle: choice.handle }
      : choice.invited
        ? // An invitation (plans/155): it stands in place of no time, so the row names none.
          { id: choice.id, kind: "proposal", name: choice.name, before: invite.homeLine, at: null, after: "", button: invite.chooseTime, handle: null }
        : { id: choice.id, kind: "proposal", name: choice.name, ...(choice.askedAt ? aroundWhen(words.cannotDo) : { before: words.proposed, after: "" }), at: choice.askedAt, button: words.proposedOther, handle: null }
  );
}
