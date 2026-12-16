# Plan 139: a person's box on "People you have talked to", and notes as one page

The founder, 16 December 2026, looking at "People you have talked to": "I really don't like this."
Each box was a name, a line of words and then two forms (the notepad with "Save", and "Notes with a
date" with its day and its text). The founder asked for the person's picture, name and handles
"just like how the host's profile picture/name/handles display", "Message" in place of "Write to
{name}", "a collapsable field of past calls", a note icon that opens the notes, no "Save" button
("on Apple, the notes I don't need to physically click save"), "Member" in place of "A member of
yours.", and "Notes with a date" removed for now. Then, about the notes: not "like filling in a job
application", but "like the notes you see on Mac or iPhone". I drew it into the real page in three
rounds of pictures; the founder: "build it carefully each part with the build flow".

## What a host sees

Maya opens "People you have talked to". Sam's box starts with his photo, his name and his connected
accounts, one under the other, as on a host's page. Under them: "Message" and a round button with a
pencil on paper. A small orange dot on that button says a note is already there. Then "Member" and
"Manage membership" (plan 138), and last "Past calls (3)".

A tap on the pencil opens her notes about Sam inside his box: one page with no boxes and no "Save".
An empty page shows grey words, "Write a note…". A page with text ends with a grey "Add a note…".
A tap puts the cursor there (a frame goes around the page), and what she types saves itself; a
small "Saved" stands at the top right. A tap on "Past calls (3)" lists his calls, the newest first:
"Dec 10, 2026 · 30 minutes".

When a call with Sam ends, her page after the call shows the same notes page, open. The first tap
in it writes that day's date on a new line at the end ("Dec 10, 2026") and puts the cursor under
it. If she types nothing, the date line is not kept.

## Rules

1. **Photo and accounts go by the rules they already have.** A customer's photo and connected
   accounts are handed to a host only by `photosForHost` and `accountsForHost` (the rule of the
   photo's own address: the person asked her for a call or follows her, and the two may still act
   with each other). Someone who was her host is shown with the photo of their host page while that
   page is open to everyone (`openPhotosOf`), and with the link to that page as today; no accounts
   (they are on the page). Nobody's photo or account is shown that this viewer could not see
   elsewhere already. Without a photo: the first letter of the name in a circle, as everywhere.
2. **"Message".** The button that opens the conversation says "Message" on this list. A screen
   reader hears "Message Sam Carter". Who may write to whom is unchanged.
3. **The words about a membership.** "Member", "Paused member", "Joining". The invitation line and
   its "Take the invitation back", and "Invite … to your membership", stay as they are.
4. **Past calls.** The calls that make a person appear on this list (the rule `talked`: over, not
   cancelled, joined by both), each with its day and its length, the newest first. The length is
   the booked one; a call now that was paid for afterwards was never booked for a length, and has
   the time it ran to (what its own page after the call says). The count in "Past calls (3)" is
   the count the list had as "3 calls". The line "3 calls, the last on …" goes.
5. **One note per person, as today.** Nothing about who may keep a note, where it is stored
   (`host_notes`), its length (5,000 characters) or how it is tidied changes. A call has no note of
   its own: the date line is plain text in the one note, which she can change like any other line.
6. **Saving by itself.** A change is saved a moment after she stops typing, and when she leaves the
   page's field. One save at a time; a change made while one is under way is saved after it. A
   save still goes through only if the stored note is the one this page last showed or saved
   (`saveHostNote`, `shown`): two open pages can never silently overwrite each other. A refused
   save says so in the page ("This note was changed somewhere else. …"), keeps what she typed, and
   stops saving until she reloads. "Saved" is shown only after the server said so.
   - **Only for the host the page was drawn for.** The page carries who it was drawn for, and the
     save is refused when someone else is signed in by then (another tab signed in as another
     host): a note never lands in another host's notepad.
   - **Leaving with a change not yet saved.** The website's browser asks before it leaves the page
     while a change is waiting or under way. In the apps, closing the notes or leaving the screen
     sends the waiting change at once.
7. **The date line after a call.** Only on the page after a call, on a tap into the notes there,
   only when no line of the note is that date already, and only when it still fits (5,000
   characters). The date is the call's day in her browser's time zone, written the American way
   ("Dec 10, 2026"). A date line the page wrote in is never saved bare: whenever nothing but empty
   space follows it, the note is saved without it (also after she typed something there and
   deleted it again), and when she leaves the notes like that the line goes again; the next tap
   writes it anew. Once she took the line out or changed it herself, the page writes no other, and
   a date she types herself is saved like any line. Everything else she changes, on any line, is
   saved as rule 6 says.
8. **"Notes with a date" is no longer offered.** The form and the list go from "People you have
   talked to" and from the page after a call, on the website and in the apps. Notes with a date
   that exist stay on her calendar on their day, with "Remove" there, as today. The addresses that
   write and remove one stay (an app from before this plan still uses them), and so does the table.
9. **The same notes page everywhere a host writes her note.** "People you have talked to" (behind
   the pencil), the page after a call (open), and a request's page (open). Where her note is only
   read (a waiting request, the call's waiting room, "Your followers"), nothing changes.
10. **An app from before this plan keeps working.** What the server sends for a person, a call's
    results and a request keeps every key it has today with what it holds today: also the notes
    with a date and the notepad's "Save" labels, which an older app refuses an answer without. New
    things come in new keys that an older app does not read; the new app simply does not draw the
    form for a note with a date.

## Mine, not the founder's

- One note per person and not a note per call (asked by the founder as a question; I advised one,
  and drew it; "build it" followed the drawing).
- The date line goes at the end, like a diary; the general lines stay on top.
- "Paused member" and "Joining" (the founder gave "Member").
- The line "1 call, the last on …" goes; the list keeps its order (the last call first).
- Someone who was her host: photo and the link to their page, no accounts in the box.
- The three signs that the page can be written in (grey words in an empty note, a grey last line,
  the pencil), and the orange dot. The founder saw them drawn and then said "build it".
- The keyboard does not come up by itself when the notes open: she may only want to read.
- A request's page gets the same notes page (rule 9); the founder spoke of the list and of the
  page after a call.

## Parts

1. **The website: the box.** `src/app/contacts/page.tsx`, `src/lib/people/contacts.ts` (past calls
   per person), `src/lib/people/people-words.ts`, `src/components/write-to.tsx` (a short label).
   The notepad and "Notes with a date" stay as they are until part 2.
2. **The website: the notes page.** A new piece `src/components/note-page.tsx` in place of
   `note-form.tsx`, a save action that answers in place (`src/app/contacts/actions.ts`), the pencil
   on the people list, the open page with the date line on the page after a call, the open page on
   a request's page. "Notes with a date" goes from the people list and from the page after a call
   (`scripts/dated-notes-check.ts` is cut down to what stays: the calendar and the addresses).
3. **The phone apps.** The Contacts screen gets the box (photo, name, accounts, "Message", the
   membership words, "Past calls"), and the notes page with saving by itself in place of the
   notepad with "Save", on Contacts, on the screen after a call and on a request's screen. The
   server sends the new things in new keys (rule 10).

## Astra's read of the plan (one round, nine points)

Taken: a save only for the host the page was drawn for (rule 6); leaving with a change not yet
saved (rule 6); the date line never saved bare, and a change on an earlier line always saved (rule
7, which first said "while nothing was typed after it, nothing is saved"); no date line where it
would not fit (rule 7); what an older app needs is kept with its values, not only its keys (rule
10); the request's screen in the apps (part 3); a call now that was paid for afterwards has no
booked length (rule 4).

Not taken: that a paused host is handed a former customer's accounts here. A paused host still
reads her list of people, and she is handed their photos and accounts on "Your followers" by this
same rule (`handedTo` sets her own pause aside on purpose); the two lists stay alike.

## Not built, and why

- **Events with reminders on the big calendar** (the founder: "we can just set events and have
  reminders like google or apple calendar"). A feature of its own, for a plan of its own. Until
  then nothing new with a date can be written; what exists stays on the calendar.
- **A note for each call.** See "Mine": one page per person does what was asked for with less.
- **Bold or coloured date lines.** The note is plain text, as today; a date line is a line of it.
- **Asking before the browser's Back button** leaves a page whose save was refused (CodeRabbit, part
  2). Next.js gives no supported way to stop Back inside the site; the page already says to copy
  what was typed.
- **A look on an Android phone** (part 3). Only the iPhone simulator was tried; the app's code is the
  same for both.
- **New words in the apps after a refused save** (part 3). The server's sentence there ("Nothing was
  saved… reload the page") is shared with apps from before that still have "Save"; it stays until
  those are gone.
