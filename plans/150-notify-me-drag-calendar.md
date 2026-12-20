# Plan 150: "Notify me" on a calendar to drag on

Asked for by the founder on 19 December 2026, about the box of plan 149
(`plans/149-tell-me-when-a-time-opens.md`): "I saw the graphics is that so many little squares.
is there a better UI", then "maybe we can do a click/tab and drag approach like we did with how
host selects the host's available times", and "build the drag calendar carefully with our build
step".

## How it is today

Bob presses "Notify me when a time opens" on Maya's page. A small week opens: every hour of
every day as its own square, 168 squares, each one a button. He presses the hours that suit him
and then "Notify me". The same on the website and in the phone apps.

## How it will be

The same box, the same words, the same save. Only the small week is drawn anew:

- **Days side by side, hours down, no squares.** A thin line for each hour, and nothing else
  until he marks something.
- **A marked stretch is one block**, as on Maya's "Available hours" calendar (plan 94): "2 PM –
  5 PM" in one blue block, not three squares.
- **On a computer he drags.** Press on an empty hour, drag down or up within that day, let go:
  a block. A press with no drag is one hour.
- **A block's upper and lower edge can be pulled**, with a mouse or a finger, to make it longer
  or shorter, in whole hours. A block is never shorter than one hour.
- **A press on a block takes it away.** Nothing is saved before "Notify me", and one press on
  the empty time brings an hour back.
- **Under a finger a drag scrolls the page**, as on Maya's calendar. A tap on an empty hour
  marks that hour; he pulls an edge to make it longer.
- **7 AM to 10 PM is drawn**, with "Show the whole day" under it (and "Show fewer hours" to go
  back). When any of his hours lies earlier or later, the whole day is drawn and the link is
  not there: a marked hour is never out of sight.

## What stays exactly as it is

What is saved (whole hours of the week, with the time zone), the server, the phone apps' two
operations, the helper, the host's numbers, every word on the screen. The box still names its
time zone, its marks still move with a zone picked from the calendar above, and hours he did
not touch are still sent back as they were saved. No database change.

## Whose decision each point is

**The founder's:** a calendar to click and drag on, like the host's, in place of the squares.

**Mine, told to the founder before building ("unless you say otherwise"):** 7 AM to 10 PM with
"Show the whole day"; a press on a block takes it away; on a phone a tap makes one hour and an
edge is pulled.

**Mine, not told:**

- A. **Blocks snap to whole hours.** A mark is a whole hour (plan 149, B), and half hours would
  change what is saved and what the helper compares.
- B. **A block does not cross midnight.** 10 PM to 2 AM is two blocks, one on each day. The
  host's calendar draws a day the same way.
- C. **Blocks that touch become one.** Marking 4 PM beside "2 PM – 4 PM" gives "2 PM – 5 PM".
  What is saved is the hours, and a block is only how a run of hours is drawn.
- D. **Every hour stays a button for a keyboard and a screen reader**, named as today ("Friday
  5 PM", pressed or not). For them a press marks or unmarks that one hour: dragging and pulling
  need a pointer. The blocks are drawn under these buttons and are not read out a second time.
- E. **A press on an edge that does not move counts as a press on the block**, as on the host's
  calendar: under a finger a block of one hour is nearly all edge.
- F. **All seven days on a phone too**, in narrow columns. A block says its two times one under
  the other ("2 PM", "5 PM"); a block of one hour says only when it begins, and the hour it
  sits in says the rest. (The host's calendar shows three dates at a time on a phone because a
  block there carries more words.)

## What Astra found in the plan (GPT-6.3 Astra, 19 December 2026)

Eight points, all about how the dragging must behave, all taken into the build:

1. **A pull that goes out and comes back must not count as a press.** Bob pulls "2 PM – 5 PM"
   down to 7 PM, thinks again, and puts it back at 5 PM: by point E that would have taken the
   block away. An edge that ever moved is a pull, and a pull that ends where it began changes
   nothing.
2. **The edges lie inside the block, not half outside it.** A tap just under a block, meant to
   mark the next hour, would otherwise have landed on the edge and taken the block away.
3. **A block stays the same piece of the page while its edge is pulled**, also when it is pulled
   over a neighbour: otherwise the edge under the pointer is taken off the page mid-pull.
4. **A drag hands nothing over until it ends, and a press that changes nothing is not a
   change.** Hours he did not really change still go back exactly as they were saved. A zone
   picked mid-drag ends the drag.
5. **The host calendar's own painting code cannot be copied as it is** (it refuses a press that
   lands on a button, and here every hour is one), and the click after a pulled edge must be
   swallowed too, not only the one after a painted stretch.
6. **A press from a keyboard or a screen reader is told apart from a pointer's** by the click
   itself, not by remembering the last pointer; in the apps the edges are not there while a
   screen reader is on.
7. **In the apps** the edges lie over the hour buttons without covering the taps beside them,
   and the screen is told to hold still by one lasting function.
8. **An hour that begins at 10 PM needs the whole day; a block that ends at 10 PM does not.**
   The hours drawn do not change during a drag. A block that ends at midnight says "12 AM"
   (the plain naming of hours would have said "12 PM").

## How it works

**The rules** go into `src/lib/home/wait-hours.ts`, which the website and the apps both read
(it imports nothing): the hours drawn (`WAIT_WEEK`, 7 and 22), whether the whole day is needed
for a set of marks, the blocks of one weekday (runs of marked hours), and three changes that
each give a new list of marks: a stretch painted, a block taken away, an edge pulled to an
hour. While an edge is pulled the marks are worked out from how they stood when the pull
began, so pulling back undoes it. Unit tests for each.

**The website** (`src/components/wait-box.tsx`): the grid of 168 buttons becomes seven columns.
Each column holds, from the bottom up: the hour lines; the blocks (drawn only, they take no
press); one see-through button for each hour; the two edges of each block. A mouse press on an
unmarked hour begins a stretch (the column keeps the pointer until it is let go); a click on a
marked hour takes its block away; a click that came from a keyboard marks or unmarks one hour.
The edges take the pointer for themselves and do not scroll the page (`touch-none`), as the
host calendar's handles do.

**The apps** (`mobile/src/hosts/wait-box.tsx`): the same columns. The hour buttons are
`Pressable`s (checkboxes for a screen reader, as today); the edges are the strip the host's
calendar already has (`Edge` in `mobile/src/hosting/hours-grid.tsx`, shared from there). While
an edge is held the host's screen does not scroll (`Page`'s `still`, as on her own calendar).
With a screen reader on, a press marks or unmarks one hour.

## The parts

1. **The rules and the website.** `wait-hours.ts` with its tests, `wait-box.tsx`.
2. **The phone apps.** `mobile/src/hosts/wait-box.tsx`, the host screen holding still.

Each part: build, checks, a try by hand, Astra reads the code, CodeRabbit on the pull request.

## What can go wrong

- **A tap is taken for a drag, or a drag for a tap.** A mouse press that ends where it began is
  one hour; the click that follows a painted stretch is swallowed, so it does not take the new
  block away again.
- **The pointer is lost mid-drag** (the window loses it, the phone takes the touch): nothing
  changes; the marks stand as before the drag.
- **A zone picked while the box is open** moves the marks (plan 149); a block may then cross
  midnight and is drawn as two. Hours that land outside 7 AM to 10 PM open the whole day.
- **An edge pulled over a neighbouring block** joins the two (C). Pulling back within the same
  pull parts them again; after letting go they are one block.

## What part 1 built (19 December 2026)

As planned, on the website. The rules are in `src/lib/home/wait-hours.ts` (`WAIT_WEEK`,
`wholeDayNeeded`, `blocksOf`, `withStretch`, `withoutBlock`, `blockPulled`, `withBlockPulled`,
`sameMarks`, `blockTimes`), with eight tests. The calendar is its own piece,
`src/components/wait-week.tsx`; `wait-box.tsx` keeps everything else and hands it the marks.

Two things came out otherwise than first written:

- **The whole day stays open once it is open.** Hours of his that lie early or late open it,
  and taking such an hour away does not fold the week up again under his pointer; "Show fewer
  hours" does.
- **An edge that is pressed and not moved takes its block away when the pointer is let go**,
  not on the click after it.

## What Astra found in part 1's code (GPT-6.3 Astra, 19 December 2026)

Seven points. Taken:

1. **A very quick pull out and back, or a pull sideways, counted as a press** and took the
   block away. Whether a pointer ever moved is now kept beside the drag itself, for both
   directions, and not with what is drawn.
2. **An edge whose pull was broken off could still take its block away** through the click that
   followed. The edge has no click of its own any more (see above).
3. **A second finger while an edge is held** could take away the very block being pulled, and
   leave the drag stuck. While something is dragged nothing else is pressed.
5. **Taking away his only early hour folded the week up** and the button a keyboard stood on
   was gone (see above).
6. **A block from midnight to midnight** says "12 AM" twice, and its two lines had the same
   name for the page: named by their place now.
7. **"10 AM" was cut off at the sides on a phone 360 pixels wide.** The words are a little
   smaller under 390 pixels.

Not taken:

- 4. **A mouse and a finger at the same moment:** the click the mouse's drag swallows could be
  the finger's. It takes two pointers at once and costs one tap, which he repeats.

## What CodeRabbit found in part 1's code (19 December 2026)

One point, not taken: **a pull out and back that the browser hands over as a single movement**
(both within one picture on the screen, about a sixtieth of a second) still counts as a press
and takes the block away. A finger or mouse that goes out and comes back that fast has not
pulled anything; the block comes back with one press.

## What part 2 built (19 December 2026)

As planned, in the phone apps: `mobile/src/hosts/wait-week.tsx` is the calendar, by the same
rules as the website's (`src/lib/home/wait-hours.ts`); `mobile/src/hosts/wait-box.tsx` keeps
everything else and hands it the marks; the host screen (`mobile/src/app/h/[handle].tsx`)
stands still while an edge is held. A tap marks an hour, a tap on a block takes it away, an
edge is pulled by whole hours. There is no painting by a finger's drag (see below). With a
screen reader on, a press marks or unmarks one hour and the edges are not there.

## What Astra found in part 2's code (GPT-6.3 Astra, 19 December 2026)

Five points. Taken:

1. **A second finger on the glass could move the edge** the first finger held, and the pull
   ended where the last finger lifted. An edge now follows only the finger that took it.
2. **On an Android phone the page's own scrolling, or its pull-to-refresh, could take a pull
   away.** The edge says so when it is taken (as the host's calendar does), and a page that
   stands still does not refresh.
4. **"10 AM" was cut off in a block on a phone 360 points wide.** The words shrink to fit.
5. **A screen reader switched on in the middle of a pull** left the block drawn as pulled,
   though nothing was marked. Letting go, in any way, clears what was drawn.

Not taken:

- 3. **A pull let go and another hour tapped before the screen was drawn once in between:** the
  tap would put the pulled block back as it was. A finger cannot lift, move and tap again that
  fast; the website's box works the same way.

## CodeRabbit on part 2 (19 December 2026)

CodeRabbit had reached its review limit and did not read part 2. I went through the change
myself, line by line, after Astra's points: nothing more found.

## What is not built, and why (kept up to date)

- **Painting by dragging a finger.** A finger's drag scrolls the page; the host's calendar
  made the same choice (plan 94).
- **Dragging a whole block to another time or day.** Taking it away and marking anew is two
  presses, and nothing is saved in between.
- **Half hours and quarter hours.** See A.
- **A look on an Android phone.** The Android code is built (the export passes); the box is
  tried on the iPhone simulator. Astra's second point above is for Android and was not seen on
  a phone.
- **Two fingers at once, tried by hand.** The simulator's second finger starts together with
  the first, so that fix is checked by reading only.
