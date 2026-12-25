import { removeDatedNoteFor, writeDatedNoteFor } from "@/lib/app-door/dated-notes";
import { answer, appRequest, refuse, refuseWith } from "@/lib/app-door/gate";
import { checkInSet, contactByKey, contactKey, contactsFor, inviteFor, openInvitationByMark } from "@/lib/app-door/people";
import { mayInApp } from "@/lib/app-door/rules";
import { switchesForApps } from "@/lib/app-door/start";
import type { AppCheckInSaved, AppNotLatelyHidden, AppNoteSaved } from "@/lib/app-door/types";
import { CalendarError } from "@/lib/booking/calendar";
import { refusedFor } from "@/lib/booking/hours-refused";
import { takeBackInvitation } from "@/lib/membership/join";
import { hostSaidIn } from "@/lib/membership/host-said";
import { MEMBERSHIP_REFUSALS } from "@/lib/membership/refusal-words";
import { membershipRefusedFor } from "@/lib/membership/refused";
import { MembershipError } from "@/lib/membership/rules";
import { checkInToday, isCheckInWhen } from "@/lib/home/check-in";
import { checkInsAbout, setCheckIn, takeOffCheckIn } from "@/lib/people/check-ins";
import { NoteError, saveHostNote } from "@/lib/people/contacts";
import { hideFollowUp } from "@/lib/people/follow-up";
import { hideNotLately } from "@/lib/people/not-lately";
import { reminderSaidIn } from "@/lib/people/reminder-said";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

/**
 * A host's steps with one person on "People I have talked to", from the phone app
 * (plans/45-phone-apps/17-contacts-and-following.md), on the very functions the website's page
 * uses:
 *
 *   POST /api/app/contacts/[key]/note       { text, shown }    her private note about them
 *   POST /api/app/contacts/[key]/dated-note         { day, text }  a note with a date about them
 *   POST /api/app/contacts/[key]/dated-note-remove  { id }         remove one of her dated notes about them
 *                                                                  (plans/69-home-page-in-order.md, part 6)
 *   POST /api/app/contacts/[key]/check-in         { when }     "Next week" or "Next month": her reminder to check in
 *   POST /api/app/contacts/[key]/check-in-remove  { id }       "Remove" and "Done": that one reminder of hers
 *                                                              (plans/158-check-in.md, part 2)
 *   POST /api/app/contacts/[key]/not-lately-hide  {}           "×" on the row "Haven't called lately": off the row
 *                                                              until their next call with her (plans/158, part 4)
 *   POST /api/app/contacts/[key]/follow-up-hide   {}           "×" on the row "Follow up": off that row
 *                                                              (plans/168-follow-up.md)
 *   POST /api/app/contacts/[key]/invite     {} or { hours }    invite them to her membership; with the hours she
 *                                                               painted on "Invite Sam", those are saved first (plans/163)
 *   POST /api/app/contacts/[key]/take-back  { invitation }     take the invitation back
 *
 * `key` is the mark the list sent for the person. The host is whoever is signed in, never
 * something that was sent. A note, also one with a date, can be saved by a paused host too, as on the website; inviting
 * and taking back are for an account that is not paused, and only while memberships are fully on
 * for the apps.
 *
 * Every step is only for someone who was her CUSTOMER in a call that took place: where the
 * website's page has its note box and its buttons. That is asked before the function underneath
 * is called, so someone who was only ever her host can neither be noted about nor invited, and a
 * refusal of the function underneath never tells her anything about such a person.
 *
 * One step asks less: "dated-note-remove". Her calendar on the home screen shows a note about
 * anyone she could write one about, also someone whose only call with her was cancelled (the
 * call's own screen has the form), who is not on this list. So that step names the note by its
 * id, and only checks that it is one of hers about the person the mark stands for.
 *
 * (Her notes for each call with a person are read at GET /api/app/contacts/[key]/notes, and a call's own note is
 * saved at the call's address, POST /api/app/calls/[id]/call-note: plans/164.)
 *
 * A note answers with the note as it is now stored; a step with a reminder, with the reminder she
 * has about that person now; "×" with whether the person was taken off. The other two answer with the list read again and the website's
 * sentence for what was done.
 */
export async function POST(request: Request, context: { params: Promise<{ key: string; step: string }> }) {
  const { key, step } = await context.params;
  const inviting = step === "invite" || step === "take-back";
  const asked = await appRequest(request, inviting ? "active" : "member");
  if (asked instanceof Response) return asked;
  const reminding = step === "check-in" || step === "check-in-remove";
  if (!inviting && !reminding && step !== "note" && step !== "dated-note" && step !== "dated-note-remove" && step !== "not-lately-hide" && step !== "follow-up-hide") return refuse("not_found");
  const me = asked.person!;
  // (The two steps of a note with a date answer in the asker's language: plans/171, piece 3s.)
  if (step === "dated-note-remove") return removeDatedNoteFor(me.id, await request.json().catch(() => null), (about) => contactKey(me.id, about) === key, asked.language);
  // The apps' switch as the founder's own memberships switch leaves it, and THE rule, before anyone is looked up.
  const position = switchesForApps(asked.switches).memberships;
  if (inviting && !mayInApp(position, "host_sell")) return refuse("switched_off", undefined, undefined, asked.language);
  const now = new Date();
  const contact = await contactByKey(me.id, key, now);
  if (!contact || !contact.wasMyCustomer) return refuse("not_found");
  const sent: unknown = await request.json().catch(() => null);

  // Whether she may keep a note about this person, the day and the limits are decided in the function the website's form calls.
  if (step === "dated-note") return writeDatedNoteFor(me.id, contact.userId, sent, asked.language);

  // "×" on the row "Haven't called lately": the function the website's "×" calls decides whether anything is written.
  if (step === "not-lately-hide") {
    const body: AppNotLatelyHidden = { hidden: await hideNotLately(me.id, contact.userId, now) };
    return answer(body);
  }

  // "×" on the row "Follow up": the same, by the function the website's "×" there calls.
  if (step === "follow-up-hide") {
    const body: AppNotLatelyHidden = { hidden: await hideFollowUp(me.id, contact.userId, now) };
    return answer(body);
  }

  // "Remind me to check in": who may have a reminder about whom is decided in the functions the website's bell calls.
  if (reminding) {
    const given = (sent !== null && typeof sent === "object" ? sent : {}) as { when?: unknown; id?: unknown };
    if (step === "check-in" ? !isCheckInWhen(given.when) : typeof given.id !== "string") return refuse("not_valid");
    try {
      if (step === "check-in") await setCheckIn({ hostId: me.id, customerId: contact.userId, when: given.when as "week" | "month", today: checkInToday(me.timeZone, now), now });
      // Only a reminder the person the mark stands for is on: a number of another of her reminders removes nothing
      // here. They are taken off it; it goes when they were alone on it (plans/159).
      else await takeOffCheckIn({ hostId: me.id, id: given.id as string, customerId: contact.userId });
      // What she has about this person now: after "Remove" on a screen that was out of date, the newer one, which was not removed.
      // (Of the bell's kind only, as in the list: what an app of before plan 159 can show.)
      // And the nearest of any kind, for an app that knows the calendar's reminders (plans/159, part 3).
      // ("Reminder: Dec 28" in the asker's language: her reminders' own words.)
      const remind = reminderSaidIn(asked.language);
      const body: AppCheckInSaved = { set: checkInSet((await checkInsAbout(me.id, [contact.userId], "bell")).get(contact.userId), remind), any: checkInSet((await checkInsAbout(me.id, [contact.userId])).get(contact.userId), remind) };
      return answer(body);
    } catch (error) {
      if (error instanceof NoteError) return refuse("not_valid", words(asked.language, "reminder-refusals").notAllowed, undefined, asked.language);
      console.error(`[contacts] a reminder step failed for the app (${error instanceof Error ? error.name : "unknown error"})`);
      return refuse("not_valid", words(asked.language, "reminder-refusals").wentWrong, undefined, asked.language);
    }
  }

  if (step === "note") {
    const given = (sent !== null && typeof sent === "object" ? sent : {}) as { text?: unknown; shown?: unknown };
    if (typeof given.text !== "string" || (given.shown !== null && typeof given.shown !== "string")) return refuse("not_valid");
    try {
      // That the note is still the one the box was showing is decided there, in the same step as the writing.
      const stored = await saveHostNote({ hostId: me.id, customerId: contact.userId, text: given.text, shown: given.shown, now });
      // "Saved." is the word of "Notify me" (the area "notify"): a sentence stands once.
      const body: AppNoteSaved = { text: stored, words: words(asked.language, "notify").nowSaved };
      return answer(body);
    } catch (error) {
      // The refusal's own sentence, in the asker's language (the area "notes-refusals", plans/171, piece 3t).
      // After it, what became of what she typed: "Nothing was saved. What you typed is still in the box." (the area "host-requests", which wrote it first).
      if (error instanceof NoteError) return refuse("not_valid", `${refusalSaid(error, asked.language)} ${words(asked.language, "host-requests").noteNotSaved}`, undefined, asked.language);
      // Never the error itself: a database error carries the note that was typed. Only what kind of error it was.
      console.error(`[contacts] could not save a note from the app's list (${error instanceof Error ? error.name : "unknown error"})`);
      return refuse("not_valid", `${words(asked.language, "sign-in").wentWrong} ${words(asked.language, "host-requests").noteNotSaved}`, undefined, asked.language);
    }
  }

  try {
    // With { hours } from the screen "Invite Sam": her hours are saved first (plans/163).
    if (step === "invite") await inviteFor(me, position, contact.userId, sent, now);
    else {
      // Only the invitation the button was shown for. One that ran out, was answered, or was replaced by a newer one is not taken back.
      const open = await openInvitationByMark(me.id, contact.userId, (sent as { invitation?: unknown } | null)?.invitation, now);
      // (The sentence the taking back itself refuses with, src/lib/membership/join.ts: said from the sentence, in the asker's language.)
      if (!open) return refuseWith("not_valid", new MembershipError(MEMBERSHIP_REFUSALS.invitationAnswered), asked.language);
      // The invitation's own id goes along: the taking back compares it once more with the row locked, so an
      // invitation that replaced this one in the meantime is not the one that ends.
      const { membershipId, inviteId } = open;
      await takeBackInvitation({ hostId: me.id, membershipId, inviteId, now });
    }
  } catch (error) {
    // What her hours are refused with (the screen "Invite Sam" saves them first) knows its sentence, and is said in the asker's language.
    if (error instanceof CalendarError) return refuseWith("not_valid", refusedFor(error, asked.language), asked.language);
    // What a membership's own rules refuse an invitation with knows its sentence too: said in the asker's language, with a length of time in it written their way.
    if (error instanceof MembershipError) return refuseWith("not_valid", membershipRefusedFor(error, asked.language), asked.language);
    console.error("[membership] an invitation step failed for the app", error);
    return refuse("not_valid", hostSaidIn(asked.language).wrong, undefined, asked.language);
  }
  const write = asked.switches.appConversations && !asked.switches.conversationsOff;
  return answer(await contactsFor(me, position, new Date(), step === "invite" ? hostSaidIn(asked.language).invited : hostSaidIn(asked.language).invitationTakenBack, write, asked.language));
}
