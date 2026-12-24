# Plan 162: the people who wait, on her hours calendar

**A plan only, not built. It waits for the founder's "go".** Astra read it once ("ready with changes", twelve
points, all taken: see the end). Written 22 December 2026 from the code on `main`
after pull request 566. The founder asked for it ("Yes, write the plan") after talking it through the same
day. Astra was asked for its own proposal first, without seeing mine; what was taken from it is marked.

## What the founder asked, in the founder's words (22 December 2026)

- F1. "if a host has several people have the 'Notify me when the host becomes available at these hours', but
  some hours overlap, and some don't. so maybe 2 people want to get notified if the host is open 2-4 pm
  Tuesday, 1 person want to get notified if the host is open 2-5 pm Tuesday, and 1 person wants to get
  notified if the host is open 1-3 Monday. how would we deal with it? does the host click '4 people are
  waiting for openings' (instead of '7 people are waiting for a time') and see a calendar of how many people
  are wait on what? what's the best way?"
- F2. "when the host presses '4 people are waiting for an opening' those numbers appear on her main calendar
  right there at the homepage or some separate calendar shows up?" Answered: her page "Available hours"; the
  calendar on her Home stays as it is. Not objected to.
- F3. "the host also sees her available hours (her open hours), her taken hours (already booked) right? this
  way she can make the right time slots available". Her open hours: yes. What she is taken for: not today.
  It comes in with this plan.

- F4. The words under the calendar while she has changes that are not saved: "instead of 'Undo my changes'
  maybe just 'Cancel'? instead of saying 'You have changes that are not saved.' maybe a better way of saying
  it? like 'Save my new hours'? I don't know". Proposed and agreed ("Yes, add it"): no sentence; the button
  reads "Save changes"; beside it "Cancel".

## What is there today

- A customer presses "Notify me" on a host's page and marks hours of the week (plans 149, 150, 160).
- Her Home has the line "3 people are waiting for a time" (`WAIT_WORDS.waiting`). The number is people, each
  counted once (`waitingCountOf`), never marked hours. It leads to "Available hours" (`/host/calendar`; in the
  apps her hours screen).
- There, each hour somebody marked carries a small dark number in its lower corner: how many people marked
  that hour, on her own clock (`waitNumbersOf`, drawn in `src/components/hours-grid.tsx` and
  `mobile/src/hosting/hours-grid.tsx`). Overlapping wishes add up per hour. The numbers take no press.
- Numbers only: never who, never when someone asked. Someone she blocked stays in the count (plan 149,
  choice L). This stays.
- A person counts until he books a call with her or stops waiting. So a number stays after she opens the hour.
- The calendar draws her open hours (green; blue for members only) and her time off (grey band). It does not
  draw what she is taken for. An open hour with a booked call in it looks like a free open hour.
- A phone shows three days from today (website and apps); a wide screen the week. The hours people want most
  can be out of sight.

## What changes

The founder's example: Ana and Ben marked Tuesday 2 to 4 PM, Cy marked Tuesday 2 to 5 PM, Dee marked Monday
1 to 3 PM.

1. **The words on her Home**: "4 people are waiting for an opening" ("1 person is waiting for an opening").
   The number is people, as today. Nothing at none. (Astra's wording, close to the founder's "openings".)
   **Changed on 24 December 2026:** "4 people are waiting for a time with you", as a row of its own; see "The
   row on her Home" below.
2. **The most wanted hours stand out.** Of the hours she could still open (the exact rule is in "Changed after
   Astra's read", points 1 and 2), the ones with the highest number get a filled circle. Every other number
   gets a thin outline. In the example: Tuesday 2 to 3 PM and 3 to 4 PM read a filled "3"; Tuesday 4 to 5 PM and Monday
   1 to 3 PM read an outlined "1". With one person waiting, his hours are the highest and are filled.
3. **What she is taken for is drawn**, as grey blocks, on this calendar too, from now on (not calls that are
   over): the calls she accepted with the break after each, times she keeps for someone, her own calls and
   requests as a customer. No names (her Home has them). So a "3" on a green hour with a grey block over it
   tells her that hour is open and cannot be booked.
4. **Coming from the Home line, she lands on the most wanted hour**: the earliest date and hour that is
   filled, with that hour in view; on three columns that day in the middle where it can be. With nothing
   filled she lands where she does today. Opening "Available
   hours" any other way is as today.
5. **A filled number can be pressed.** It opens the box she knows ("New hours") with that date, that whole
   hour (2:00 PM to 3:00 PM) and "Only Tuesday, December 29" chosen. She can change it to "Every week" (not on a date that has its own
   hours already: there the calendar offers only that date, as today). Her other hours of that date stay. Then "Done" and
   "Save", as with every change on this calendar. Outlined numbers take no press, as today.
6. **The key** of the calendar gets "Waiting" beside a sample circle, and "Taken" beside a grey sample.
7. **Under the calendar, while she has changes that are not saved** (F4): the sentence "You have changes that
   are not saved." is gone; the button "Save" reads "Save changes" and has a strong colour; "Undo my changes"
   reads "Cancel". Both do what they do today ("Cancel" throws away everything she has not saved). The two
   are only there while something is not saved, as today. "Save my new hours" was not taken: the same button
   saves a removed or shortened hour. Asking her before she leaves with changes that are not saved stays (the
   website's own browser question; in the apps the box that asks, which keeps its words).

What does not change: the numbers stay after she opens an hour (now outlined, on the green block), because
those people still wait until one of them books; who is told and when (the round every few minutes; while someone keeps
waiting, one message a day about her at most); the counting; the customer's side and its words ("Notify me when
a time opens", "Waiting for a time" on his own list); the calendar on her Home.

## The phone apps

The same in both apps. Which hours are filled is worked out by one rule that the website, the apps and the
server all use, so they cannot disagree, and it is worked out again when she changes something. A copy of the
app from before this plan keeps drawing its plain numbers: it is still sent what it reads today, and the new
things are additions it does not look at. The Home line's new words reach every copy that shows the line (the
words come from the server); what such a copy says aloud for each hour stays as it was built.

## Choices that are mine or Astra's, for the founder's yes or no

- A. "waiting for an opening" (Astra), not "for openings" or "for a time". (Since 24 December 2026: "waiting
  for a time with you", the founder's choice.)
- B. Filled means: the highest number among the hours she can still open. All hours with that number are
  filled, not only one. (Astra; I had asked only for "stronger".)
- C. The press fills in one hour and "Only this date" (Astra): she tries an hour people want without promising
  every Tuesday by accident. Adding hours the usual way stays "Every week" first.
- D. The numbers stay after she opens the hour (Astra). I had proposed to take them away; Astra is right that
  those people still wait.
- E. Taken times are plain grey blocks without names, the look the "Keep a time" calendar on the same page
  has already. (I first said "as on her Home calendar"; grey is less to build and nothing new to read.)
- F. An hour that is open but taken gets an outlined number, not a filled one: she cannot open it again. The
  grey block says that it cannot be booked now.
- H. Filled numbers stand only on dates people could really book: from today to as far ahead as she lets
  herself be booked (2, 4 or 8 weeks), and not sooner than her notice allows (Astra). The number of an hour
  further ahead is outlined.
- I. A date she has closed can get a filled number; the press offers that one hour on that date (Astra).
- J. Calls that are over are not drawn grey: this calendar is for what she can still open.
- G. Her Home calendar gets no numbers (F2).

## How it would be built

- Words: `WAIT_WORDS.waiting` in `src/lib/home/wait-hours.ts`; a short spoken sentence per hour ("Tuesday,
  December 29, 2 to 3 PM. 3 people waiting. Add hours." for a filled one; "… Open." or "… Taken." otherwise).
- One rule, written once in `src/lib/home/` (the phone bundler reads that folder) with tests: from the
  numbers per hour, her hours as drawn for the shown dates, her time off, what she is taken for and now, which
  hours are filled and which date and hour she lands on.
- Website: `src/app/host/calendar/page.tsx` hands the grid what she is taken for (it reads `keepWeekFor`
  already for the "Keep a time" calendar) and whether she came from Home (`/host/calendar?waiting=1`, the Home
  line's new address); `src/components/hours-grid.tsx` draws the grey blocks, the two looks of a number, the
  key, lands on the hour, and opens the box from a press on a filled number.
- Apps: `src/lib/app-door/calendar.ts` and its type add, as optional fields inside `grid`, the facts the rule
  needs (the server's now, her notice and how far ahead she can be booked) and the landing place (what she is
  taken for is sent already for "Keep a time"); `mobile/src/hosting/hours-grid.tsx` draws
  the same; Home's line opens the hours screen with the same mark.
- The words of point 7 in `GRID_WORDS` (`src/lib/home/hours-draft.ts`: `save`, `undo`; `unsaved` stays for
  the apps' box that asks before leaving); the sentence taken out of `src/components/hours-grid.tsx` and
  `mobile/src/hosting/hours-grid.tsx`; a screen reader is still told that something is not saved (the
  status line stays for it, out of sight). `scripts/hosting-browser-check.ts` and `scripts/hours-set-check.ts`
  press these buttons by their words or marks and are brought up to date.
- Checks: the rule's tests; `scripts/time-waits-check.ts` (the founder's example: which hours are filled,
  where she lands, an open hour, a taken hour, time off, one person, a blocked person still counted);
  `scripts/app-calendar-check.ts` for the apps' answer; every check script that reads "are waiting for a
  time" (`git grep`) is brought up to date; pictures of the website (wide and phone width) and both phones for
  the founder before merging.
- Two pull requests: the website with the server's part, then the phone apps.
- Nothing new is kept and nothing new about a person is shown: no database change, no new lawyer point (the
  question about a count of one is with the lawyer already, `docs/for-the-lawyer.md`, plan 149).

## The row on her Home (24 December 2026)

The founder: the line "is just a simple text that is easy to miss. maybe the UI can be better for that? the
wording can also be better?" He was shown three looks and three wordings in pictures, with Astra's view and
mine, and chose:

- **The look:** a slim white row with a thin warm-grey line around it, a small dark-orange calendar, the count
  in bold ("**4 people** are waiting for a time with you") and a small grey arrow at the end. The whole row is
  the link to her hours, as before. Not orange, yellow or green: those are requests, reminders and "available
  now". No bell: the bell is for her own reminders.
- **The words:** "4 people are waiting for a time with you" / "1 person is waiting for a time with you" (my
  wording; his own first idea was "waiting for your time to open"). Astra had picked the old words; the choice
  is the founder's.
- **Where:** right under "Requests for you", as moved the same day (pull request 626).
- **Apps:** the same row (`mobile/src/home/waiting-row.tsx`). The server also sends how the sentence begins
  (`hosting.waitingLead`, "4 people"), which the app draws in bold; a server from before sends none and nothing
  is bold. The app's text is one size smaller than a body line so the sentence stays on one line on an iPhone.
- **Unchanged:** who is counted, when the row shows (never at none), and where it leads.

## Not in this plan, and why

- A second calendar, a chart or a list of the people who wait: the calendar she sets her hours on is where
  she can act (Astra and I agree).
- Who is waiting: the rule from plan 149 stays, numbers only.
- Numbers on her Home calendar (F2).
- Adding the numbers of a day or a week together: Cy, Ana and Ben are the same three people in two hours;
  a sum would count them twice.
- A new message to the people who wait: they are told by what exists.
- Opening an hour with one press, without "Done" and "Save": every change on this calendar is saved together
  when she presses "Save" (plan 94), and her members' hours are checked then.

## Changed after Astra's read of this plan (GPT-6.3 Astra, high, 22 December 2026): "ready with changes"

Twelve points, all taken. (It read the plan before point 7 of "What changes", the words under the calendar,
was added: a change of words only.)

1. **When a number may be filled, exactly.** The whole hour, on a real date, on her calendar's clock, must be
   free of: her hours as she has them painted on that date (`blocksOn`), also members-only ones; time off;
   what she is taken for, breaks included. Tested to the minute; two stretches that only meet do not overlap.
   (Maya is open on Tuesdays from 2:30 PM; three people want 2 to 3 PM: not filled, because "Done" would
   refuse the block.) Not filled either: a date that has six blocks already; an hour of today that has begun;
   a date that has passed. A date closed by its own hours can be filled (choice I).
2. **Over which dates.** From today to the end of how far ahead she can be booked, whatever columns are in
   view, and not sooner than her notice allows: the ordinary booking limits, never the ones for keeping a time.
   Every date and hour tied for the highest number is filled. (On Wednesday, with three people on Tuesday and
   one on Thursday: next Tuesday is filled, not Thursday, and she lands on next Tuesday.) Dates further ahead
   keep their outlined numbers. The number still means "marked this hour", not "will book it".
3. **Worked out where she paints.** One plain file in `src/lib/home/`, run on the first drawing and again
   whenever her changes are different ("Done", removing, closing a date, "Cancel"), and before a press on a
   number is acted on. (Maya presses the filled 3, then "Done": the 3 is outlined at once and cannot be
   pressed a second time.) The server sends the facts, not a finished list. The landing is decided once and
   never moves the calendar while she paints. Her calendar's zone throughout, also on the days the clocks
   change.
4. **What "Taken" is**: exactly the list `keepWeekFor(...).taken` gives, with nothing searched a second time
   and no break added again. In it: a call she accepted (a member's too) with its break; a call now she
   accepted; her own call or waiting request as a customer; a time she keeps for someone; a proposed time
   that really holds the time (also while the customer is at his card step). Not in it, and not drawn: a
   request that waits for her answer, "Available now" being on, proposed times that hold nothing, a card step
   never finished. Time off keeps its own band.
5. **From now on only.** The list has what ends after now. A call earlier this week has no grey block (choice
   J); passed dates stay dim with outlined numbers. Taken is the solid grey the "Keep a time" calendar has;
   time off keeps its stripes on the website and its lighter band in the apps, and the website's key shows
   the stripes. The green or blue block under a grey one keeps an edge, its words and its handles in sight;
   the numbers are on top; the grey lets presses through, so she can still change the hours under a call.
6. **The landing, each in its own way.** Website: `?waiting=1` is read beside `members=1`, used once and then
   taken out of the address, so a refresh opens as usual; seven columns show the week of the date, three
   start the day before it; the hours window is scrolled to the hour; where she is stays across "Save".
   Apps: Home's line passes the same mark as the members' link does today; three days from the day before;
   the page is scrolled once the grid is laid out, once per visit. The apps have every date's hours already.
7. **The press is safe.** A block for one date copies that date's hours as shown and adds the hour: Maya's
   usual Tuesday 9 to 12 stays on December 29, and every other Tuesday stays as it was. The box gets an
   optional first choice of "only this date"; nothing else is new. No shortcut on a date more than a year
   ahead.
8. **The number as a button.** A real button on the website and a pressable in the apps, with a small area of
   its own inside the hour, clear of the handles of the blocks next to it; the rest of the hour paints as
   today; a drag that began elsewhere goes on across it; a scrolling finger scrolls. Outlined numbers and
   grey blocks let presses through. Keyboard: Tab, Enter, Space, a focus ring, and the focus goes back to the
   block after "Done".
9. **Words.** The hour's spoken sentence gets its own shared writer: the date, the hour, the count, and "Add
   hours" only for a filled one; "Open", "Taken" or "Time off" only when true (an outlined 1 can be an empty
   hour that lost to a 3). `src/lib/waits/rules.test.ts` holds the old sentences and is brought up to date.
10. **Checks that would stay green while this was broken.** The rule's own tests (minutes, ties, two
    Tuesdays, no winner, "Done", "Cancel"); `src/lib/home/hours-draft.test.ts` (the morning is kept);
    `scripts/hosting-browser-check.ts` (the press, an outlined number passing a press through, keyboard,
    landing, "Save", refresh; its pictures get waiting people and a taken time); `scripts/time-waits-check.ts`
    (the founder's example); `scripts/app-calendar-check.ts` (a taken stretch against a waiting hour, and an
    older answer); `scripts/home-check.ts`, `scripts/home-browser-check.ts`, `scripts/app-home-check.ts` (the
    line, where it leads, none at nobody, a host with waiting people and no calendar). The apps' readers
    (`isGrid`, `isHome`) learn to check the waiting numbers when they are there.
11. **With plan 161, part 5.** Both touch the same line on Home. If both are built, 161 moves the line first
    and 162 then changes its words and its address there. If 162 comes first, 161 moves the new line as it is.
12. **Two sentences put right.** One message a day holds while someone keeps waiting (stopping and asking
    again starts anew). An hour added for one date does not count toward the room she has for members.

## What part 1 built (the website and the server part, 22 December 2026)

The founder said "build it part by part" on 22 December 2026. Part 1 is the website; the phone apps are part 2.

- **The rule**, in `src/lib/home/wait-spots.ts` with its tests: which numbers stand out, which date she lands on,
  what an hour is "in the way" of, and the spoken sentence of each number. Both the website and the apps read it.
- **Home**: the line reads "4 people are waiting for an opening" and leads to `/host/calendar?waiting=1`.
- **Her hours page**: the most wanted hours she can still open have a filled number, which is a button; the
  others an outlined number that lets presses through. What she is taken for is drawn in plain grey from now
  on. Coming from Home she lands on the earliest filled date with its hour in sight, once; the mark then
  leaves the address. A press on a filled number opens "New hours" with that hour and "Only" that date chosen.
  The key names "Busy" and "Waiting".
- **Under the calendar**: no sentence in sight. "Save changes" and "Cancel" appear while something is not
  saved; the old sentence is still said to someone who cannot see them appear.

**Different from the plan, and why**

- The grey is named **"Busy"**, not "Taken": the calendar for "A time for one person" on the same page already
  calls the same grey "Busy", and one page should not have two words for one thing.
- The shared words `GRID_WORDS.save` and `GRID_WORDS.undo` changed for the apps too, since the apps say them
  from the same file. Until part 2 an app built from this code would show the new buttons beside its old
  sentence. No app is built between the two parts.

**Not built, and why**

- **The fields the apps need from the server** (the server's clock, her notice, how far ahead) come with part 2,
  together with the screens that read them. Nothing an installed app is sent changed in part 1.
- **The hour a clock change skips or repeats** (two nights a year) is not handled on its own: a number on such
  an hour is treated like any other. Waiting for a call at 2 AM on those two nights is too rare to be worth
  its own rule.
- **A person in another time zone, in the weeks around a clock change.** The numbers are counted the way plan
  149 counts them: each person's hours are turned into her clock once, as they fall on their next day. Sam in
  Phoenix (no clock change) marks Tuesday 2 PM; Maya is in Los Angeles. Before Los Angeles changes its clocks
  that is 1 PM for her, after it 2 PM, and for the Tuesdays after the change the number can stand one hour off
  until the change has happened. It puts itself right then. Counting every date on its own would be a new
  counting rule for a few weeks a year; it stays as it is, and the notice Sam gets is always by his real clock.
- **The numbers do not refresh by themselves** while the page stays open; they are as of when she opened it.
  What "can still be opened" does follow the clock, minute by minute, and is checked again at the press.

## Astra's read of the code of part 1 (GPT-6.3 Astra, high, 22 December 2026): "ready with changes"

**Taken**

1. A page left open over midnight kept yesterday's window of days: the window now starts on the date it is on
   her calendar at that moment, also at the press.
2. A break that ends at 12:00:30 counted as ending at 12:00, so the next hour could be filled: an end with
   seconds is now the next whole minute.
3. A call that ended while the page stayed open stayed grey: what is over is left out, by the page's own clock.
4. The grey covered the words and handles of a block under it: it now only darkens what is under it.
5. Read aloud: every grey block says "Busy" with its times (before, only one under a number did); the "not
   saved" line is always there and only its words change, so it is read out; the keyboard's place is scrolled
   into sight when she changed the hour in the box.
6. "Members only" for one date no longer says those hours count toward her room for members: they do not.
7. Checks: the fourth person's day is always inside the week shown (the check failed by itself on a Thursday
   or Friday); "Cancel" brings the number back; "Save" leaves the days and the scrolled hours where they were;
   a press on the grey reaches the block under it; the hidden line is a real status line.

**Not taken, and why**

- **A person in another time zone around a clock change**: see "Not built" above.
- **"Open" said for an hour that is only partly open**: the sentence says what stands in the hour, which is
  why its number cannot be pressed. A word for "partly" would be one more thing to hear for the same answer.
- **More browser checks** (a drag across a number, a filled number by touch): the press and the drag are
  separate handlers that are each checked; the phone apps get their own walk in part 2.

## CodeRabbit's read of part 1 (pull request 568, 22 December 2026)

Six points, all small.

**Taken**

1. **Time off that ends with seconds in it**: its last minute is now in the way too, the same rounding the
   taken times already had.
2. **The check of the one filled hour** compares the whole set now (every Thursday she can still be booked
   on, at 4 PM, and nothing else), where it only looked at the hour before.
3. **The browser check cleans up after itself even when it stops half way**: the taken times are removed
   before their bookings, and the walk to the next week gives up with a clear failure after four presses.

**Not taken, and why**

- **A proposed time that runs out while her calendar stays open** stays grey until she opens the page again.
  The page would need each kept time's last moment as well; the grey only makes a number not pressable for
  those minutes, and nothing wrong is saved. Listed under "Not built" with the numbers that do not refresh
  by themselves.
- **The hour that a clock change skips** (2 AM on one Sunday in March): already under "Not built" above.

## What part 2 built (the phone apps, 22 December 2026)

The same in both apps, walked on the iPhone simulator and on the Android test phone with the four-person
example.

- **The Home line** "4 people are waiting for an opening" opens her hours with the most wanted hour she can
  still open in sight: the three days shown start at that hour's day, and the day names stay on screen.
- **Her hours** draw the times she is taken for as plain grey blocks ("Busy", no names), the filled numbers on
  the hours that reach the most people, and a thin outline on the rest. The key under the calendar says "Busy"
  and "Waiting".
- **A press on a filled number** opens the hours box with that hour and "Only" that date chosen. An outlined
  number lets the press through to the calendar under it, as on the website.
- **"Save changes" and "Cancel"** in place of the sentence about changes that are not saved; a screen reader
  is told once that there are changes.
- **The server part**: her calendar now also sends the server's clock, her notice and how far ahead she can be
  booked, so the app works out the filled hours with the same rule as the website. The app corrects its own
  clock by the server's, so a phone with a wrong clock fills the same hours.

**Different from the website, and why**

- After "Done" in the box the app does not move the reading focus back to the number: the box is the phone's
  own pop-up, which gives the focus back by itself.
- A server from before this part sends no clock and no notice. The app then draws every number with the thin
  outline, and nothing can be pressed wrongly.

## Astra's read of the code of part 2 (GPT-6.3 Astra, high, 22 December 2026): "ready with changes"

**Taken**

1. **The clock could run backwards.** The step for her members takes the calendar off the screen and brings
   it back; the calendar then started again from the server's clock of the first reading, so an hour that
   had begun could be filled once more. How far the server's clock is ahead of the phone's is now measured
   at every reading and kept on the screen.
2. **A filled number sat a few points over the handle of the block that starts at the next hour.** The number
   is five points higher and its touch area smaller: it is clear of both handles.
3. **The landing could push the day names out of sight** although the hour would have fitted under them. How
   many hours fit is now worked out from the height of the screen.
4. **A paused host landed on a number she could not press**, past the sentence about the pause. The screen
   now stays at its top for her.
5. **A grey block that begins before the first hour drawn was read aloud with the wrong start.** The drawing
   is cut to the hours in sight; what is read aloud is the whole stretch.
6. **"You have changes that are not saved" could be said twice** after the step for her members. It is said
   by the screen now, once for what she painted.
7. **What the app accepts from the server** is stricter: the clock must be a moment with its zone, the notice
   at most a month, the weeks at most a year; numbers that stand out are only accepted together with what she
   is taken for; a stretch without a real start and end is refused.
8. **Checks**: the app check now puts one waiting person on her week and reads the number back, without a
   name; the app's own tests cover the stricter rules and an older server.

**Not taken, and why**

- **Time off that ends with seconds, in what is read aloud for an outlined number**: time off is chosen in
  whole minutes, and the number is outlined correctly either way.
- **A check of a waiting person on a busy hour, through the app's door**: the app's door only passes the
  numbers and the taken times on; which number stands out is the shared rule, which has its own tests and the
  server check of part 1.

**The second look** after these changes was on the Android test phone only: the iPhone simulator was in use
by another session by then. The first walk, before them, was on both.

## CodeRabbit's read of part 2 (pull request 569, 22 December 2026)

Three points, all small.

**Taken**

1. **The landing could happen a second time** when she came back from the step for her members: the place
   the page went to is forgotten once that step takes over.
2. **The app check switches "Notify me" on** before it puts a waiting person on her week, so it does not
   fail in a database where the switch was off.

**Not taken, and why**

- **Measuring the server's clock at the middle of the request** rather than at its end: the difference is
  the time the answer travels, a fraction of a second, and the rule works in whole minutes.

