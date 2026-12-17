/**
 * What waits for a person's own choice (plans/142-what-waits-is-on-top.md, rule C), as the phone apps get it: the
 * website's rows (src/lib/booking/waiting-choices.ts) in the website's words, field by field. It decides nothing.
 */
import type { WaitingChoice } from "@/lib/booking/waiting-choices";
import { HOME_LIST_WORDS } from "@/lib/home/words";
import type { AppWaitingChoice } from "./types";

export function appChoices(choices: WaitingChoice[]): AppWaitingChoice[] {
  return choices.map((choice) =>
    choice.kind === "kept"
      ? { id: choice.id, kind: "kept", name: choice.name, before: HOME_LIST_WORDS.keeping, at: choice.startsAt, after: HOME_LIST_WORDS.keptFor, button: HOME_LIST_WORDS.bookIt, handle: choice.handle }
      : { id: choice.id, kind: "proposal", name: choice.name, before: HOME_LIST_WORDS.proposed, at: null, after: "", button: HOME_LIST_WORDS.chooseTime, handle: null },
  );
}
