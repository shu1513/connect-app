# Plan 145, part 1: a calendar invitation inside the emails we already send

**Status:** built on 17 December 2026 ("As built", at the end of this file, says what was
built, what was chosen where the plan left room, and what only a real mailbox can show).
Website and helper; nothing in the phone apps changes except one switch on the Account
screen. Its two new emails were decided by the founder on 17 December 2026 (rule 9 of
`00-overview.md`). The marks (page), (code), (tried) and (memory) are explained there.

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
today. With this part she gets one short email that puts the call into her calendar, but only
when her calendar can be reached no other way (the founder, 17 December 2026; see "The two new
emails" below).

**The one who cancels.** If Tom cancels the call himself, he gets one short email, and its
file takes the entry out of his calendar. The same for Maya when she cancels (the founder, 17
December 2026).

**The switch.** On the Account page, under "Notifications", a second line: **"Email me
calendar invitations for my calls"**. On for everybody from the first day (the founder, 17
December 2026; rule 11 of the overview). Off: no email carries a file, and the two new emails
are not written for this person.

## The rules

1. **Each person's file is their own.** It names one guest: the person the email goes to. The
   sender is Creator Blvd. Tom's file never holds Maya's address, and Maya's never holds Tom's
   (rule 1 of the overview). That holds for a name too: a person can save their email address
   as their name, and then the title says "Call with your customer" or "Call with your host".
2. **A file goes only with an email about a booked call**: booked, moved, cancelled. Never
   with a request that waits, a "call now", a reminder or anything about money.
3. **The words of the emails do not change.** Not one sentence is added to an email that goes
   out today.
4. **The file says what rule 6 of the overview says** and nothing more: the title, the start,
   the end, the web address of the call's page, and "To move or cancel this call, open it on
   Creator Blvd." No money words.
5. **One call, one number.** Every file about one call for one person carries the same hidden
   number, so a calendar knows that "moved" and "cancelled" are about the entry it already
   has. Each file also carries a count, and a newer file must carry a higher one, so an older
   file can never undo a newer one. An invitation carries the booking's count of moves
   (`moves`). A cancellation carries `moves + 1`, because cancelling does not count `moves` up
   (code: `chooseMovedTime` in `src/lib/booking/move-call.ts` counts a move;
   `releaseBookingOfCall` in `src/lib/booking/release.ts` leaves the count as it is). That the
   standard for invitations (RFC 5546) asks a cancellation for the higher count is from the
   second reviewer and from memory; I did not read it.
6. **No file for someone whose calls reach their calendar another way** (rule 5 of the
   overview): a connected calendar (parts 3 to 5). There is no other way: the phone apps write
   nothing into a phone's calendar (decision 6 of the overview, 17 December 2026). One
   exception, from the same rule: a call whose invitation was already written for this person
   by email stays with the email, so its "moved" and "cancelled" emails still carry the file.
   In this part nobody can connect a calendar yet, so the only question is the person's
   switch.
7. **An answer changes nothing.** Gmail and Outlook show "Yes / No" or "Accept / Decline" on
   an invitation. Whatever Tom presses, the call stays as it is in Creator Blvd. We read no
   answer.

## The two new emails (decided by the founder, 17 December 2026)

Both were put to the founder as questions and are now decided (rule 9 of the overview; the
founder's words are there). They are the only new emails of this plan.

**To Maya, after she presses "Accept".** The founder does not want hosts to get extra emails,
and said yes to this one because an email is the only way into a calendar that is not
connected. So Maya gets it only when her calendar can be reached no other way: she has not
connected a calendar and her switch is on (rule 6). A host with a
connected calendar never gets it. Subject: "Call with Tom Baker, Wednesday, December 23 at
2:00 PM PST". The text is one line, "Your 30-minute call with Tom Baker is booked. This email
puts it into your calendar.", and the call's web address.

One more line in this email is the builder's, not the founder's. Once "Connect Google
Calendar" exists (part 3) and Maya can use it, the email also says: "Connect your calendar on
your Account page and these emails stop." Part 1 is built without the line; part 3 adds it.

**To the person who cancels their own call.** Customer and host alike. Subject: "Cancelled:
your call with Maya Lopez, Wednesday, December 23 at 2:00 PM PST". One line: "You cancelled
this call. This email takes it out of your calendar." Only when an invitation for this very
call was written for them earlier, and only while their switch is on. Never for someone with
a connected calendar: their entry is removed directly, with no email. (The one call that
stayed with the email after they connected still gets it; that reading is mine, rule 9 of the
overview.) In the real test Gmail took the entry out although the email was never opened
(tried).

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
  calendar?" (in this part: by email, or not at all; parts 2 and 3 add their answers), and,
  for one call, "was its invitation already written for this person by email?", read from the
  outbox (rule 5 of the overview).

Changed:

- `src/lib/email.ts`: `queueEmail` takes the file and saves it with the email.
- `src/lib/booking/emails.ts`: `queueBookingEmails` adds the invitation to the emails of
  "accepted" and "member_booked", and the cancellation to the emails of the four ways a call
  is cancelled. The two new emails are written here too.
- `src/lib/messages/messages.ts`: `tell` can pass a file on to the email it writes. The
  message on the Messages page is unchanged.
- `src/lib/booking/move-call.ts`: `tellMoved` hands each person their file for the new time.
- `src/lib/notifications/delivery.ts`: the file travels from the outbox row to the sender. An
  invitation that has not gone out yet is dropped once its call was cancelled.
- `src/lib/notifications/amazon-send.ts`: `amazonRequest` adds the file to what Amazon is
  handed, in the form that was tried: inside `Content.Simple`, `Attachments` with the file
  name "invite.ics", the content, the type "text/calendar; charset=UTF-8; method=REQUEST" (or
  "CANCEL") and "ATTACHMENT". The sending key needs nothing new for this (tried). Amazon's
  page names these fields: `FileName`, `RawContent`, `ContentType`, `ContentDisposition` with
  the values `ATTACHMENT` or `INLINE` (page). The Amazon package this repository asks for is
  `@aws-sdk/client-sesv2` `^3.1189.0` (code: `package.json`), and the test of 17 December ran
  on version 3.1189.0 of it (tried): the same version, so it knows these fields.
- `src/db/schema.ts` and one migration.
- `src/app/account/page.tsx`, `src/app/account/actions.ts`, `src/lib/account/account-words.ts`:
  the switch on the website.
- The switch in the phone apps. The apps do not draw a setting by themselves: the reminder
  switch is written out in the app's own screen, and only its words come from the server. So
  three more files change: `mobile/src/app/(tabs)/account.tsx` (the second switch, written
  out beside the reminder switch), `src/lib/app-door/types.ts` (the shape of the Account
  screen's answer gets the new switch) with `src/lib/app-door/account.ts` (which fills it),
  and `src/app/api/app/account/[step]/route.ts` (it refuses every step it does not know;
  today it knows "details", "reminders" and "unblock", and gets one more). An app built
  before this part shows no such switch; the website's switch works for everybody.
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
  gets it in the new short email, if the invitation for this call was written for them by
  email and their switch is on.
- **Cancelled before the invitation went out:** Maya accepts, Amazon refuses Tom's email for a
  while, and the call is cancelled. The cancellation goes out. The old invitation is then not
  sent any more: it would put the cancelled call back into Tom's calendar (code:
  `noLongerWanted`, the reason "the call has been cancelled since"). The same for a "moved"
  email that carries an invitation. Nothing is dropped for a call that simply took place.
- **A call ended by "End call now" or after a report:** it is over. Nothing is sent; the entry
  is in the past.

## How it is checked

By the project's own checks:

- `npm run typecheck`, `npm run lint`, `npm test` (the new unit test, and the existing tests of
  what Amazon is handed).
- `scripts/booking-check.ts`, `scripts/member-calls-check.ts`, `scripts/kept-time-check.ts`,
  `scripts/move-call-check.ts` and `scripts/notifications-check.ts`, each given new lines: the
  right emails carry a file and no others do; the file names only the receiver's address,
  also when the other person saved their address as their name; an invitation is not sent
  after its call was cancelled; a move counts up; a cancelled call's file is a cancellation; with the switch off no email
  carries a file; Maya's email after "Accept" is written only while her switch is on; the
  email to the one who cancels is written only when the invitation for that call was written
  for them. These scripts read the outbox, so no email leaves.
- `scripts/app-account-check.ts` for the switch in the apps' answer.

By hand, on real mailboxes, before the part is called done (each a real booking on the test
site, with the founder's yes for the sends). Tried on 17 December 2026 through the real code;
what each came to is in `docs/module-record.md` ("The real mailbox test"). In short: Gmail
and Outlook.com add and move the call by themselves, Gmail removes it and Outlook keeps it as
a cancelled entry; a "moved" file as the first file adds the call; "Yes" in Google Calendar
still sends an answer to contact@creatorblvd.com, which nothing reads; and the sender named
inside the file must stay the same for the whole life of a call. Still open from this list:
"Accept" in Outlook, Google's setting "When I respond", an @icloud.com address, and an
iPhone with Gmail in Apple's Mail.

- **Gmail**, once more through the real code, with Google's setting on "From everyone" and on
  "When I respond".
- **Whether Gmail still adds the call by itself.** Since the second review the file asks for
  no answer (`RSVP=FALSE`), and the file of the first real test was not kept. This is tried
  on a real mailbox right after that change.
- **Press "Yes" in Gmail and "Accept" in Outlook,** and look whether an answer still arrives
  at contact@creatorblvd.com although the file asks for none.
- **A "moved" file as the first file a calendar sees.**
- **Outlook.com,** as far as its Junk folder allows.
- **An @icloud.com address** (not tried so far). It needs an iCloud address. The founder's
  iCloud has free space again since 17 December 2026, but still no @icloud.com address: its
  Mail reads "Set Up". Making one is the founder's step.
- **An iPhone with a Gmail account in Apple's Mail app:** what the invitation looks like
  there.

## What is not built, and why

- **Nothing for Outlook's Junk folder.** Where that stands is in the overview ("Which way
  works for whom"). Until it is solved, an Outlook person cannot rely on this part.
- **No HTML email and no "raw" email.** The emails stay plain text with a file attached.
- **No reading of answers** to an invitation (rule 3 of the overview).
- **No file on the reminder** "You have a call with ... today at ...".
- **No second look at whether the calendar really took the file.** We cannot know; the button
  of part 2 is there for a person whose calendar did not.
- **The phone's notification is unchanged.** Only email carries a file.

## What is mine, as against the founder's

The founder's: the call is in both people's calendars when a booking is accepted; way 1 as
they read it ("Tom's existing 'yes' email carries the file"); that it runs by itself and is on
for everybody from the first day; the two new emails, who gets each one and when (17 December
2026).

Mine: the switch's words; that the emails' words stay exactly as they are; the words of
the two new emails, and the one more line "Connect your calendar on your Account page and
these emails stop."; that the one who cancels still gets the email for a call that stayed
with the email after they connected; that a person who uses another way gets no file; that the file is saved
with the email at the moment the event happens, and not made when the email is sent.

## As built (17 December 2026)

Everything in "Which files change" is built, on the website, in the helper and on the app's
Account screen. Where the plan and the code disagreed, the code was right, and the simplest
thing that keeps the plan's rule was done. Each such point, and each choice the plan left to
the builder, is here. All of them are mine and can be overruled.

**The two decisions made after the plan was merged** (the founder, 17 December 2026;
decisions 6 and 7 of the overview). The phone apps write nothing into a phone's calendar, so
nothing is built here for a phone that adds calls: `src/lib/calendar/way.ts` answers "by
email" or "not at all". Connecting a calendar from inside the app belongs to parts 3 and 4.

**Who counts as "the one who cancels their own call".** The event decides, as the code names
it. "Cancelled by the host": the host gets the short email. "Cancelled by the customer": the
customer gets it. A cancellation by Creator Blvd, and one for a card that was not confirmed,
already email both people, so nobody gets a short email besides. One case needed a choice. A
customer who blocks a host cancels his calls with her as his own cancellations (plan 143),
also when the clean-up of his ended membership gets to the call first. That is "cancelled by
the customer", so he gets the short email, and his calendar no longer shows a call with
someone he blocked. The box that asks "Block?" has told him that future calls between the
two end. When the
host blocks, it is Creator Blvd's cancellation: both get "Your call was cancelled", with the
file, as before.

**How "an invitation for this very call was written for this person by email" is read.** From
the outbox, by the keys the emails are written under: the email about the call being booked
(`accepted:<booking>:<host or customer>`, `member_booked:...`) or about its move
(`proposal:<proposal>:moved:...`, for the proposals of this call that were chosen), where
that email's row holds a file. No new table and no new key. "Written" counts, not "sent": a
"booked" email that the helper dropped because the call had moved meanwhile still says that
this call travels by email, and the email about the move carried the file for the new time.
When an old email is emptied (two years after it went, or when a deleted account's details
are removed), its file and its key go with its text, and the answer becomes "no". By then no
move and no cancellation can come: a call is booked a few weeks ahead at most, and a deleted
account's coming calls were cancelled when it was closed.

**When a file is carried, in this part.** An invitation (a call booked, or moved): while the
person's switch is on. A cancellation: while the switch is on **and** an invitation for this
very call was written for them by email. So someone who switched the invitations on only
after a call was booked gets no cancellation for it (there is no entry of ours to take out),
unless the call moved in between: the email about the move is then the first to carry their
entry, and a later cancellation takes it out. Someone who switched them off gets no file
from then on, also for a call whose invitation went out earlier; that entry stays in their
calendar until they remove it. (The plan says "Off: no email carries a file".)

**The file is saved with the email, in the step of the event** (the plan's choice), in the
outbox's new column. It goes to the sender only together with its email. An email the helper
does not send (its time is over, its address bounces, the call has moved or was cancelled
since, the person no longer wants it) is never handed to the sender, so its file is not
either. The file stays
in that email's row as a record, and is emptied with the email's text.

**The start, the end and the web address.** The start and the end are the booking's own
(`starts_at`, `ends_at`), which a move changes together with the call. They are written as
moments in world time. The web address is the call's page, `<the site>/calls/<call>`. A
signed-out person who opens it is sent to the sign-in page and comes back to the call (code:
`requireUser` in `src/lib/session.ts`). The emails that go out today keep the links they had.

**The number of an entry** (`UID`): `call-<the call's id>-host` or `call-<the call's
id>-customer`. It is made of the call's id and the person's side of it and of nothing else,
so it never changes when the call moves, when a name changes or when the site's address
does. The two people of a call have two numbers.

**The sender in the file** (`ORGANIZER`) is the mailbox the email itself is sent from: the
address inside `EMAIL_FROM`, with the name before it taken off ("Creator Blvd
<contact@creatorblvd.com>" gives "contact@creatorblvd.com"; code: `sendingMailbox` in
`src/lib/notifications/amazon-send.ts`). That is how it was in the real test of 17 December
2026. The email's own "reply to" stays the support address. The file asks for no answer
(`RSVP=FALSE`), because none is ever read. Both are from the second review; the first build
named the support address and asked for an answer. Whether Gmail still adds the call by
itself with a file that asks for no answer is in the list of tries above.

**What the entry's text holds.** The sentence, and under it the web address of the call's
page once more. The address is also the entry's place (`LOCATION`). Not every calendar makes
the place a link.

**The two new emails** have the frame every email about a call has: "Hi Maya,", the one
line, the web address of the call's page, and the footer with the support address. Each is
not sent once the call's time is over (it would only confuse). Their keys are the event's
own: `accepted:<booking>:host`, `cancelled_by_host:<booking>:host`,
`cancelled_by_customer:<booking>:customer`. So the host's short email after "Accept" is
dropped like any "booked" email when the call has moved, or was cancelled, before it went
out. Neither is a message on the Messages page, and neither sends a notification to a phone.

**A name that is an email address.** A person can save their address as their name. What
this part newly writes never hands that address to the other person: the title of the file
(booked, moved and cancelled), and the subject and the line of the two short emails, say
"your customer" or "your host" in its place (code: `otherPersonNamed` in
`src/lib/calendar/ics.ts`, which asks `shownName`). The emails that went out before this
part keep their words exactly, also where they use the name as it was saved: changing those
is not this part's business.

**A time a host kept, and a member's booking.** The host gets an email for these today, and
it carries her file. She gets no short email besides.

**The switch.** "Email me calendar invitations for my calls", under "Notifications", with a
"Save" of its own, the way the switch for hosts a person follows has one. In the apps it is a
second tick with its own "Save" on the Account screen, sent as the step `calendar`. An app
built before this part shows no such switch, and a newer app that asks an older server
shows none either.

**The founder's "Emails" page** adds to an email's line: "with a calendar file (puts the call
into the calendar)" or "(takes the call out of the calendar)".

**The migration** is `drizzle/0131_calendar_invitations_by_email.sql`: one new column on the
outbox (`calendar_file`) and one new yes/no on a person (`calendar_emails`, on at the
start). It was run on a private check database only, never on the shared one. Plan 144 is
built at the same time and may take the same number; that is settled when the two are
merged.

**How it was checked** is in `docs/module-record.md` ("Plan 145, part 1"). No email left:
the check scripts read the outbox.

**What the second reviewer found** (17 December 2026; six points, all taken): a name that
is an email address reached the other person through the title and the two short emails;
an invitation that had not gone out was still sent after its call was cancelled; the file
named the support address as its sender, not the mailbox the email comes from; the file
asked for an answer nobody reads; the checks looked for addresses in the `mailto:` fields
only; and a file with no count passed the checks as one that never moved. What was done
about each is in the paragraphs above and in `docs/module-record.md`.

**Not done, and only a real mailbox can show it.** Every check "by hand, on real mailboxes"
in "How it is checked" above is still open: Gmail once more through the real code, now with
a file that asks for no answer; "Yes" in Gmail and "Accept" in Outlook, and whether an
answer still arrives; a "moved" file as the first
file a calendar sees; Outlook.com; an @icloud.com address; an iPhone with Gmail in Apple's
Mail. They need real bookings on the test site and the founder's yes for the sends. Also not
done: the switch was not looked at on a phone or a simulator, and the Account page was not
looked at in a browser.
