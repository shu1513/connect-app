# Plan 94: "Available hours", set by painting on a calendar

The founder looked at the page "Hours and time off" on 7 December 2026 and said three things.

1. **The opening sentence can go:** "People can ask you for a call in the hours you set here.
   Several people may ask for the same time, and you choose who you take."
2. **The page is called "Available hours"** instead of "Hours and time off".
3. **A real calendar replaces the form.** "Instead of this complicated setting, how about just a
   visual calendar where someone can click and drag to select her available hours (a real
   calendar), with option to make it repeat and edit individual time slot. So I can edit and then
   save the slots on that visual calendar."

Fable said yes and described the calendar below. The founder asked for the plan to go to Astra
before anything is built. Astra read it on 7 December (gpt-6.2-astra, effort high); what it
changed is at the end. **Parts 1 and 2 are built:** the rules, and the website's page with the
calendar. Part 3, the phone apps' screen, is not built yet: in the apps the screen has the new
name and still shows the list and the form.

## Decided by the founder

- **A newly painted block repeats every week, unless she chooses "Only this date".** The
  founder's words "with option to make it repeat" can be read the other way (one date first).
  Fable picked "every week" because every host's hours today repeat weekly, and a host who
  paints Monday morning and finds it open on one Monday only would be closed without knowing.
  The founder, asked: "I agree with you." (Astra suggested the other way; the founder's answer
  stands.) The choice is asked in a small box the moment the block is painted, so she sees which
  one she got.

## The rules, told with Anna

Anna is a host. Her calendar's time zone is New York.

**Her usual week.** Anna opens "Available hours" and sees this week, Monday to Sunday, as a grid
of hours. She presses on Monday at 9 AM and drags down to noon. A block appears, and a small box
beside it asks "Every Monday" or "Only Monday, December 14". "Every Monday" is already chosen.
She presses Save. From now on people can ask her for a call on any Monday between 9 and noon.
This is what "weekly hours" are today; nothing about them changes underneath.

**One date that is different.** On Monday, December 21, Anna can only start at 10. She goes to
that week with the arrow, drags the top of the block down to 10, and the box asks "Every Monday"
or "Only Monday, December 21". She chooses the date and saves. That Monday now has **its own
hours**: 10 to noon. Every other Monday stays 9 to noon.

**An extra date.** Anna is usually closed on Saturdays. For Saturday, December 19, she paints 2 to
5 PM and chooses "Only Saturday, December 19". That Saturday is open from 2 to 5; no other
Saturday is.

**A date closed.** On Monday, December 28, Anna presses her block and chooses "Remove", then
"Only Monday, December 28". That Monday has its own hours, and they are none. The day's column
says "Closed on this date".

**The rule behind the last three is one rule:** a date either follows her usual week, or it has
its own hours for the whole day, which stand in place of the usual week on that date. Once a
date has its own hours, a later change to "every Monday" does not reach it. The date's blocks
are drawn with a small mark ("Only this date"), and the date's heading has "Back to my usual
hours", which removes the date's own hours. (On the heading, not in a block's box: a closed date
has no block to press.)

**Time off stays what it is.** A holiday from December 24 to January 2 is still added under the
calendar, with a from and a to, and it still closes everything inside it, usual hours and a
date's own hours alike. On the grid it is drawn as a grey striped band so she sees why a day is
closed. (One date closed can now be done either way; time off is the tool for several days.)

**Members only.** The box of a block has the tick "Members only", shown to a host who may keep
hours for members (the same rule as today, `mayKeepMemberHours`). It can be ticked on a usual
block and on a block of one date.

**Her members' room is counted from her usual week only,** as today (four weeks of her weekly
hours). A date's own hours never add to it and never take from it, exactly as time off does not
today. So only a change to the usual week can lead to the step "Fewer hours: what happens to
your members".

**Save is one step.** Anna can paint, stretch, move and remove as much as she likes; nothing
counts until she presses Save. Then everything is saved together or nothing is. So moving her
Monday hours to Tuesday is seen as what it is, a move, and not as a cut followed by an addition.
If the usual week she saves is shorter and her members no longer fit, or an invitation would be
taken back, nothing is saved and the step for her members is shown on the same page, with her
painted changes still there. She chooses for each member and saves again, or goes back to her
painting.

**Her calendar's time zone, everywhere on this page.** The grid's days, its "today" and the
place of time off are worked out in her calendar's time zone, never in the browser's or the
phone's. A date's own hours are stored as that date and clock times (December 21, 10:00 to
12:00), as her weekly hours are stored as clock times. If she changes her calendar's time zone,
December 21 at 10:00 stays December 21 at 10:00 in the new zone, as her weekly hours do today;
booked calls and time off keep their exact moments.

**What does not change:** a call that is already booked stays booked when its hours are removed
(as today). Requests, kept times, notice, break, call lengths, how far ahead she can be booked:
all as today.

## What is built, in three parts

### Part 1: a date's own hours (the rules, no page yet)

**A new table, `day_hours`** (migration `0112`; check the number on the day): one row for each
date that has its own hours. `host_id`, `day` (a calendar date), and `hours`: the day's list of
blocks, each with a start minute, an end minute and "members only". No row means "follows my
usual week". A row with an empty list means "closed on this date". One row per host and date
(the two together are the key). The list is read through one small function that checks its
shape, and written only by the save below.

**Open times** (`src/lib/booking/slots.ts`). `hoursAsStretches`, `openStarts` and `memberStarts`
take the dates with their own hours beside `weekly`.
- For each date looked at: if the date has a row, its list is used; otherwise the weekly hours of
  that weekday. Everything after that (`momentOf`, joining stretches over midnight, time off,
  busy times, the days the clocks change) is untouched.
- **Which hours a date has is decided first, and only then is "members only" filtered.** Say
  Monday is usually open to everyone, and Monday the 21st has only a members-only block. For the
  public that Monday is closed. It must not fall back to the usual Monday because its list
  "looks empty" after filtering. The same order holds in both layouts inside `memberStarts` and
  in its question "does this call fit the general hours?".
- **Looking back.** Today the stretches look 14 days back for where running hours began. A date
  with its own hours can be that beginning: a host whose hours never stop was closed one Monday
  months ago, or a host with no weekly hours opened three weeks of dates. So hours that reach
  all the way back through the 14 days are followed further, until their beginning is in sight
  or it is certain they never began, and no old row is ever deleted. Otherwise the times laid
  out would jump on the day such a date slips out of the 14 days, and a time already asked for
  could be refused at payment. (The same care time off already gets with "the latest time off
  that is over".) A host with no such date gets exactly the 14 days, as before.

**Where a host's hours are read:**
- `offerOf` (`src/lib/booking/bookings.ts`) reads her dates and hands them on in `Offer`, so the
  open times shown, `isOpenStart` at booking and at payment, the member's listing, the invitation
  preview and the month calendar on her page all agree: they share this path. Today `offerOf`
  answers "cannot be booked" when she has no weekly hours; it also lets through a host who has
  a real block (one with a length, on a date from today on in her time zone). A closed date or a
  past date does not count.
- "Hosts to explore" (`hostsWhoFit` in `src/lib/profiles/search.ts`) asks for a host with weekly
  hours for everyone; it also takes a host with a block for everyone on a date from today on.
  (Search by name asks for no hours at all and is not touched.)
- "Getting started", the step "Set up your calendar" (website and app), and the sentence "You
  have no hours yet, so nobody can book you" use the same "has a real block" question.
- `mayKeepMemberHours` also says yes to a host who has a members-only block on a date.

**Saving** (`src/lib/booking/calendar.ts`). One new function, `saveHours`, takes a whole set:
weekly stretches removed (by id), weekly stretches added, dates whose own hours are set (each
with its full list for the day), and dates put back to the usual week. One step under the
calendar's lock:
1. Her weekly total is read (`hostMinutes`).
2. Weekly removals, then additions, with today's checks (`applyHoursChange`'s: a real weekday,
   end after start, no overlap, at most 6 stretches a day). An id that is no longer hers refuses
   the whole save ("changed in the meantime").
3. Each date: its row written or deleted. The list is checked the same way; the date is not
   before today and at most a year ahead by the calendar.
4. "Members only" anywhere in the set is refused for a host who may not keep such hours.
5. Her weekly total is read again. **If it did not fall, the set is saved,** and choices for
   members sent with it are refused (nothing to choose). A move, a "members only" tick or a
   change of dates alone can therefore never start the member step.
6. **If it fell,** the cut is worked out (`workOutCut`). With no choices sent: if her members no
   longer fit **or any invitation would be taken back**, everything is rolled back and the step
   is the answer; if it touches nobody, the set is saved. With choices sent: they are checked
   against the mark and saved with the set by today's `saveCut`.

So there is one save, and its answer is "saved" or "choose for your members"; no separate
preview. **The old functions stay exactly as they are** (`changeWeeklyHours`,
`previewWeeklyHoursChange`, `addWeeklyHoursOnDays`), because phone apps already installed call
them and lean on their small differences. `saveHours` uses their inner pieces
(`applyHoursChange`, `workOutCut`, `saveCut`, `takeBackInvitations`) and does not replace them.

**Closing an account** (`src/lib/profiles/wiping.ts`) deletes her `day_hours` where it deletes
her weekly hours and time off.

**Checks:** unit tests in `slots.test.ts`: a date's own hours replace the weekday's; a closed
date; an extra date; a date with only a members-only block is closed to the public and open to
a member; both days the clocks change; a date's hours running into the next day's weekly hours
over midnight; for a host whose hours never stop, the same future time is offered before and
after an old date leaves the 14 days. Tests for `saveHours` against a database: all or nothing;
a move is no cut; a cut needs choices; a cut that only takes back an invitation, saved together
with a change of a date, saves nothing and answers with the step.

### Part 2: the website page

**The page** (`src/app/host/calendar/page.tsx`), top to bottom:
- "← Hosting", the title **Available hours**, no opening sentence.
- One small line: "Times are in your calendar's time zone (America/New York)."
- **The calendar** (a new piece, `src/components/hours-grid.tsx`): one week with its dates, arrows
  to the days before and after, "This week". Seven days side by side on a wide screen, three on a
  narrow one, where the arrows move three days. The hours stand in a window that scrolls inside
  itself and opens at 8 AM.
- **Save** and **Undo my changes**, shown once something was changed, with the line "You have
  changes that are not saved." Leaving the page with unsaved changes asks first (the browser's
  own question).
- Under it, unchanged: "Taken by your own bookings" (when there are any), "Time off", the time
  kept for one person, "Your choices".

The sections "Add hours" and "Your weekly hours", with their forms, are gone: the calendar is
both.

**What the grid draws:** her open hours as filled blocks (a block of one date carries a small
"Only this date" mark; a members-only block says "Members"); "Closed on this date" in the column
of a date whose own hours are none; time off as a grey striped band.

**How she changes it:**
- **With a mouse:** press on empty time and drag down paints a block. Drag a block's top or
  bottom edge to make it longer or shorter. Drag the block to move it up or down its day. What
  she drags snaps to 15 minutes.
- **With a finger:** a tap on empty time makes a one-hour block there. Its two edges have
  handles to drag. (Dragging on empty time would fight with scrolling the page, so painting by
  drag is for the mouse.)
- **Without dragging at all:** a button "Add hours" under the grid opens the same box, with day,
  from and to as fields. A keyboard, a screen reader and the check scripts use this way.
- **The box of a block** (opens when a block is painted, dragged or pressed): from and to, typed
  to the minute (hours saved today as 9:10 stay 9:10; only dragging snaps); "Every Monday" or
  "Only Monday, December 14"; "Members only" when she may; "Done" and "Remove". Closing the box
  without "Done" leaves the block as it was. Changing a usual block on a date and choosing "Only
  this date" gives that date its own hours: the day's other usual blocks are copied into it
  exactly as they are.
- **A new block for every week can be put on several days at once:** the box has a tick for each
  day of the week, with the day she painted on ticked. (The old form had these ticks, plan 75
  part 5a; they are kept.)
- **A day's name opens that day:** "Add hours", "Close this date" (the date gets its own hours,
  and they are none) and, for a date with its own hours, "Back to my usual hours". Under the
  name of such a date stands "Own hours" or "Closed", always in sight.
- **When a date's own hours are exactly her usual week's again** (she changed them back, or
  removed the only block of an extra date), the date simply follows her usual week again.
- **Days that have passed** are drawn pale and cannot be changed. The arrow back stops at this
  week; the arrow forward goes a year ahead, as far as a date can have its own hours.
- **Leaving with changes that are not saved asks first:** closing or reloading the page (the
  browser's own question), and a link inside Connect ("Leave this page without saving them?").

**Saving.** Save sends the whole set to a server action, which calls `saveHours` (and checks
"members only" on the server, as the old actions did). The answer is either a sentence ("Your
hours are saved. Calls already booked still happen.") or the step for her members. That step is
shown on the same page, in place of the grid, from the same finished words the phone app is sent
today (`cutAnswer`, moved to `src/lib/booking/cut-answer.ts` so both use it; its line "what
changes" lists each stretch of the usual week that goes and each that comes). Her choices are
sent with the same set and the mark. A refusal ("The members you keep need 2 hours a month…") is
said in the step and nothing is saved. If her choices were made on facts that changed meanwhile,
she is told and brought back to her calendar, where Save shows the step as things stand now.
Someone whose sign-in ran out while painting is told so and keeps what she painted. The separate
page `/host/calendar/cut` and the actions `addHours`, `editHours`, `removeHours` and
`saveCutAction` are removed.

**Where the rules of the grid live:** `src/lib/home/hours-draft.ts` (what she painted and has not
saved, what a day shows, what one change does, the set Save sends, and the grid's words), with
unit tests. It is in the folder the phone app reads, so Part 3 uses the same rules and words.

**The name, everywhere:** the page's title and tab, the links on the Hosting page and the home
page, the button in the box of a kept time (plan 93), the sentences that say 'look at "Hours and
time off" again', `CALENDAR_WORDS.title`, and the tests and check scripts that pin those words.
Old plans keep the old name; they are history. **In the phone apps too, already in this part:**
the screen's title and the buttons that lead to it say "Available hours", and the opening
sentence is gone there (the server sends no words for it), so the two never name the page
differently. The screen itself is Part 3.

**Checks:**
- `scripts/journey-check.ts` adds hours through the library and only has a sentence to update.
- `scripts/membership-journey-check.ts` posts the old forms and waits to be sent to
  `/host/calendar/cut`. Its rules (a cut needs choices, choices made on old facts are refused)
  move to calls of `saveHours`; the page's side of the step is walked once in the browser check.
- `scripts/hosting-browser-check.ts` has a new part, with a real mouse in a hidden Chrome set to
  Tokyo while her calendar is New York's: "Add hours" without dragging; a block painted by
  pressing and dragging, saved for one date only (the usual block copied beside it); a block's
  edge dragged, saved for every week, which does not reach that date; her time off drawn at her
  calendar's hours; a date closed from its name; a link that leads away asking first; "Undo my
  changes"; the step for her members shown on the page, refused, then saved with the member
  paused; and on a phone three days, nothing wider than the screen, and a tap that makes one
  hour. What it saved is read back from the database. (That the open times follow those rows is
  Part 1's check, `scripts/hours-set-check.ts`, which reads them through `offerOf`.)
- A look on a real narrow screen with a finger is the founder's or a phone walk's: a script
  cannot feel a drag.

### Part 3: the phone apps

Every feature goes into the apps too (the founder's standing rule).

- **What an installed app is sent stays whole.** The calendar screen still gets every field it
  gets today (the weekly list and its labels, `intro` as words, `ask.change` as words). `intro`
  is sent empty, so the opening sentence is gone there too without an update. The old step
  (`changeHoursFor`: `weekday` or `weekdays`, `look: true`, its answers) is not touched. An app
  that is not updated still changes the usual week and simply does not show a date's own hours.
- **New in the door** (`src/lib/app-door/calendar.ts`): the screen is also sent her dates with
  their own hours and the words of the grid; one new step saves a set through `saveHours`. The
  app's own rule is kept there: while memberships are not fully on for the apps, a set is
  refused if it adds, changes or removes anything "members only", on a weekly stretch or in a
  date's list (also a date emptied or put back to the usual week that had such a block), or if
  it would be answered with the member step.
- **The screen** (`mobile/src/app/hosting/calendar.tsx`): the list and the form make way for the
  grid, built like the app's home calendar (`mobile/src/home/calendar.tsx`) but in her
  calendar's time zone: three days in sight, a tap for a one-hour block, handles on its edges,
  the same box, Save. The title is "Available hours" on the screen and on the two buttons that
  lead to it.
- The files the app's bundler reads (`src/lib/home`, `app-door`, `connection`) must import
  nothing outside those folders; the bundle is proved with `npx expo export` after the change.

#### Part 3 as built (7 December 2026)

- **One new step, "set"** (`POST /api/app/hosting/calendar/set`, `saveSetFor` in the door): a
  whole set (`remove`, `add`, `dates`, and from the step for her members `cut`) saved through
  the website's own `saveHours`. The reading of the screen also carries `grid`: her calendar's
  time zone, today there, her usual week as minutes, her dates' own hours from today on, her
  time off, and `membersLocked` (a sentence, or nothing).
- **The app's rule for members** is kept in the door: while memberships are not fully on for the
  apps, a set that adds, changes or removes anything "members only" is refused, and so is one
  the server would answer with the step for her members. Hours for everyone beside such hours
  can still be saved. On the screen a members-only block cannot be dragged, and its box says
  why.
- **The screen**: three days from today (never a day that has passed), the hours from 7 AM to
  10 PM, widened to her earliest and latest hours, with "Show the whole day" under it. A tap
  on an empty time makes one hour and opens the box; a block's upper and lower edge can be
  dragged; a tap on a block opens its box (times, "Every week" with the weekdays or "Only this
  date", "Members only" where it is offered, Done, Remove); a day's name opens "Add hours",
  "Back to my usual hours" and "Close this date"; "Add hours" under the calendar is the way
  without tapping the calendar. One Save sends everything; "Undo my changes" drops it.
- **Leaving with hours that are not saved asks first** (the link back, the phone's own way
  back, a swipe): "Stay" or "Leave".
- **The step for her members** opens from Save on the same screen. A refusal of her choices
  closes it; what she painted stays, and Save shows the step again as things stand then.
- **Different from the plan above:** the app is sent the calendar's data, not its words. The
  words and the rules of the calendar are the website's own file
  (`src/lib/home/hours-draft.ts`), which the app's bundler reads, as it does the home
  calendar's rules. One set of words, and nothing to keep in step.
- The app's old rules for the list and the form (`tickDay`, `addHoursBody`, `hoursBody`) are
  removed: nothing used them any more. The server's old step stays for installed apps.
- Tried on the iPhone simulator and on the Android test phone, with a real test host: the
  calendar as drawn, a tap for a new hour, an edge dragged, a block of a quarter of an hour
  opened and removed, a day's name, Save, and leaving with and without "Leave".
- Tried once more on the Android test phone after the last fixes (8 December 2026); all of it
  worked. Seen there: in the box "New hours", with "Every week" chosen, the seven weekdays
  made the box taller than the screen, so "Done" was out of sight until she scrolled inside
  the box, and nothing showed that the box scrolls.
- **"Done" stays in view (8 December 2026, the founder: "Yes, fix it").** In the box for her
  hours, "Done", "Remove" and the sentence about what is wrong with her times sit in a strip
  under the part that scrolls. The weekdays scroll above it, and the list cut off by the strip
  shows that there is more. The home calendar's boxes use the same box and are not changed:
  they hand it no strip.

## Which points are whose

**The founder's:** the name "Available hours"; the opening sentence removed; a real calendar to
paint on in place of the form; blocks can repeat or not; a block can be edited on its own; edit
first, then Save; a new block repeats every week unless she chooses the date.

**Fable's (not confirmed):** a date's own hours replace the usual week for the whole day; a
date's own hours do not count for members' room; dragging snaps to 15 minutes; a tap makes one
hour; a date's own hours can be set up to a year ahead; time off stays its own list under the
calendar; the member step moves onto the same page; the "Add hours" button as the way without
dragging; "Close this date" and "Back to my usual hours" behind the date's name. And in Part 2:
the box opens after every paint and drag, and nothing changes without "Done"; a date whose own
hours equal her usual week's follows the usual week again; days that have passed cannot be
changed and the arrows stop at this week and a year ahead; a link inside Connect asks before
she leaves unsaved changes; the page is as wide as the home page, so seven days have room; the
sentence "Your hours are saved. Calls already booked still happen."; the colours of the blocks;
a new block on a date that already has its own hours can only be for that date (Astra's check
of Part 2 wanted "every week" offered there too; not taken, because that date no longer
follows the usual week, so such a block would not be drawn on the day she painted it); "Sign
out" asks before she leaves unsaved changes too. And in Part 3 (the phone apps): the hours
from 7 AM to 10 PM with "Show the whole day"; leaving asks with "Stay" and "Leave"; the
sentence about the last save goes away when she paints again; a members-only block is locked
in the app while memberships are not fully on there; the app reads the calendar's words from
the website's own file instead of being sent them.

## What Astra's check changed (7 December 2026)

Taken:
- A date's own hours are one row per date holding the day's list, with an empty list for a
  closed date. The first draft stored a closed date as one row from 0 to 0, which the rest of
  the code reads as "the whole day" in one place and as "a block for everyone" in another.
- Which hours a date has is decided before "members only" is filtered.
- No old row is deleted, and the look-back reaches her latest date with its own hours.
- The save decides about members once, from the usual week before and after, and also answers
  with the step when only an invitation would be taken back.
- The old functions and everything an installed app is sent stay as they are; the new save sits
  beside them.
- "Members only" is checked on the server for dates too, and the app's rule also covers a date
  that loses such a block.
- The page works in her calendar's time zone throughout.
- A closed date gets its control on the date's heading; narrow screens move three days.
- Typed times keep their minutes.
- Only "Hosts to explore" asks for hours, not search by name. The two journey scripts are
  described as they really work.
- No separate preview of a set. No limit of 60 dates (one bound is enough: a year ahead).

Not taken, and why:
- **"Only this date" as the first choice.** The founder decided the other way.
- **The phone apps later, or never.** The founder's standing rule is that every feature goes
  into the apps; they are Part 3.
- **A rule for a time kept for one person after a host's last dated block has passed.** A host
  with no hours at all cannot be booked today either, kept time or not; this is that case and
  gets no rule of its own.
- **Refusing a save when another tab changed the same date meanwhile.** The later save wins for
  that date. It is her own calendar, and a date's hours touch no member and no money.

## What is not built, and why (kept up to date)

All three parts are built.

Left out on purpose, and why:

- **Her booked calls and kept times drawn on the grid.** In the first draft; taken out as more
  than was asked. Removing hours never removes a booked call.
- **Time off painted on the grid.** It is drawn there but added in its own list, because it
  often spans many days, which a week grid does poorly. Can be added later if asked.
- **Repeats other than weekly** (every second week, the first Monday of a month). Not asked for.
- **A month view for setting hours.** The week is where dragging works; the host page's month
  calendar (plan 70) already shows the result.
- **Unsaved changes kept when the page is closed.** The browser asks before she leaves; what she
  did not save is gone.
- **Dragging a block to another day.** A block is dragged up and down its own day. To move
  Monday's hours to Tuesday she removes one and paints the other, and Save sends both together,
  so it still counts as a move and not as a cut. Dragging across days would need a rule for a
  usual block dropped on a date that has its own hours; left out until someone misses it.
- **Painting by dragging with a finger.** A finger taps for one hour and drags the two edges; a
  drag on empty time scrolls the page, as everywhere on a phone.
- **In the apps, a block is not moved by dragging it, and empty time is not painted by
  dragging.** A drag there scrolls the screen, as on the website under a finger. A tap makes
  the hour, and the two edges are dragged.
- **In the apps, members-only hours cannot be changed** while memberships are not fully on for
  the apps (the rule for the app stores, plan 45). They are changed on the website.
- **In the apps, a screen left open across midnight** (in her time zone) still shows yesterday
  as today until it is opened again, and drops unsaved painting if yesterday had its own hours.
  Astra's check raised both; left as they are, because opening the screen again cures them.
- **An installed app that is not updated** keeps its list and form; it does not show a date's
  own hours. It gets the calendar with the next build of the apps.
- **A look on a real phone with a real finger.** The check script taps and drags in a hidden
  Chrome that pretends to be a phone. How the handles feel under a thumb is for the founder's
  look or a phone walk.
- **The back button of the browser does not ask before leaving unsaved changes.** Closing,
  reloading and links inside Connect ask; the browser gives a page no say over its back button
  inside one site without taking over its history, which is more than this page should do.

## Open hours are green (13 December 2026)

The founder, looking at the calendar picture on "Become a host": "when someone is available,
maybe we use green as the color on the calendar?" Her open hours are now light green with
dark green words, on the website and in the phone apps; a date's own hours keep the dashed
edge, in green. They were light orange. The time-off band and everything else are unchanged.
Which green is the builder's choice (plans/108, the section of 13 December 2026).
