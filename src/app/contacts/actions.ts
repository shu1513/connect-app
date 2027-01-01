"use server";

import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { HoursAnswer } from "@/app/host/calendar/actions";
import { CalendarError, calendarOf, saveHours, type HoursSet } from "@/lib/booking/calendar";
import { refusedFor } from "@/lib/booking/hours-refused";
import { type CheckIn, checkInToday, isCheckInWhen, type ReminderPerson } from "@/lib/home/check-in";
import type { Language } from "@/lib/home/languages";
import { viewerLanguage } from "@/lib/language";
import { personPage } from "@/lib/home/we-talked";
import { addTimeThenInvite } from "@/lib/membership/add-time-invite";
import { hostRefusalSaid, hostSaidIn } from "@/lib/membership/host-said";
import { makeFirstMembership } from "@/lib/membership/first-membership-step";
import { invite, takeBackInvitation } from "@/lib/membership/join";
import { firstMembershipAt, membershipRow, membershipTyped } from "@/lib/membership/row-address";
import { MembershipError } from "@/lib/membership/rules";
import { withNotice } from "@/lib/notice";
import { callForParticipant } from "@/lib/payments/access";
import { addReminder, checkInsAbout, peopleToRemind, ReminderError, removeCheckIn, setCheckIn, takeOffCheckIn } from "@/lib/people/check-ins";
import { saveCallNote } from "@/lib/people/call-notes";
import { NoteChangedError, NoteError, saveHostNote } from "@/lib/people/contacts";
import { hideFollowUp } from "@/lib/people/follow-up";
import { hideNotLately } from "@/lib/people/not-lately";
import { removeDatedNote } from "@/lib/people/dated-notes";
import { DATED_NOTES_WORDS } from "@/lib/people/dated-note-words";
import { safeNext } from "@/lib/safe-next";
import { getUser, requireActiveUser, requireUser } from "@/lib/session";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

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
 *
 * What it answers with is said in the language of whoever looks (plans/171, piece 3t): a refusal's own sentence
 * (the area "notes-refusals"), and the page's sentences (the area "notes").
 */
export async function saveNoteNow(input: { hostId: string; customerId: string; callId?: string; text: string; shown: string | null }): Promise<NoteSaved> {
  const language = await viewerLanguage();
  const said = words(language, "notes");
  const wentWrong = words(language, "sign-in").wentWrong;
  const given = (input ?? {}) as Record<string, unknown>;
  if (typeof given.hostId !== "string" || typeof given.customerId !== "string" || (given.callId !== undefined && typeof given.callId !== "string") || typeof given.text !== "string" || (given.shown !== null && typeof given.shown !== "string")) return { ok: false, error: wentWrong, stop: false };
  // Asked without sending the browser to the login page: someone whose login ran out while they were typing keeps what they typed.
  const user = await getUser();
  if (!user) return { ok: false, error: said.signedOut, stop: false };
  if (user.id !== given.hostId) return { ok: false, error: said.someoneElse, stop: true };
  try {
    // With a call named, it is that call's own note (plans/164, rule 11): who the customer is comes from the call, never from the browser.
    if (given.callId !== undefined) return { ok: true, stored: await saveCallNote({ hostId: user.id, callId: given.callId, text: given.text, shown: given.shown, now: new Date() }) };
    return { ok: true, stored: await saveHostNote({ hostId: user.id, customerId: given.customerId, text: given.text, shown: given.shown, now: new Date() }) };
  } catch (error) {
    if (error instanceof NoteError) return { ok: false, error: refusalSaid(error, language), stop: error instanceof NoteChangedError };
    // Never the error itself: a database error carries the statement's values, which here are the note that was
    // typed and the note that was stored. Only what kind of error it was is written down.
    const code = (error as { cause?: { code?: unknown } } | null)?.cause?.code;
    console.error(`[contacts] could not save a note (${error instanceof Error ? error.name : "unknown error"}${typeof code === "string" ? `, database code ${code}` : ""})`);
    return { ok: false, error: wentWrong, stop: false };
  }
}

/**
 * "Next week" or "Next month" behind the bell in a person's box (plans/158-check-in.md): the reminder is saved in
 * place of the one she had about that person alone, and the box is answered in place with the nearest reminder
 * that person is on now (plans/159: an earlier one, when she has one). Who may have one about whom is decided in
 * `setCheckIn`, with the logged-in person as the host.
 *
 * Everything in `input` comes from the browser. `hostId` is who the box was drawn for: when someone else is signed
 * in by now, nothing is saved, as for a note.
 */
export async function setCheckInNow(input: { hostId: string; customerId: string; when: string }): Promise<{ ok: true; checkIn: CheckIn } | { ok: false; error: string }> {
  const given = (input ?? {}) as Record<string, unknown>;
  // What a step is refused with, in her language (plans/171, part 3, piece 3r): the area "reminder-refusals".
  const language = await viewerLanguage();
  const no = words(language, "reminder-refusals");
  if (typeof given.hostId !== "string" || typeof given.customerId !== "string" || !isCheckInWhen(given.when)) return { ok: false, error: no.wentWrong };
  const user = await getUser();
  if (!user || user.id !== given.hostId) return { ok: false, error: no.signedOut };
  const now = new Date();
  try {
    const checkIn = await setCheckIn({ hostId: user.id, customerId: given.customerId, when: given.when, today: checkInToday(user.timeZone, now), now });
    // Her home page may have shown the one this took the place of: a step back to it is drawn afresh.
    revalidatePath("/");
    return { ok: true, checkIn };
  } catch (error) {
    if (error instanceof NoteError) return { ok: false, error: no.notAllowed };
    console.error(`[contacts] could not set a reminder (${error instanceof Error ? error.name : "unknown error"})`);
    return { ok: false, error: no.wentWrong };
  }
}

/**
 * "Remove" beside "Reminder: Dec 28" in a person's box: that person is taken off that one reminder of hers, by its
 * number; it goes when they were the only one on it, and stays for the others otherwise (plans/159). The box is
 * answered with the nearest reminder that person is on now: none, or the next one, or, when the box was an old one
 * and she has set one afresh since, that newer one, which was not removed.
 */
export async function removeCheckInNow(input: { hostId: string; customerId: string; id: string }): Promise<{ ok: true; checkIn: CheckIn | null } | { ok: false; error: string }> {
  const given = (input ?? {}) as Record<string, unknown>;
  // What a step is refused with, in her language (plans/171, part 3, piece 3r): the area "reminder-refusals".
  const language = await viewerLanguage();
  const no = words(language, "reminder-refusals");
  if (typeof given.hostId !== "string" || typeof given.customerId !== "string" || typeof given.id !== "string") return { ok: false, error: no.wentWrong };
  const user = await getUser();
  if (!user || user.id !== given.hostId) return { ok: false, error: no.signedOut };
  try {
    await takeOffCheckIn({ hostId: user.id, id: given.id, customerId: given.customerId });
    revalidatePath("/");
    return { ok: true, checkIn: (await checkInsAbout(user.id, [given.customerId])).get(given.customerId) ?? null };
  } catch (error) {
    console.error(`[contacts] could not remove a reminder (${error instanceof Error ? error.name : "unknown error"})`);
    return { ok: false, error: no.wentWrong };
  }
}

/**
 * "Save" in the box "Reminder" on her calendar (plans/159-reminders-on-the-calendar.md): a reminder for a day, with
 * words of her own and the people she linked. Who may have one, about whom, for which day and how many is decided
 * in `addReminder`, with the logged-in person as the host; the box is answered in place, and her home page is
 * drawn again with the mark on its day.
 *
 * Everything in `input` comes from the browser. `hostId` is who the calendar was drawn for: when someone else is
 * signed in by now, nothing is saved, as for a note.
 */
export async function addReminderNow(input: { hostId: string; day: string; text: string; customerIds: string[] }): Promise<{ ok: true } | { ok: false; error: string }> {
  const given = (input ?? {}) as Record<string, unknown>;
  // What a step is refused with, in her language (plans/171, part 3, piece 3r): the area "reminder-refusals".
  const language = await viewerLanguage();
  const no = words(language, "reminder-refusals");
  const user = await getUser();
  if (!user || typeof given.hostId !== "string" || user.id !== given.hostId) return { ok: false, error: no.signedOut };
  const now = new Date();
  try {
    await addReminder({ hostId: user.id, day: given.day, text: given.text, customerIds: given.customerIds, today: checkInToday(user.timeZone, now), now });
    revalidatePath("/");
    return { ok: true };
  } catch (error) {
    if (error instanceof ReminderError) return { ok: false, error: refusalSaid(error, language) };
    // Never the error itself: a database error carries the statement's values, which here are her words.
    console.error(`[contacts] could not save a reminder (${error instanceof Error ? error.name : "unknown error"})`);
    return { ok: false, error: no.wentWrong };
  }
}

/** "Add a person" in that box: the people a reminder of hers can be about (`peopleToRemind`), for the logged-in person only. Nobody for anyone else. */
export async function reminderPeopleNow(hostId: string): Promise<ReminderPerson[]> {
  const user = await getUser();
  if (!user || user.id !== hostId) return [];
  return peopleToRemind(user.id, new Date());
}

/** "Done" on the row "Check in with Sam" on her home page: that one reminder of hers is taken away, and the page is drawn again where she is. Nothing is said. */
export async function doneCheckInAction(formData: FormData) {
  const user = await requireUser();
  await removeCheckIn({ hostId: user.id, id: String(formData.get("id") ?? "") });
  revalidatePath("/");
}

/**
 * "×" on the row "Haven't called lately" (plans/158, rule 5): she takes this person off the row until he has had
 * another call with her. She stays on her home page. Someone who was never her customer changes nothing.
 */
export async function hideNotLatelyAction(formData: FormData) {
  const user = await requireUser();
  await hideNotLately(user.id, String(formData.get("customerId") ?? ""), new Date());
  revalidatePath("/");
}

/**
 * "×" on the row "Follow up" (plans/168-follow-up.md): she takes this person off the row. She stays on her home
 * page. Someone who was never her customer changes nothing.
 */
export async function hideFollowUpAction(formData: FormData) {
  const user = await requireUser();
  await hideFollowUp(user.id, String(formData.get("customerId") ?? ""), new Date());
  revalidatePath("/");
}

/**
 * A host removes one of her dated notes, on her calendar (the form that wrote one went with plans/139, rule 8). Only her own, and only one she may read right now (removeDatedNote).
 * What happened travels to her home page as a notice, in English; the page says it again in her language (plans/171, piece 3s: the area "dated-notes").
 */
export async function removeDatedNoteAction(formData: FormData) {
  const user = await requireUser();
  const back = safeNext(String(formData.get("back") ?? "/contacts"));
  const removed = await removeDatedNote({ hostId: user.id, id: String(formData.get("id") ?? "") });
  redirect(withNotice(back, removed ? DATED_NOTES_WORDS.removed : DATED_NOTES_WORDS.gone));
}

/** Back to the page about the person a form stood on (plans/164-we-talked.md, rule 17). The page decides again whether she may open it. */
const toPerson = (personId: string): string => (/^[A-Za-z0-9_-]{1,64}$/.test(personId) ? personPage(personId) : "/contacts");

/** What an invitation's step was refused with, in the language of the host who looks: the refusal's own sentence, with a length of time in it written her way. */
function membershipProblem(error: unknown, language: Language): string {
  if (error instanceof MembershipError) return hostRefusalSaid(error, language);
  console.error("[membership] an invitation action failed", error);
  return words(language, "call").wentWrong;
}

/**
 * "Create membership" in the box on the page about a person (plans/199-first-membership-after-a-call.md; the
 * founder, 31 December 2026: "Add it"): a host who has no membership makes her first one, there, exactly as on the
 * page after a call (src/app/calls/[id]/actions.ts). Saved, she is back on that person's page with the question
 * before an invitation open; a refusal is said in the box, with what she typed still in its fields.
 */
export async function createMembershipForPersonAction(formData: FormData) {
  const user = await requireActiveUser();
  const here = toPerson(String(formData.get("customerId") ?? ""));
  // A tab left open while someone else signed in in this browser saves nothing to that other account.
  if (here === "/contacts" || formData.get("owner") !== user.id) redirect(here);
  const typed = membershipTyped(formData.get("price"), formData.get("minutes"));
  const step = await makeFirstMembership({ hostId: user.id, typed, language: await viewerLanguage() });
  redirect(step.kind === "saved" ? `${here}?invite=1` : step.kind === "row" ? membershipRow(typed, "ask-on") : withNotice(firstMembershipAt(here, typed, "open"), step.said));
}

/** "Add members-only hours" in that box: the page again, with her calendar over it and what she typed still in the fields. Nothing is saved. */
export async function openMemberHoursForPersonAction(formData: FormData) {
  await requireActiveUser();
  const here = toPerson(String(formData.get("customerId") ?? ""));
  redirect(here === "/contacts" ? here : firstMembershipAt(here, membershipTyped(formData.get("price"), formData.get("minutes")), "hours"));
}

/**
 * A host invites someone she has had a call with to her membership. Who may be invited, the room
 * it needs and everything else is decided in `invite`; the form only names the person.
 */
export async function inviteAction(formData: FormData) {
  const user = await requireActiveUser();
  const language = await viewerLanguage();
  let notice: string = hostSaidIn(language).invited;
  const customerId = String(formData.get("customerId") ?? "");
  try {
    await invite({ hostId: user.id, customerId, now: new Date(), message: formData.get("message") });
  } catch (error) {
    notice = membershipProblem(error, language);
  }
  redirect(withNotice(toPerson(customerId), notice));
}

/** The host takes an invitation back, until it is accepted. Only her own: `takeBackInvitation` checks whose it is. */
export async function takeBackInviteAction(formData: FormData) {
  const user = await requireActiveUser();
  const language = await viewerLanguage();
  let notice: string = hostSaidIn(language).invitationTakenBack;
  try {
    await takeBackInvitation({ hostId: user.id, membershipId: String(formData.get("membershipId") ?? ""), now: new Date() });
  } catch (error) {
    notice = membershipProblem(error, language);
  }
  redirect(withNotice(toPerson(String(formData.get("person") ?? "")), notice));
}

/** What saving her hours, or inviting with too little time left for her members, was refused with, in the language of the host who looks. */
async function calendarRefusalSaid(error: CalendarError): Promise<string> {
  const language = await viewerLanguage();
  return refusalSaid(refusedFor(error, language), language);
}

/**
 * "Save and invite Sam" in the box "Invite Sam" (plans/163-add-time-then-invite.md): what she painted on the calendar
 * of her hours is saved, and the person is invited. Answered as Save on that calendar is, on the spot: the page is
 * drawn again in the same answer, and then says that the person is invited.
 *
 * `target` was bound when the page was drawn, and comes back from the browser like everything else: the person by
 * their id (her list of people), or the call whose customer it is (the page after a call, only for its host). Whether
 * she may invite them at all is decided in `invite`. `owner`: whose page sends, as for Save on the calendar of hours.
 */
export async function inviteWithHoursAction(target: { customerId?: string; callId?: string }, owner: string, set: HoursSet): Promise<HoursAnswer> {
  const user = await getUser();
  // What this answers is said in her language (plans/171, part 4, piece 4d).
  const language = await viewerLanguage();
  const said = hostSaidIn(language);
  if (!user) return { refused: words(language, "kept-time").signedOut };
  if (user.id !== owner) return { refused: said.otherAccount };
  if (user.paused) redirect("/paused");
  const given = (target ?? {}) as Record<string, unknown>;
  let customerId = typeof given.customerId === "string" ? given.customerId : null;
  if (typeof given.callId === "string") {
    const access = await callForParticipant(given.callId, user.id);
    customerId = access && access.role === "host" ? access.call.customerId : null;
  }
  if (!customerId) return { refused: said.wrong };
  try {
    await addTimeThenInvite({
      hostId: user.id,
      customerId,
      save: async () => {
        await calendarOf(user.id, user.timeZone);
        // (Dates she takes off here are looked at like on her calendar, plans/191, rule 2: this box cannot show that step, so nothing is saved and it says why.)
        const answer = await saveHours(user.id, set, undefined, new Date(), { knows: true });
        return "ask" in answer || "askDates" in answer ? "ask" : "saved";
      },
    });
  } catch (error) {
    // Her hours are saved and the invitation was refused (invited too often, say): the box may have no reason to be
    // there any more, so the page she came from says why, as a press on the plain button does.
    if (error instanceof MembershipError) redirect(withNotice(typeof given.callId === "string" ? `/calls/${given.callId}/results` : toPerson(customerId), hostRefusalSaid(error, language)));
    // Her hours were refused: nothing was saved, and the box says why.
    refresh();
    // (In her language: the refusal's own sentence, with a day or a length in it written her way, as on "Available hours".)
    if (error instanceof CalendarError) return { refused: await calendarRefusalSaid(error) };
    console.error("[membership] could not add time and invite", error);
    return { refused: said.wrong };
  }
  refresh();
  return { saved: said.invited };
}
