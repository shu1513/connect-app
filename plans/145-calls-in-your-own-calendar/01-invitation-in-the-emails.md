# Plan 145, part 1: a calendar invitation inside the emails we already send

**Status:** a plan only (17 December 2026). Website and helper; nothing in the phone apps
changes except one switch on the Account screen. Waits for the founder's answers to questions
1, 2 and 3 of `00-overview.md`. The marks (page), (code), (tried) and (memory) are explained
there.

## What Maya and Tom see and do

Maya is a host. Tom is a customer. Tom's address is at Gmail.

1. Maya presses "Accept" on Tom's request for Wednesday at 2:00 PM.
2. Tom gets the email he gets today, "Maya Lopez accepted your request", with the same words.
   New: the email carries a small calendar file.
3. Tom does nothing. Google reads the file and puts "Call with Maya Lopez (Creator Blvd)" into
   his Google Calendar, Wednesday 2:00 PM to 2:30 PM (tried). On his phone the call is there
   too, because his phone shows his Google Calendar.
4. On Tuesday the two move the call to Thursday with "Propose another time". Tom gets the
   message and email he gets today, "Your call with Maya Lopez is now Thursday ...". Its file
   moves the entry to Thursday (tried).
5. Maya cancels. Tom gets "Maya Lopez cancelled your call", as today. Its file takes the entry
   out of his calendar (tried).

Tom presses nothing at any point. In Outlook the same happens once Outlook stops putting our
emails into Junk, with one difference: a cancelled call stays in Outlook's calendar renamed
"Cancelled: ...", and Tom removes it (tried).

**Maya.** For a time she kept for Tom, and for a member's booking, Maya gets an email today,
and it carries her own file in the same way. After she presses "Accept" she gets no email
today. Whether she gets one again is question 1.

**The switch.** On the Account page, under "Notifications", a second line: **"Email me
calendar invitations for my calls"**. On at the start (question 3). Off: no email carries a
file, and the two new emails of questions 1 and 2 are not written for this person.

## The rules

1. **Each person's file is their own.** It names one guest: the person the email goes to. The
   sender is Creator Blvd. Tom's file never holds Maya's address, and Maya's never holds Tom's
   (rule 1 of the overview).
2. **A file goes only with an email about a booked call**: booked, moved, cancelled. Never
   with a request that waits, a "call now", a reminder or anything about money.
3. **The words of the emails do not change.** Not one sentence is added to an email that goes
   out today.
4. **The file says what rule 6 of the overview says** and nothing more: the title, the start,
   the end, the web address of the call's page, and "To move or cancel this call, open it on
   Creator Blvd." No money words.
5. **One call, one number.** Every file about one call for one person carries the same hidden
   number, so a calendar knows that "moved" and "cancelled" are about the entry it already
   has. Each move counts one up, so an older file can never undo a newer one. (code: a booking
   already counts its moves, `moves` in `src/lib/booking/move-call.ts`.)
6. **No file for someone whose calls reach their calendar another way** (rule 5 of the
   overview): a connected calendar, or a phone that adds their calls.
7. **An answer changes nothing.** Gmail and Outlook show "Yes / No" or "Accept / Decline" on
   an invitation. Whatever Tom presses, the call stays as it is in Creator Blvd. We read no
   answer.

## The two new emails (questions 1 and 2; built only after a yes)

**To Maya, after she presses "Accept".** Subject: "Call with Tom Baker, Wednesday, December 23
at 2:00 PM PST". The text is one line, "Your 30-minute call with Tom Baker is booked. This
email puts it into your calendar.", and the call's web address. Only when her calendar is
reached by email (rule 6), and only while her switch is on.

**To the person who cancels their own call.** Subject: "Cancelled: your call with Maya Lopez,
Wednesday, December 23 at 2:00 PM PST". One line: "You cancelled this call. This email takes it
out of your calendar." Only when an invitation for this very call was written for them
earlier, and only while their switch is on.

Both are ordinary emails about a call. Neither is a message on the Messages page, and neither
sends a notification to a phone.

## What changes in the database

- **The email outbox** (`email_outbox`) gets one new column for the calendar file that goes
  with an email. Empty for every other email. When an old email's text is emptied (the rules
  that are there today), the file is emptied with it.
- **A person** (`user`) gets one new yes/no, "calendar invitations by email", on at the start.

Nothing else. The migration takes the next free number on the day (the newest today is 0130).

## Which files change

New:

- `src/lib/calendar/ics.ts`: writes the calendar file from plain facts (who it is for, the
  title, the start and end, the page's web address, the call's number, how often it moved,
  "invitation" or "cancellation"). The shape is the one that was tried: the kind
  (`METHOD:REQUEST` or `CANCEL`), the call's own number (`UID`), `DTSTAMP`, the start and end
  in world time, `SUMMARY`, `DESCRIPTION`, `LOCATION`, the sender as `ORGANIZER` with the
  app's name, one `ATTENDEE`, `SEQUENCE`, `STATUS`, long lines folded, the line ends the
  standard asks for. A plain file with no database in it, so it can be tested alone, and so
  part 2 can use it for the button.
- `src/lib/calendar/ics.test.ts`: its unit test.
- `src/lib/calendar/way.ts`: the one question "how do this person's calls reach their
  calendar?" (in this part: by email, or not at all; parts 2 and 3 add their answers).

Changed:

- `src/lib/email.ts`: `queueEmail` takes the file and saves it with the email.
- `src/lib/booking/emails.ts`: `queueBookingEmails` adds the invitation to the emails of
  "accepted" and "member_booked", and the cancellation to the emails of the four ways a call
  is cancelled. The two new emails are written here too, after a yes.
- `src/lib/messages/messages.ts`: `tell` can pass a file on to the email it writes. The
  message on the Messages page is unchanged.
- `src/lib/booking/move-call.ts`: `tellMoved` hands each person their file for the new time.
- `src/lib/notifications/delivery.ts`: the file travels from the outbox row to the sender.
- `src/lib/notifications/amazon-send.ts`: `amazonRequest` adds the file to what Amazon is
  handed, in the form that was tried: inside `Content.Simple`, `Attachments` with the file
  name "invite.ics", the content, the type "text/calendar; charset=UTF-8; method=REQUEST" (or
  "CANCEL") and "ATTACHMENT". The sending key needs nothing new for this (tried). Amazon's
  page names these fields: `FileName`, `RawContent`, `ContentType`, `ContentDisposition` with
  the values `ATTACHMENT` or `INLINE` (page).
- `src/db/schema.ts` and one migration.
- `src/app/account/page.tsx`, `src/app/account/actions.ts`, `src/lib/account/account-words.ts`:
  the switch. `src/lib/app-door/account.ts` hands the same switch to the apps, which draw it
  from the server's words, as they do the reminder switch.
- `src/app/admin/outbox/`: the founder's "Emails" page marks an email that carries a file.

**The raw form of an email is not used.** Amazon can also be handed a whole email written out
by us ("raw"). That would let the calendar part sit inside the email's body, the way Google's
and Outlook's own invitations are built (page: the raw form is for "customized messages" with
several parts). The sending key is refused for it (tried), and the attached file was enough
for Google and for Outlook (tried). So the key stays as it is.

## When a call is moved or cancelled

- **Moved:** both people's "moved" emails carry an invitation for the new time, with the same
  number and a count one higher. The calendar moves the entry.
- **Moved before the first email went out:** the helper already drops a "booked" email whose
  call has moved since (code: `noLongerWanted` in `src/lib/notifications/delivery.ts`). The
  "moved" email then is the first one the person's calendar sees, and it adds the call at the
  right time. (That a first file with a count above zero adds the call is from memory; it is
  in the list to try.)
- **Cancelled:** the email to the other person carries the cancellation. The one who cancelled
  gets it only after a yes to question 2.
- **A call ended by "End call now" or after a report:** it is over. Nothing is sent; the entry
  is in the past.

## How it is checked

By the project's own checks:

- `npm run typecheck`, `npm run lint`, `npm test` (the new unit test, and the existing tests of
  what Amazon is handed).
- `scripts/booking-check.ts`, `scripts/member-calls-check.ts`, `scripts/kept-time-check.ts`,
  `scripts/move-call-check.ts` and `scripts/notifications-check.ts`, each given new lines: the
  right emails carry a file and no others do; the file names only the receiver's address; a
  move counts up; a cancelled call's file is a cancellation; with the switch off no email
  carries a file. These scripts read the outbox, so no email leaves.
- `scripts/app-account-check.ts` for the switch in the apps' answer.

By hand, on real mailboxes, before the part is called done (each a real booking on the test
site, with the founder's yes for the sends):

- **Gmail**, once more through the real code, with Google's setting on "From everyone" and on
  "When I respond".
- **Press "Yes" in Gmail and "Accept" in Outlook,** and look whether an answer arrives at
  contact@creatorblvd.com. If it does, the file is changed so that it asks for no answer, and
  the try is repeated.
- **A "moved" file as the first file a calendar sees.**
- **Outlook.com,** as far as its Junk folder allows.
- **An @icloud.com address** (not tried so far; it needs an iCloud address, and the founder's
  iCloud has none yet).
- **An iPhone with a Gmail account in Apple's Mail app:** what the invitation looks like
  there.

## What is not built, and why

- **Nothing for Outlook's Junk folder.** It is being looked at apart from this plan. Until it
  is solved, an Outlook person cannot rely on this part.
- **No HTML email and no "raw" email.** The emails stay plain text with a file attached.
- **No reading of answers** to an invitation (rule 3 of the overview).
- **No file on the reminder** "You have a call with ... today at ...".
- **No second look at whether the calendar really took the file.** We cannot know; the button
  of part 2 is there for a person whose calendar did not.
- **The phone's notification is unchanged.** Only email carries a file.

## What is mine, as against the founder's

The founder's: the call is in both people's calendars when a booking is accepted; way 1 as
they read it ("Tom's existing 'yes' email carries the file").

Mine: the switch and its words; that the emails' words stay exactly as they are; the words of
the two new emails; that a person who uses another way gets no file; that the file is saved
with the email at the moment the event happens, and not made when the email is sent.
