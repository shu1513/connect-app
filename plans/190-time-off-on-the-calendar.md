# Plan 190: a host takes time off on her calendar

**The founder (29 December 2026):** 'instead of "Add time off" which is tucked away somewhere and kind of hard to
get to. … if he wants his new years off, how about he simply clicks those green part on Jan 1st … so how he uses
click/tab and drag to select which day he is available, he also uses the same way to select which day he wants
off. and the default for that would be just for that day instead of every week. … (so we would remove the "add
time off")'.

Then, on the first idea of drawing a day off as grey stripes: "I don't think we need the day off shows as grey
stripes over green. we just take the green off that would be sufficient right?, the default is only taking that
time slot on that day off, but we can also give an option of taking that time slot off for all future weeks.
(maybe an option to select how many weeks she want to take that time slot off also?)"

Then, on the pictures of today's box of a block: 'the first picture it looks like "Remove" button already deletes
this time slot yes? (also I think the default should be "Only Friday January 1" instead of "Every Friday"). if
that is the case, we don't even need to build "Take this time off", the first picture\'s remove is the deletion.
we just add "For {number} weeks" to the first picture. then that is it right? … I thought that we agreed no need
for grey out things.' And on the two pictures of exactly that: "I like the design for this so far. don't worry
about the members problems yet, do the plan flow just for this."

Astra (GPT-6.3 Astra, high) was asked about the idea before any picture and said yes to it. It then read this plan
before the build; what changed after its six points is marked "(after Astra)" below.

## What it is

Maya is a host. She is open every Monday, Wednesday and Friday from 3:00 PM to 5:00 PM. She wants New Year's Day
off, which is a Friday.

On "Available hours" she presses the green block on Friday, January 1. The box "Change these hours" opens, as it
always did. Two things in it are new:

1. Under "Repeat" the first choice, **"Only Friday, January 1"**, is already chosen. (Before, "Every Friday" was.)
2. Between the two choices there is a third one, **"For 3 weeks"**, with the 3 in a small number field she can
   change.

So the three choices are, in this order: "Only Friday, January 1", "For 3 weeks", "Every Friday".

She presses **"Remove"**. The green is gone on January 1 and nowhere else. With "For 3 weeks" it is gone on
January 1, 8 and 15. With "Every Friday" it is gone on every Friday, as before. As always, nothing counts until
she presses "Save changes".

The choice is for both buttons of the box. If she changes the end to 6:00 PM and presses "Done" with "Only
Friday, January 1" chosen, only that Friday becomes 3:00 PM to 6:00 PM; with "For 3 weeks", three Fridays do.

A date she is closed on looks like any day with no hours: an empty column. No grey column, no "Closed" under the
day's name, no "Closed on this date" in the column.

The part "Time off" under the calendar (its list, its two fields and "Add time off") is gone, on the website and
in the phone apps, and so is the grey striped band it drew over the calendar.

**Getting the time back.** She paints the hours again on that date, or presses the date's name over the calendar
and then "Back to my usual hours". Both are there today.

## The founder's points, and mine

The founder's: the way itself (take time off by pressing the hours on the calendar; "Add time off" removed); only
that date as what is chosen first; "For {number} weeks"; today's box and its "Remove" are the way, no new box; no
grey for a day off.

Mine, open to change:

- **"For 3 weeks" counts the date she pressed as the first week.** Pressed on January 1, it is January 1, 8 and 15.
- **The number starts at 3**, as in the picture he saw. It can be 2 up to as many weeks as fit before the last date
  that can have its own hours (a year from today): 52 or 53. A number outside that is brought to the nearest one
  that is allowed. Close to that last date, where not even two weeks fit, the choice is not offered.
- **The order of the three choices**: the one chosen first stands first.
- **The box of NEW hours is unchanged.** Hours she paints on empty time are still for every week unless she
  chooses "Only this date" (the founder agreed to that on 7 December 2026, plan 94), and that box gets no "For
  … weeks".
- **A later date that already has its own hours (after Astra).** Say Maya presses 3:00 PM to 5:00 PM on January 1,
  chooses "For 3 weeks", and January 8 already has its own hours, 3:00 PM to 6:00 PM. With **"Remove"**, everything
  of the same kind that lies in the pressed time is taken off on January 8 too: the 3:00 PM to 6:00 PM block goes.
  (Otherwise she would believe she is off for three Fridays and still be bookable on one of them.) Hours for
  members only are never taken off by removing hours for everyone, and the other way round. With **"Done"** (a
  change of the times) only a block with exactly the pressed hours is changed on a later date; a date without one
  is left as it is.
- **Two boxes still start with "Every Friday".** A block she painted and has not saved yet (she is setting her week
  up, and "Remove" must take the painted block away again), and every block on the screen "Invite Sam", where only
  her usual week counts for a member's place.
- **A dragged edge opens the same box**, so it starts with "Only Friday, January 1" too.
- **A block on a date that already has its own hours** has no choices under "Repeat", as before: it is for that
  date. So it has no "For … weeks" either.
- **"Done" for several weeks is all or nothing.** If the new times overlap other hours on one of the dates, nothing
  is changed and the box says which date ("Those hours overlap hours you already have on Friday, January 8.").
- **A date whose own hours are not empty keeps its look**: its blocks have the dashed edge and say "Only this
  date", and "Own hours" stands under the day's name. Maya has Friday 3:00 PM to 5:00 PM and 7:00 PM to 9:00 PM
  and takes only the first off on January 1: the 7:00 PM block of that date is then drawn dashed. That is how the
  calendar has always shown a date that differs from her usual week.
- **A screen reader still says "closed on this date"** on the name of such a date: someone who cannot see the
  empty column is still told. Nothing of it is in sight.
- **Time off that is saved today is deleted** (the second pull request). Nobody but us uses the app yet. It is not
  turned into dates with their own hours.

Known, and not changed here (after Astra): **"Every Friday" does not reach a date that already has its own hours.**
That is plan 94's rule: such a date stands apart from her usual week. Maya takes January 1 off, and a month later
moves every Friday to 4:00 PM: January 1 stays off, which is what she wants; but a Friday she once gave other
hours also keeps those. The calendar shows such a date with "Own hours" under its name.

## What does not change

- How a date with its own hours works (plan 94): its hours stand in place of her usual week for the whole day, up
  to a year ahead, and such a date no longer follows later changes of her usual week.
- What customers see: a date she is closed on has no times, as today.
- Calls already booked on a date she takes off still happen. (Removing hours never cancelled a call.)
- "Close this date" in the box of a day's name stays: it takes a whole date off in one press.
- The members question (a month that renews although no time can be booked) is not part of this plan. The founder:
  "don't worry about the members problems yet".

## The rule in the code

`applyChange` (src/lib/home/hours-draft.ts, shared by the website and the apps) takes one more thing, `weeks`. With
`scope: "date"` and `weeks: 3` it makes the same change on the date and on the same weekday of the next two weeks:
on the first date to the block she pressed; on each later date a change goes to the block with the same hours and
the same "who can book" as the pressed block had, a removal takes off every block of that kind that lies in the
pressed time, and a later date with nothing of it is passed over. Each date gets its own
hours exactly as one date does today (`withDate`), so everything behind it (Save, the server's checks, what
customers are offered) is unchanged: to the server, "For 3 weeks" is three dates with their own hours in one set,
and one set may carry a year of dates already (`SET_AT_MOST.dates`, 367).

The most weeks that fit is one small function beside it, `weeksThatFit(day, last)`, used by the box of both
calendars.

## The parts

Two pull requests (after Astra: three would have left a time off that still closes her hours while no screen shows
it or can remove it for longer than needed, and the website and the apps share the server's answer).

**Pull request 1: the website and the phone apps together.** The rule above with its tests. The box on both
(src/components/hours-grid.tsx, mobile/src/hosting/hours-grid.tsx): what is chosen first, the new choice with its
number, the order. No grey column and no "Closed" words. The part "Time off" leaves the page and the screen
"Available hours": the website's two steps (`addOff`, `removeOff`), the apps' two steps ("off", "off-remove") with
their functions, the part in the server's answer to the apps (`AppCalendar.off`, `grid.off`) and in the apps' check
of that answer (mobile/src/lib/calendar-rules.ts), the band on both calendars and its line in the key, its place
in the people who wait (src/lib/home/wait-spots.ts), and the sentences only these screens said. The older check
scripts that read these screens are brought along (`hosting-browser-check`, `app-calendar-check`,
`time-waits-check`).

**Pull request 2: time off leaves the code.** After the first nothing can make a time off any more, so what still
reads it is dead: the table `time_off` (dropped by a migration, which also deletes what is saved in it),
`addTimeOff`, `removeTimeOff` and the time-off half of `hoursAndTimeOff` (src/lib/booking/calendar.ts), its place
in what a host can be booked for (src/lib/booking/slots.ts, bookings.ts, proposals.ts), in wiping an account, the
five refusals of a time off, and the check scripts that set one up.

## Words

New, mine: **"For <n></n> weeks"** (the mark is where the number field stands, so a translator can move it) and
what a screen reader calls that field, **"Number of weeks"**. New or changed English shows in English in every
language until the founder's next "translate" round, as always.

No longer shown: "Closed on this date", "Closed" (under a day's name), "Time off", "Add time off", "That time off
was removed.", "Your time off was added. …", "Remove (…)" under one time off in the apps, and "… Time off." in
what a screen reader says of a waiting number: all gone from the word lists with the first pull request. The five
refusals of a time off leave with the second.

No lawyer point: nothing a person agrees to changes, and no rule about money or bookings does.

## Checks

- Unit tests of the rule: one date, several weeks, a later date with its own hours with and without the block, a
  refusal on a later date, the edge of the year.
- The website for real, on a private check database: `hosting-browser-check` and the other scripts that read the
  page, and pictures of the box and of the calendar after "Remove" for the founder.
- The apps: their tests, the bundle (`expo export`), `app-calendar-check` for what the server sends them, and a
  look on a phone.

## What is not built, and why (kept up to date)

- **Taking off a part of a block by dragging across it** (the founder's first words were "erase with his drag and
  drop"). Pressing the block and "Remove" takes the whole block off; to keep a part she drags the block's edge,
  which opens the same box with "Only Friday, January 1" chosen. Painting over green to cut a piece out would be a
  second way of dragging on the same calendar, and the founder then chose today's box as the way.
- **The members rule.** See "What does not change".
- **"Every Friday" reaching dates with their own hours.** See "Known, and not changed here".
