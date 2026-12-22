# Plan 159: reminders on the calendar, linked to customers

The founder, 21 December 2026, while plan 158's bell ("Remind me to check in") was being built: "maybe on her big
calendar she can do it. and she can link a reminder with a customer or customers?"

So: a host puts a reminder of her own on any day of the calendar on her home page, and links it to one customer,
to several, or to nobody. On that day she is reminded, and the reminder leads her to each linked person's box with
her private note and "Message".

It grows out of plan 158 (`plans/158-check-in.md`) and out of the idea of 19 December 2026 ("we can just set events
and have reminders like google or apple calendar"), which was looked into and not built. What the founder decided
then still stands: no email for a reminder, ever; a reminder that falls during a call waits until the call is over.

## What the founder decided (21 December 2026)

- A reminder on the big calendar, linked to "a customer or customers".
- **No "+" on every day.** My first sketch had one; his answer: "(for got sake that is so bad with '+' for every
  day)". He wants the way of his Apple calendar: "if you double tap it, you can make a new event".
- **One small "+" at the top of the calendar as well** (my addition; he pressed "Go" on "Hosts only, with one small
  '+' at the top"). A double press is found by nobody who does not know it, and no screen may explain it.
- **Day only, no time of day** ("go with your suggestions").
- **Her own words show on the home page row** ("the row show her words 'Send the recipe' right there"), not behind
  a press. Astra had advised hiding them in case someone sees her screen; the founder chose to show them.
- **No email to the host either** ("the reminder doesn't send an email to the host right? I don't want extra
  emails").
- **Hosts only** (he asked what I think; I said hosts only for the first version; he pressed "Go" on it).

## What is built

Maya is a host. Sam, Priya and Leo have been her customers.

**1. Adding.** Two quick presses on a day of her calendar (the day's name or anywhere in its column that is not a
call or another block), today or later, open a small box, "Reminder", for that day. One small round "+" beside the
calendar's arrows opens the same box for today. The box holds: the day (a date field, so she can change it), one
line for her own words ("Send the recipe", up to 80 characters), the linked people as small name chips each with
"×", "Add a person", and "Save". A reminder needs her words or at least one person. Nothing in the box explains
what a reminder is.

**2. Linking people.** "Add a person" lists the people she could set a bell for: someone who was her customer in a
call that happened, whom she may keep a note about (his account open, no block between the two). The most recent
call first; a field to type a name narrows the list. Up to 10 people on one reminder. Up to 50 reminders at a time.

**3. On the calendar.** A reminder is a thin yellow mark with a bell at the top of its day, in the row where her
old dated notes sit: "Sam", "Sam +1", or the bell alone when nobody is linked. Never her words: hosts show their
screen, and the old note kept its text off the calendar for the same reason. A press opens a box with the day, her
words, the names (each opens that person's box) and a small grey "Remove". In the list view the reminder stands
under its day and unfolds the same.

**4. On the day.** From the start of that day in her time zone, one yellow row for each reminder on top of her home
page (the row plan 158 built), staying until she presses "Done". With words of hers: her words, and the names under
them. Without: "Check in with Sam", "Check in with Sam and Priya", "Check in with Sam, Priya and Leo". A press on a
name opens that person's box on "People you have talked to" with her notes open and "Message" beside them. With
nobody linked the row is her words and "Done".

**5. One kind of reminder.** The bell in Sam's box and the calendar write the same thing. The bell is the quick
way: a reminder on "Next week" or "Next month" with Sam linked and no words. A person can now be on several
reminders (an exam on the 12th, a birthday on the 20th). Sam's box shows the nearest reminder he is on ("Reminder:
Dec 28" and "Remove"). There, "Remove" removes the reminder when Sam is the only person on it, and takes Sam off it
when others are on it too. Picking "Next week" or "Next month" again takes the place of her nearest reminder that
is Sam alone with no words (the bell's kind, whether the bell or the calendar made it); when she has none, it makes
a new one. A reminder with words, or with other people on it, is never changed by the bell.

**6. On her phone.** The notification plan 158 part 2 adds, with the same words: "You have a reminder.", no name
and none of her words, at 9 in the morning of the day, once for each reminder, and not while she is in a call. A
touch opens the person's box when exactly one person is linked, and the home screen otherwise. Real notifications
are still switched off (see plan 158, "What is not built").

**7. The phone apps.** The same: two quick presses on a day of the app's calendar and one "+" over it, the form,
the mark on the day, the yellow row on the app's home screen.

## What must never happen

- Sam never learns of a reminder: no message, no email, no notification to him, nothing on any page of his.
- No email to Maya (the founder). Nothing on a locked phone but "You have a reminder."
- Every time a reminder is shown or sent, every linked person is checked again by the notepad's rule
  (`haveAskedHost`). If any one of them has closed his account, or is on either side of a block with her, the
  whole reminder is not shown: no mark, no row, no line in anyone's box, no notification. Her words may name him,
  and one name dropping out of a list would point at him. It is kept meanwhile, a page she left open cannot remove
  it then, and it is back when the block is gone. She is never told why.
- A wipe of Maya's account deletes all her reminders. A wipe of Sam's account deletes every reminder he is linked
  to, whole, also when Priya is on it too.
- A reminder is on no page of the founder's, and not in the calendar sent to Google, Outlook or Apple
  (`src/lib/calendar/feed.ts` is built from calls only and stays so).
- A reminder keeps no time: it never stops a booking. It gives no right to write: "Message" follows the rules of
  messages.
- No explaining sentence on any of these screens.

## The old dated notes

The reminder takes the place of the old "note with a day" (`host_dated_notes`, plan 69) on the calendar, but not
its table. Installed apps draw whatever is in that list as "Note: name" and expect exactly one customer; a reminder
has none, one or several. And a note was promised to be "never a reminder": turning old notes into reminders would
put them on top of her home page unasked. So old notes stay as they are, drawn in the same thin row. The website
has had no form to write one since plan 139; the apps' doors still accept one, and installed apps expect those
fields, so that code stays.

## Which points are whose

**The founder's:** everything under "What the founder decided".

**Mine (he read each in my report and went on, but did not say yes to each in words):** the box and what is in it;
80 characters, 10 people, 50 reminders; "Add a person" and whom it lists; the mark with the bell and a first name,
and that her words stay off the calendar; the words of a row with several people; that "Remove" in Sam's box takes
only Sam off a shared reminder; how the bell changes the reminder it shows; that the whole reminder is hidden for a
block and deleted in a wipe (Astra's points, taken); that old dated notes stay as they are; day today or later.

**Mine, in part 2 as built:** the "+" opens the box for today when today is in view, else for the first day in
view that has not passed; a chip is one button that takes the person off (a "×" alone is too small to press); the
list of people stays open while someone is left to add, and goes when nobody is; the field's grey hint "What to
remember"; the day before today is let through on the server (her browser may be a little behind her saved time
zone when she travels); the mark's yellow is the yellow of the row on top; in an empty week the days beside the
box "Nothing booked this week" can be pressed.

## Parts

Each part is its own pull request: built, read by Astra, read by CodeRabbit (or by me in its place when it is at
its limit), merged when the checks are green.

1. **One shape, nothing new to see** (built). The table grows her words and a list of people; plan 158's reminders are
   carried over; the bell, the line in the box, the yellow row, "Done", "Remove" and the wipe work on the new
   shape, and the row can already say several names and her words. Starts when plan 158 part 2 is merged, because
   that part is being built on the same table and the same doors.
2. **The website** (built). The double press, the "+", the box, "Add a person", the mark on the day, the list view, the
   calendar drawn for a host whose only entry is a reminder. The lawyer's file in the same change.
3. **The phone apps** (built). The same on the app's calendar and home screen; what the app's doors hand to apps
   that are already installed; where a touch on the notification leads.

## How it is built

- **Tables** (part 1, one migration, the next free number after plan 158 part 2). `check_ins` stays the reminder
  itself: its own `id`, host, `due_day` (a plain day), and a new `text` (her words, empty for none). The customer
  moves out into `check_in_people` (reminder, customer; the pair is the key; deleted with its reminder). Existing
  rows are carried over one to one in the same migration, each keeping its number. The rule "one row for each host
  and customer" goes. The old `customer_id` column is NOT dropped in part 1: it only stops being required, and new
  code neither reads nor writes it. Render runs the migration before the new website starts, and the helper is
  deployed after the website, so for some minutes old code runs on the new tables; with the column still there it
  keeps working. A later part drops the column.
- **Rules without a database** (`src/lib/home/check-in.ts`, read by the apps too, tested on their own): the limits
  (80, 10, 50); tidying her words; the words of a row and of a mark for none, one or several people; which day a
  reminder may be set for.
- **With the database** (`src/lib/people/check-ins.ts`):
  - *Reading, one way for all:* her reminders are read whole, each with all its people, and everyone on them is
    checked together by the notepad's rule; a reminder with a hidden person is dropped whole. Every list is made
    from that result: the due ones for the home page, the ones of the days in view for the calendar, the nearest
    one for each person on the people page, whether she has any at all (for drawing the calendar). Never a question
    about one person alone: Sam's box must not show a reminder that Priya's block has hidden.
  - *Add from the calendar* (part 2): only for someone with a host profile, checked on the server. In one step her
    own account is checked to be open and her calendar's lock taken (also with nobody linked); each linked person
    goes through the notepad's step (`holdForNote`) and "was her customer in a call that happened"
    (`wasCustomerOf`), the locks taken in the order the bookings code uses. At most 50 reminders: counted under
    that lock, and only here. The bell has no such limit today and gets none.
  - *The bell:* as today. It takes the place of her nearest visible reminder that is this person alone with no
    words, found on the server under her calendar's lock, so that pressing it again and again never piles
    reminders up; nothing is named by the browser. Its answer is the nearest visible reminder this person is on,
    which may be an earlier one than the one just made.
  - *Remove / Done:* by the reminder's number; refused while any linked person is hidden.
  - *Take one person off* (the "Remove" in his box), a step of its own, named by the reminder's number and the
    person: under the locks the people on it are read again; if he is not on it any more nothing happens; if he is
    alone the reminder is removed; otherwise only he is taken off. So a second press from a box left open cannot
    remove what is left for Priya.
  - *The people she can link* (part 2), for "Add a person".
- **Home page.** `gatherHome` hands on the due reminders and the reminders of the days in view, as lists of their
  own beside `datedNotes`, so the website and the apps cannot come to differ.
- **Calendar** (`src/components/calls-calendar.tsx`): two presses within a short time on the same day count as the
  double press (not the browser's own double-click alone: on a phone's browser two quick taps normally zoom, which
  is switched off on the calendar). A press on a call or any other block never counts.
- **Apps already installed** (after plan 158 part 2) know a reminder as one person with no words. Their fields
  keep that meaning: they are handed only the reminders of that shape. The new lists are new fields an old app
  does not read. So an old app draws nothing wrongly. It shows a reminder made on the calendar when that one is one
  person with no words (the same thing as a bell's), and no other until it is updated.
- **Wipe** (`src/lib/profiles/wiping.ts`): both directions, as above.
- **The phone apps** (part 3). The home answer (`src/lib/app-door/home.ts`) carries two new lists, each reminder
  whole (its day, her words, the people by their marks on her list, never an account number): `reminders` for the
  yellow rows and `calendar.reminders` for the days in view, and `calendar.remind` for a host. Three steps of
  their own (`src/app/api/app/reminders/[step]`): `people` (whom she can add), `add`, `remove`; they call the
  very functions the website calls, and a mark that is not on her list is refused before anything is asked about
  anyone. In the app: `mobile/src/home/reminder-box.tsx` (the form and the opened reminder),
  `mobile/src/home/calendar.tsx` (the mark, the "+", two quick touches on a day), `mobile/src/home/check-ins.tsx`
  (the rows). The words are the shared ones in `src/lib/home/check-in.ts`. Nothing of a reminder is kept on the
  phone.

## For the lawyer (written into `docs/for-the-lawyer.md` with part 2)

- A reminder can now carry a line of the host's own words about named customers and link several of them, without
  their knowing. Is it covered by what was asked for her note and the bell (section 106), or does a free line about
  several people change what the Privacy Policy must say, or what must be handed over or deleted when one of them
  asks for his data?
- The founder chose to show her words on her home page, where someone watching her screen could read them. Is a
  word about that owed to hosts or customers anywhere?

**Mine, in part 3 as built:** in the apps a reminder opens in a box from the calendar AND from the list (the
website unfolds it in the list; one way is less to build and looks the same to her); the box for a new reminder
is the calendar's own box, not a screen of its own (it is one short form, like the box of "Decline", and it moves
up over the keyboard); the day is chosen with the phone's own wheels, as for a note with a date; a touch on the
notification of a reminder about nobody or about several people opens the home screen, where its row is; an app
of today draws the new whole list and ignores the old one, so the two never show a reminder twice; a person's box on the
app's People screen shows the nearest reminder of any kind, as the website does.

## What is not built, and why (kept up to date)

- **Dropping the old `customer_id` column of `check_ins`** (after part 1). It stays, so that code of before part 1
  keeps working while a new version goes out. A row such code writes in those minutes (`customer_id` set, nobody
  in `check_in_people`) is read as what it is, a reminder about that one person: shown, hidden by a block,
  replaced by the bell and wiped like any other. The migration that drops the column must first carry such rows
  over. (No step changes who is on a reminder except taking one person off, and a row in the old shape has one
  person, so taking him off removes it: the old column never comes to disagree with the list.) It goes with a
  later part.
- **An app from before part 3 and a reminder about nobody or several people.** Such an app knows one place for a
  reminder's notification, the one person's box, and one kind of row. It is handed only what it can show (one
  person, no words), and a touch on the notification of any other reminder says it is no longer open. Nobody has
  such an app from a store yet, and real notifications are switched off.
- **Making a reminder from the People screen with words.** The bell there stays as it is: "Next week" and "Next
  month", no words. Words and several people are the calendar's.
- **A look on an Android phone.** Part 3 was looked at on an iPhone simulator; the Android day chooser is the same
  piece a note with a date already uses.
- **A time of day**, "15 minutes before", **repeating reminders.** The founder chose day only.
- **Changing a reminder in place** (another day, other people, other words). She removes it and adds it again. Kept
  small for the first version; easy to add to the box later.
- **Reminders for customers.** The founder agreed to hosts only: a customer has no person's box for a reminder to
  lead to, and a reminder with nobody linked is what a phone's own calendar does.
- **A reminder for a host with no calendar yet.** Her calendar is drawn once she has a call, a request, a kept time,
  a note or a reminder; a brand-new host with none of these has no calendar and so no way in. She has nobody to
  link yet either.
- **Reminders in Google, Outlook or Apple calendars.** They are private notes about customers; they stay inside
  Creator Blvd.
- **Turning old dated notes into reminders** (see "The old dated notes").
- **Real phone notifications**: as in plan 158, they wait for the founder's Apple and Google accounts.

## Astra's read of part 1's code (21 December 2026): seven points, all taken

1. A reminder and its people were read in two questions: an account wiped in between could leave her words shown
   with the person gone. Now one question reads both.
2. and 3. A row written by code of before this part, while the new version goes out, was not replaced by the bell
   and could be removed across a block. Such a row is now read as a reminder about its one person, everywhere.
4. Apps already installed were handed shared and worded reminders in the person's box ("Reminder: Dec 28", with no
   way to show the words). They are now handed only the bell's kind there too.
5. to 7. Three checks that could not fail: the shared reminder's notification is now really handed over in the
   check, Sam's app now reads while a worded reminder exists and her words are looked for, and a press on a name
   must open the person's note.

## Astra's read of part 2's code (21 December 2026): eight points, seven taken

1. **Taken.** Another host signing in through another tab could inherit the open box with its draft: the box now
   belongs to the host it was opened for.
2. **Taken.** A save that came back after she had closed the box closed the box she had opened since.
3. **Taken.** Enter in the name field saved the reminder; it now adds the one person the name has narrowed to.
4. **Taken.** The reminder was read back after it was kept; a failure there said "try again" and a second press
   made a second one. It is read back inside the same step now.
5. **Not taken.** A page left open over midnight still offers yesterday. The server lets the day before through
   on purpose (see "Mine, in part 2"), and a reminder for a day that has come is simply shown at once.
6. **Taken.** A day further than her calendar goes (after the year 2200) was accepted, with no way to go there and
   remove it. A reminder's day must now be one the calendar can show.
7. and 8. **Taken.** Two checks: the one about two different days no longer depends on the day of the week, a
   week that has passed is opened for the past-day check, and the host whose only entry is a reminder now really
   opens her home page.

## Astra's read of part 3's code (21 December 2026): six points, four taken

Nothing found on who may see a reminder, a customer's privacy, the marks, email, where a notification leads,
drawing twice, or an older app or server.

1. **Taken.** A "Remove" that came back late closed whatever box she had opened since; it now closes only its own.
2. **Not taken.** "Save" pressed again after an answer that got lost on the way keeps a second reminder. A cure
   needs a number for each save that the server stores; the cost is one more press on "Remove", and the home
   screen behind the box reads the server again by itself.
3. **Taken.** Her words, the day and the people could be changed while "Save" was on its way, and the earlier
   version was kept: nothing in the box changes until the answer is in.
4. **Taken.** A person's box on the app's People screen showed only a reminder from the bell. An app of today is
   now handed the nearest reminder of any kind for the box (a new field, `any`), as the website shows it; "Remove"
   there takes only that person off. An app of before is handed what it was.
5. **Not taken.** If the only thing on her calendar is a request that runs out while she types, the calendar and
   her draft go at the next reading. One line of text, in a case that needs both at the same second.
6. **Taken.** The phone's wheels can be turned to any day: a day before today is now stopped in the box with "Pick
   today or a later day." (The server still lets yesterday through, for a phone a little behind her saved time
   zone.)

## CodeRabbit's read of part 3 (22 December 2026): two points, one taken

1. **Taken.** When "Remove" did not work, the sentence stood under the dimmed box where she could not read it:
   it is now said inside the open box.
2. **Not taken.** After a step with the bell the answer reads her reminders twice (the bell's own, and the nearest
   of any kind); if the second reading failed the app would be told "try again" although the step was done. The
   first reading already had this, it is two readings of the same table a moment after a write that worked, and
   the list read again shows what is true.

## Astra's read of the design (gpt-6.3-astra, medium, read-only, 21 December 2026, before this plan was written)

Eight points; "not sound enough yet" until these were taken:

1. **Taken.** A wipe of any linked account deletes the whole reminder (my first version only took the person off).
2. **Taken.** A block or closed account of any linked person hides the whole reminder (my first version only
   dropped the name).
3. **Not taken, by the founder's decision.** Astra would keep her words behind a press on the home row too.
4. **Taken.** A reminder with nobody linked still checks that her own account is open and takes her calendar's
   lock; with several people the locks are taken in the bookings code's order.
5. **Taken (a fact I had wrong).** Old dated notes can still be written through the apps' doors; that code stays.
6. **Taken in another way.** Astra: the bell should name the reminder it changes by its number. Built: the server
   finds it (her nearest reminder that is this person alone with no words). A number from the browser would let a
   box that shows a shared reminder make a new one at every press; and a reminder of that kind made on the calendar
   is the same thing as the bell's, so replacing it is what "set it to next week" means.
7. **Taken.** Whether the calendar is drawn counts reminders, on the website and in the apps' door.
8. **Taken (part 3).** How the app's calendar opens things is decided when part 3 is built. (Astra first said the
   app's calendar has no pop-up; its second read corrected that: calls and requests open in one,
   `mobile/src/home/calendar-box.tsx`, and the reminder uses it too.)

## Astra's read of this plan (gpt-6.3-astra, high, read-only, 21 December 2026, before any code)

Eight points; "not sound enough to build part 1 yet" until these were taken:

1. **Taken.** The change of tables must not break code that is still running the old shape while the new one is
   being deployed: the old column stays for now (see "Tables").
2. **Taken.** A shared reminder is read whole before anything is picked for one person.
3. **Taken.** Taking Sam off is a guarded step of its own.
4. **Taken.** Adding from the calendar checks on the server that she is a host.
5. **Taken.** After the bell, the box shows the nearest reminder, not always the one just made.
6. **Taken.** The limit of 50 is for adding from the calendar only; part 1 changes nothing a host can do today.
7. **Not taken.** A calendar page she left open could still open the words of a reminder that has been hidden
   since. Those words were written by her and are already on that page; the home row shows them outright by the
   founder's choice. A page shows what was true when it was loaded, as with her notes.
8. **Taken.** Two statements about the apps were inexact; both are put right above.
