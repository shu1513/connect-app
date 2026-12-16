"use server";

import { redirect } from "next/navigation";
import { invite, takeBackInvitation } from "@/lib/membership/join";
import { MembershipError } from "@/lib/membership/rules";
import { withNotice } from "@/lib/notice";
import { NoteChangedError, NoteError, saveHostNote } from "@/lib/people/contacts";
import { removeDatedNote } from "@/lib/people/dated-notes";
import { DATED_NOTE_WORDS, NOTE_PAGE_WORDS } from "@/lib/people/note-rules";
import { CONTACTS_WORDS } from "@/lib/people/people-words";
import { safeNext } from "@/lib/safe-next";
import { getUser, requireActiveUser, requireUser } from "@/lib/session";

/** What the notes page is answered when it saves (src/components/note-page.tsx). `stop`: saving again from this page cannot help. */
export type NoteSaved = { ok: true; stored: string | null } | { ok: false; error: string; stop: boolean };

/**
 * A host's notes page saves itself (plans/139-a-persons-box-and-notes.md, rule 6). Who may keep a note about whom
 * is decided in saveHostNote, with the logged-in person as the host; it answers in place, with the note as it is
 * now stored.
 *
 * Everything in `input` comes from the browser. `shown` (the note as that page last knew it stored) is only ever
 * compared with the stored note. `hostId` is who the page was drawn for: when someone else is signed in by now
 * (another tab signed in as another host), nothing is saved, so a note never lands in another host's notepad.
 */
export async function saveNoteNow(input: { hostId: string; customerId: string; text: string; shown: string | null }): Promise<NoteSaved> {
  const given = (input ?? {}) as Record<string, unknown>;
  if (typeof given.hostId !== "string" || typeof given.customerId !== "string" || typeof given.text !== "string" || (given.shown !== null && typeof given.shown !== "string")) return { ok: false, error: NOTE_PAGE_WORDS.wentWrong, stop: false };
  // Asked without sending the browser to the login page: someone whose login ran out while they were typing keeps what they typed.
  const user = await getUser();
  if (!user) return { ok: false, error: NOTE_PAGE_WORDS.signedOut, stop: false };
  if (user.id !== given.hostId) return { ok: false, error: NOTE_PAGE_WORDS.someoneElse, stop: true };
  try {
    return { ok: true, stored: await saveHostNote({ hostId: user.id, customerId: given.customerId, text: given.text, shown: given.shown, now: new Date() }) };
  } catch (error) {
    if (error instanceof NoteError) return { ok: false, error: error.message, stop: error instanceof NoteChangedError };
    // Never the error itself: a database error carries the statement's values, which here are the note that was
    // typed and the note that was stored. Only what kind of error it was is written down.
    const code = (error as { cause?: { code?: unknown } } | null)?.cause?.code;
    console.error(`[contacts] could not save a note (${error instanceof Error ? error.name : "unknown error"}${typeof code === "string" ? `, database code ${code}` : ""})`);
    return { ok: false, error: NOTE_PAGE_WORDS.wentWrong, stop: false };
  }
}

/** A host removes one of her dated notes, on her calendar (the form that wrote one went with plans/139, rule 8). Only her own, and only one she may read right now (removeDatedNote). */
export async function removeDatedNoteAction(formData: FormData) {
  const user = await requireUser();
  const back = safeNext(String(formData.get("back") ?? "/contacts"));
  const removed = await removeDatedNote({ hostId: user.id, id: String(formData.get("id") ?? "") });
  redirect(withNotice(back, removed ? DATED_NOTE_WORDS.removed : DATED_NOTE_WORDS.gone));
}

function membershipProblem(error: unknown): string {
  if (error instanceof MembershipError) return error.message;
  console.error("[membership] an invitation action failed", error);
  return CONTACTS_WORDS.wentWrong;
}

/**
 * A host invites someone she has had a call with to her membership. Who may be invited, the room
 * it needs and everything else is decided in `invite`; the form only names the person.
 */
export async function inviteAction(formData: FormData) {
  const user = await requireActiveUser();
  let notice: string = CONTACTS_WORDS.invited;
  try {
    await invite({ hostId: user.id, customerId: String(formData.get("customerId") ?? ""), now: new Date() });
  } catch (error) {
    notice = membershipProblem(error);
  }
  redirect(withNotice("/contacts", notice));
}

/** The host takes an invitation back, until it is accepted. Only her own: `takeBackInvitation` checks whose it is. */
export async function takeBackInviteAction(formData: FormData) {
  const user = await requireActiveUser();
  let notice: string = CONTACTS_WORDS.takenBack;
  try {
    await takeBackInvitation({ hostId: user.id, membershipId: String(formData.get("membershipId") ?? ""), now: new Date() });
  } catch (error) {
    notice = membershipProblem(error);
  }
  redirect(withNotice("/contacts", notice));
}
