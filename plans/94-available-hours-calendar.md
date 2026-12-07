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
before anything is built. **Nothing in this plan is built yet.**

## For the founder to say yes or no

Only one point needs the founder, because the founder's own words can be read both ways.

- **Does a newly painted block repeat every week, or stand on that one date?** The founder wrote
  "with option to make it repeat", which reads as: one date first, repeating as a choice. Fable's
  pick is the other way round: a new block repeats **every week** unless she chooses "Only this
  date". The reason: every host's hours today repeat weekly, a host who sets up her page wants
  her usual week, and a host who paints Monday morning and finds it open on one Monday only
  would be closed without knowing. Either way the choice is asked in a small box the moment the
  block is painted, so she sees which one she got. The plan below is written with "every week"
  first; turning it round changes one line.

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
"Only Monday, December 28". That Monday has its own hours, and they are none.

**The rule behind the last three is one rule:** a date either follows her usual week, or it has
its own hours for the whole day, which stand in place of the usual week on that date. Once a
date has its own hours, a later change to "every Monday" does not reach it. The date's blocks
are drawn with a small mark ("Only this date"), and its box has "Back to my usual hours", which
removes the date's own hours.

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

**What does not change:** a call that is already booked stays booked when its hours are removed
(as today). Requests, kept times, notice, break, call lengths, how far ahead she can be booked:
all as today.

## What is built, in three parts

### Part 1: a date's own hours (the rules, no page yet)

**A new table, `day_hours`** (migration `0112`; check the number on the day):
`id`, `host_id`, `day` (a calendar date in her calendar's time zone), `start_minute`,
`end_minute`, `members_only`. A date has its own hours when it has at least one row. A date
closed for the day is one row with no length (start and end both 0), so that "has its own hours"
never needs a second table. Index on `(host_id, day)`.

**Open times** (`src/lib/booking/slots.ts`). `hoursAsStretches`, `openStarts` and `memberStarts`
take the dates with their own hours beside `weekly`. For each date looked at: if the date has
its own hours, those are used; otherwise the weekly hours of that weekday. Everything after that
(joining stretches over midnight, time off, busy times, the day the clocks change) is untouched.
"Members only" on a date's block is filtered exactly as on a weekly stretch.

**Where a host's hours are read:**
- `offerOf` (`src/lib/booking/bookings.ts`) reads her dates from 14 days back (the look-back the
  stretches already use) and hands them on. Today it answers "cannot be booked" when she has no
  weekly hours; it must also let through a host who has only dates of her own from today on.
- Search (`src/lib/profiles/search.ts`) finds a host who has general weekly hours; it must also
  find one who has a general block on a date from today on.
- The "Getting started" step "Set up your calendar" (`hasHours`) counts either kind.
- Every other caller of the three slot functions gets the dates through `Offer`.

**Saving** (`src/lib/booking/calendar.ts`). One new function, `saveHours`, takes a whole set:
weekly stretches removed (by id), weekly stretches added, dates whose own hours are set (each
with its full list for the day), and dates put back to the usual week. It runs as one step under
the calendar's lock:
1. removals, then additions, with today's checks (a real weekday, end after start, no overlap,
   at most 6 stretches a day); an id that is no longer hers refuses the whole save ("changed in
   the meantime");
2. each date: its old rows deleted, its new rows written, with the same checks, the date not in
   the past and at most a year ahead, and at most 60 dates with their own hours;
3. then exactly what `changeWeeklyHours` does today: if the weekly total did not shrink, done;
   if it did, the cut is worked out, and members' choices are needed or checked against the mark.

`changeWeeklyHours`, `previewWeeklyHoursChange` and `addWeeklyHoursOnDays` keep working for the
phone apps that are already installed; inside, they become a set of one, so there is one path.
A preview of a set (`previewHours`) works as the preview does today: the step is run and thrown
away.

**Closing an account** (`src/lib/profiles/wiping.ts`) deletes her `day_hours` where it deletes
her weekly hours and time off. Rows for dates more than 14 days past are deleted whenever she
saves.

**Checks:** unit tests in `slots.test.ts` (a date's own hours replace the weekday's; a closed
date; an extra date; members only on a date; a date on the day the clocks change; a date's hours
running into the next day's weekly hours over midnight) and for `saveHours` (all or nothing; a
set that moves hours is no cut; a set that cuts needs choices).

### Part 2: the website page

**The page** (`src/app/host/calendar/page.tsx`), top to bottom:
- "← Hosting", the title **Available hours**, no opening sentence.
- One small line: "Times are in your calendar's time zone (America/New York)."
- **The calendar** (a new piece, `src/components/hours-grid.tsx`): one week with its dates, arrows
  to the week before and after, "This week". Seven days side by side on a wide screen, three on a
  narrow one (as "Your calendar" on the home page does). The hours stand in a window that
  scrolls inside itself and opens at 8 AM.
- **Save** and **Undo my changes**, shown once something was changed, with the line "You have
  changes that are not saved." Leaving the page with unsaved changes asks first (the browser's
  own question).
- Under it, unchanged: "Taken by your own bookings" (when there are any), "Time off", the time
  kept for one person, "Your choices".

The sections "Add hours" and "Your weekly hours", with their forms, are gone: the calendar is
both.

**What the grid draws:** her open hours as filled blocks (a block of one date carries a small
"Only this date" mark; a members-only block says "Members"); time off as a grey striped band;
her booked calls, her own bookings and her kept times as thin grey bars, read as the small week
of plan 92 reads them, so she sees what a block has in it.

**How she changes it:**
- **With a mouse:** press on empty time and drag down paints a block. Drag a block's top or
  bottom edge to make it longer or shorter. Drag the block to move it, within its day or to
  another day. Everything snaps to 15 minutes.
- **With a finger:** a tap on empty time makes a one-hour block there. Its two edges have
  handles to drag. (Dragging on empty time would fight with scrolling the page, so painting by
  drag is for the mouse.)
- **Without dragging at all:** a button "Add hours" under the grid opens the same box, with day,
  from and to as lists. A keyboard, a screen reader and the check scripts use this way.
- **The box of a block** (opens when a block is painted or pressed): from and to; "Every
  Monday" or "Only Monday, December 14"; "Members only" when she may; "Remove"; and on a date
  with its own hours, "Back to my usual hours". Changing a usual block on a date and choosing
  "Only this date" gives that date its own hours: the day's other usual blocks are copied into
  it as they are.

**Saving.** Save sends the whole set to a server action, which calls `saveHours`. The answer is
either a sentence ("Your hours are saved.") or the step for her members. That step is shown on
the same page, in place of the grid, from the same finished words the phone app is sent today
(`cutAnswer`, moved so both use it; its line "what changes" lists each change of the set). Her
choices are sent with the same set and the mark. The separate page `/host/calendar/cut` and the
actions `addHours`, `editHours`, `removeHours` and `saveCutAction` are removed.

**The name, everywhere:** the page's title and tab, the links on the Hosting page and the home
page, the button in the box of a kept time (plan 93), the sentences that say 'look at "Hours and
time off" again', `CALENDAR_WORDS.title`, and the tests and check scripts that pin those words.
Old plans keep the old name; they are history.

**Checks:** `scripts/hosting-browser-check.ts` and the journeys that add hours through the old
form (`journey-check`, `membership-journey-check`) use the "Add hours" box instead. A new part
of the browser check paints a block with the mouse, saves, and reads the open times of her page;
sets a date's own hours and reads that date and the week after. A look on a real narrow screen
with a finger is the founder's or a phone walk's: a script cannot feel a drag.

### Part 3: the phone apps

Every feature goes into the apps too (the founder's standing rule).

- **The door** (`src/lib/app-door/calendar.ts`): the calendar screen is also sent her dates with
  their own hours and the words of the grid; one new step saves a set, with the app's own rule
  kept (while memberships are not fully on for the apps, nothing that touches members is saved
  from an app). The old steps stay for apps already installed: such an app still changes the
  usual week and simply does not show a date's own hours until it is updated.
- **The screen** (`mobile/src/app/hosting/calendar.tsx`): the list and the form make way for the
  grid, built like the app's home calendar (`mobile/src/home/calendar.tsx`): three days in
  sight, a tap for a one-hour block, handles on its edges, the same box, Save. The title is
  "Available hours" on the screen and on the two buttons that lead to it.
- The files the app's bundler reads (`src/lib/home`, `app-door`, `connection`) must import
  nothing outside those folders; the bundle is proved with `npx expo export` after the change.

## Which points are whose

**The founder's:** the name "Available hours"; the opening sentence removed; a real calendar to
paint on in place of the form; blocks can repeat or not; a block can be edited on its own; edit
first, then Save.

**Fable's (not confirmed):** a new block repeats every week unless she says otherwise (asked
above); a date's own hours replace the usual week for the whole day; a date's own hours do not
count for members' room; 15-minute steps; a tap makes one hour; at most 60 dates with their own
hours, at most a year ahead; time off stays its own list under the calendar; the member step
moves onto the same page; booked calls and kept times drawn as grey bars; the "Add hours"
button as the way without dragging.

## What is not built, and why (kept up to date)

Nothing is built yet. Left out on purpose, and why:

- **Time off painted on the grid.** It is drawn there but added in its own list, because it
  often spans many days, which a week grid does poorly. Can be added later if asked.
- **Repeats other than weekly** (every second week, the first Monday of a month). Not asked for.
- **A month view for setting hours.** The week is where dragging works; the host page's month
  calendar (plan 70) already shows the result.
- **Unsaved changes kept when the page is closed.** The browser asks before she leaves; what she
  did not save is gone.
