/**
 * The words of the call room in one reader's language, as the functions in ./room-words.ts take them
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2l).
 *
 * A file of its own because it reads the translation files from the disk (src/words/areas.ts), which
 * ./room-words.ts never does: that one is plain, runs in the browser too, and says English when it is handed
 * `ENGLISH_ROOM`.
 *
 * For the server only.
 */
import type { Language } from "@/lib/home/languages";
import { words } from "@/words/areas";
import type { RoomSaid } from "./room-words";

export function roomSaid(language: Language): RoomSaid {
  return { room: words(language, "room"), language };
}
