"use client";

import { createContext, useContext } from "react";
import { HOST_REQUESTS_WORDS, type HostRequestsWords } from "@/lib/home/host-requests-words";
import { NOTES_WORDS, type NotesWords } from "@/lib/home/notes-words";
import { PEOPLE_WORDS, type PeopleWords } from "@/lib/home/people-words";
import { PERSON_WORDS, type PersonWords } from "@/lib/home/person-words";
import { SIGN_IN_WORDS, type SignInWords } from "@/lib/home/sign-in-words";
import { WE_TALKED_WORDS, type WeTalkedWords } from "@/lib/home/we-talked";

/**
 * What a host's notes and the lines about her and a customer say, as said to the reader: the sentences the small
 * parts below a call, a request or a person need, which run in the browser and cannot read a translation there.
 */
export type NotesSaidWords = {
  /** The area "notes": the page she writes on, "Add a note…", "Show more". */
  notes: NotesWords;
  /** "My notes with {name}" (the area "person"). */
  person: Pick<PersonWords, "notesWith">;
  /** "{name}'s page" and "{name}'s newest videos" (the area "people"). */
  people: Pick<PeopleWords, "page" | "videosTitle">;
  /** "We talked 7 times · Since March" (the area "we-talked"). */
  weTalked: WeTalkedWords;
  /** "Saving…" and "Something went wrong. Please try again." (the area "sign-in"). */
  signIn: Pick<SignInWords, "saving" | "wentWrong">;
  /** "ID confirmed", "My member" and "First call with me" beside a call she hosts (the area "host-requests", which wrote them first). */
  about: Pick<HostRequestsWords, "idConfirmed" | "myMember" | "firstCall">;
};

const ENGLISH_SAID: NotesSaidWords = { notes: NOTES_WORDS, person: PERSON_WORDS, people: PEOPLE_WORDS, weTalked: WE_TALKED_WORDS, signIn: SIGN_IN_WORDS, about: HOST_REQUESTS_WORDS };

const Told = createContext<NotesSaidWords>(ENGLISH_SAID);

/**
 * A host's notes in the reader's language, for the parts of a page that run in the browser
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3t). Her latest note, "Add a note…", "Sam's page",
 * "Sam's newest videos" and what she is told about the customer of a call ("ID confirmed", "My member", "First call
 * with me") are drawn in many places (the home page's calendar, a request's row, a call's page,
 * the box of people asking right now, which is on every page), so the frame around all pages says their
 * sentences once (src/app/layout.tsx, with `notesSaid`, src/lib/people/notes-said.ts), as it says the page's
 * language; a part asks with `useNotesSaid`. English where nothing was said.
 */
export function NotesSaid({ said, children }: { said: NotesSaidWords; children: React.ReactNode }) {
  return <Told value={said}>{children}</Told>;
}

export function useNotesSaid(): NotesSaidWords {
  return useContext(Told);
}
