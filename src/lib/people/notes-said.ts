/**
 * What a host's notes say, in the reader's language, for the parts of a page that run in the browser
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3t): the frame around all pages hands it over once
 * (src/app/layout.tsx), and a part reads it with `useNotesSaid` (src/components/notes-said.tsx). Only the
 * sentences those parts draw, field by field.
 */
import "server-only";
import type { NotesSaidWords } from "@/components/notes-said";
import type { Language } from "@/lib/home/languages";
import { words } from "@/words/areas";

export function notesSaid(language: Language): NotesSaidWords {
  const people = words(language, "people");
  const signIn = words(language, "sign-in");
  const requests = words(language, "host-requests");
  return {
    notes: words(language, "notes"),
    person: { notesWith: words(language, "person").notesWith },
    people: { page: people.page, videosTitle: people.videosTitle },
    weTalked: words(language, "we-talked"),
    signIn: { saving: signIn.saving, wentWrong: signIn.wentWrong },
    about: { idConfirmed: requests.idConfirmed, myMember: requests.myMember, firstCall: requests.firstCall },
  };
}
