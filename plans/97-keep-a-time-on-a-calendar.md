# Plan 97: "A time for one person": see who it is for, and choose the time on a calendar

The founder read the section "A time for one person" on the page "Available hours" on
7 December 2026 and did not understand it. After it was explained (one host, one past customer,
one exact time), the founder asked two things:

1. "Is this a weekly thing or just a one time thing?" It is for one date. The page does not say so.
2. "I wonder if there can be a better user experience for this. So when the host creates this
   one-time slot for one user, maybe the host gets to see this user's profile? Also the slot
   itself, can it be a calendar drag and drop thing? Like the most recent pull requests for
   plan 94?"

Fable answered that both can be built from what Connect already has, and described the two
changes below. The founder: "you know the plan flow yes? with Astra and CodeRabbit". That is the
go-ahead for this plan.

**Nothing about what a kept time is changes** (plan 56): who she can keep one for, how far
ahead, how many, what the person is told, how it is booked. This plan changes only how she
chooses the person and the time.

## The three changes, told with Anna

Anna is a host; her calendar's time zone is New York. Ben has had two calls with her.

**1. She sees who it is for.** Under "For", Anna chooses Ben. A small card appears under the
list:

- Ben's photo (or the first letter of his name) and his name;
- "2 calls with you · last call December 2";
- how other hosts have rated him as a customer ("★ 4.8 from 21 ratings", or "New customer"),
  and "ID confirmed" when it is;
- her own private notes about him, folded to one line ("Your notes about Ben"), as beside a
  request.

Connect has no profile page for a customer, so this card is "the profile": everything a host is
already allowed to see about a customer beside a request, and nothing more. Each piece is
decided by the same function that decides it there (`photosForHost`, `averagesFor`,
`verifiedAmong`, `hostNotesAbout`), and only for a person she can keep a time for
(`peopleToKeepFor`). The card of one person is fetched when she chooses that person; the page
never holds the cards of everyone on the list.

**2. She chooses the time on a calendar.** Under the card is one week of her calendar (three
days on a narrow screen), the hours down, in her calendar's time zone, with arrows to the week
(or the three days) before and after. It is drawn like the calendar of "Available hours" above it.

- **Grey blocks, "Taken":** every time she is already taken for: her calls with the break after
  each, calls and requests of her own with other hosts, and the other times she keeps. No names:
  those are on the calendar of her home page. A kept time may not touch any of these.
- **A striped part, too soon or too far ahead:** from now until the earliest moment a kept time
  may start for her (the server's own moment: for a host who charges, at least 32 hours ahead
  with the usual cancelling rule; for a free one, more than 2 hours), and everything later than
  90 days from now.
- **Her block:** Anna presses Thursday at 3 PM. An orange block appears there, as long as the
  length chosen under "Length", and says "3:00 – 3:30 PM". She can drag it with the mouse to any
  other time, also to another day of the week in view ("drag and drop"). Under a finger a drag
  scrolls the page, so a finger taps where the block should go. What she drags snaps to a
  quarter of an hour. Changing "Length" makes the block longer or shorter. Her break after the
  call is drawn as a pale tail under the block, because it may not touch anything grey either.
  A call that runs past midnight is drawn on in the next day.
- **The typed field stays:** "Start" is still there, under the calendar. The block and the
  field always show the same time: moving one moves the other. The field is the way without a
  mouse (a keyboard, a screen reader) and the way to a time that is not on a quarter of an hour.
- If the block (with her break after it) touches something grey, or lies in "Too soon", a line
  under the calendar says so at once, in the server's own sentence. The button still sends: the
  server decides, as today, and what the browser shows is only a hint that may be a minute old.

Then she presses "Keep this time", as today. The same three things (person, start, length) go
to the same rule (`keepTime`), so every rule of plan 56 is checked by the code that checks it
today. What is new is where the answer appears: beside the button, without the page being
loaded anew. "Kept. They have been told." empties the fields and the new time is in the list
and grey on the calendar. A refusal ("You already have something at that time.") leaves the
person, the block and the length as she chose them, so she moves the block and presses again.
(The old way, a new load of the page with the sentence at its top, lost what she had chosen
after a refusal. It stays for a browser where the page's script does not run.)

**3. The words say that it is one date.** One sentence is added to the section's words: "It is
for one date only and does not repeat every week."

## What is built, in two parts

### Part 1: the website

- `src/lib/booking/kept-times.ts`: `keepCardFor(hostId, customerId, now)`: the card of one
  person she can keep a time for, or null. It asks `peopleToKeepFor` first (so never a closed
  account, a blocked person, or someone who was not her customer), then the four functions
  named above for that one person, and last asks once more whether the two may still act with
  each other (`mayStillAct`): a block or a closed account written down meanwhile gives no card
  at all, as beside a request. `peopleToKeepFor` also hands back how many calls the two have had
  (it already reads them).
- `src/lib/booking/kept-times.ts`: `keepWeekFor(hostId, now)`: what the calendar needs: the
  times she is taken for (`takenAsHost`, the list `keepTime` itself checks against), the
  earliest and the latest start (`keptLeadHours`, `KEPT.daysAhead`), her break. The earliest
  start is sent as the first minute that is allowed: for a host who charges the cut-off itself
  counts, for a free one only the minute after it (the rule's own two edges).
- `src/lib/home/keep-draft.ts`: the small rules the website and the phone app share, with
  tests: where a press lands (snapped, kept inside the day), the block moved to another time
  or day, "2026-12-10T15:00" to a day and a minute and back, whether a block touches something
  taken or is too soon.
- `src/app/host/calendar/actions.ts`: `keepCardAction(owner, personId)`: for the logged-in
  host, the card as plain data. It changes nothing. `keepTimeNow(owner, chosen)`: keeps the
  time through `keepTime` and answers with the sentence ("kept" or the refusal) instead of
  loading the page anew. Both are sent the account the page was drawn for and do nothing if
  the browser is signed in to another one by now.
- `src/components/keep-time.tsx` (a browser piece): the form itself (the list of people, the
  card, the calendar, "Start", "Length", the button, the answer beside the button). Before
  the page's script runs, and in a browser where it never does, the form is the one of today:
  a list, a day-and-time field, a length, a button, sent to `keepTimeAction`.
- `src/lib/booking/kept-words.ts`: the added sentence, and the few new words (the card's line,
  "Taken", "Too soon", the hint above the calendar).
- `scripts/hosting-browser-check.ts`: new checks in a real browser: choosing a person shows
  their card (photo letter, calls, note); a press on the calendar puts the block there and
  fills "Start"; typing in "Start" moves the block; a drag moves it to another day; a block on a
  taken time says so; "Keep this time" keeps exactly the time of the block.
- `docs/module-record.md`: the section for this plan.

### Part 2: the phone apps

The same in the apps' screen "Available hours" (`mobile/src/app/hosting/calendar.tsx`), in a
pull request of its own right after part 1.

- The server's answer for that screen (`src/lib/app-door/calendar.ts`) gets, inside `kept`, a
  new piece `week` (taken times, earliest, latest, break, today, the time zone) and the new
  words. A new step "kept-about" answers with one person's card, as finished words. It is sent
  the same mark of a person the app already sends to keep a time (`personKey`), and looks that
  mark up in the list of people she can keep a time for right now.
- The app draws the card under the chosen person, and a small week (three days, as the app's
  calendar of hours) where a tap puts the block. No dragging in the apps: a drag scrolls the
  screen, as on the calendar of hours there. The day-and-time field stays, in step with the
  block.
- An app that is already installed is sent the same `kept` as before plus pieces it does not
  read; it keeps its form. The new app, on a server without `week`, shows the form alone and
  asks for no card.
- Checks: `scripts/app-calendar-check.ts` for the server's answers, unit tests for the app's
  rules, and a walk on the iPhone simulator and the Android test phone.

## Which points are whose

**The founder's:** the host sees the person's profile when she keeps a time; the time is chosen
on a calendar, by drag and drop, like plan 94's.

**Fable's, not confirmed:**

- A. What the card holds (photo, name, calls and last call, rating, "ID confirmed", her notes
  folded), and that it is fetched for one person at a time.
- B. Grey blocks say "Taken" and carry no names; her break after a call is part of the grey.
- C. A press puts the block; the block is dragged, also across days; a finger taps; the steps
  are a quarter of an hour.
- D. The typed "Start" field stays, in step with the block.
- E. What the browser shows about "taken" and "too soon" is a hint; the button still sends.
- F. The added sentence about one date.
- G. In the apps: a tap, no dragging; three days.

## What Astra's check of the plan changed (7 December 2026)

Astra (gpt-6.2-astra, effort high) read the plan before anything was built: "ready with
changes", six points. Taken:

- **The card asks once more, last, whether the two may still act with each other,** and gives
  nothing if not: the request list's own last look.
- **The earliest start has two edges** (a paid call may start exactly at its cut-off, a free
  one only after it): the server sends the first minute that is allowed, so the hint is held to
  the rule's own edge.
- **A call that runs past midnight** is drawn on in the next day, and her break is added once,
  to the block she is placing (the grey already holds the breaks of what she has).
- **The phone apps:** the card is asked for with the mark the app already sends, and the new
  app asks for no card where the server sends no week.

Not taken, and why:

- **The night the clocks change.** A time typed or pressed in the hour that does not exist
  (2:30 AM on the spring night) is read by the server as an hour later, and in the hour that
  comes twice as the first of the two; the calendar would show the time as pressed. This is so
  today with the typed field, it is two hours of two nights a year, and the list "Times you are
  keeping" says the time that was kept. Working it out in the browser as the server does would
  need the server's time-zone rules there.
- **The arrows** already move by what is in view (`dayToMoveTo`); only the plan's sentence said
  "weeks".

## What Astra's check of the code changed (7 December 2026)

Astra read the built website part: "ready with changes", seven points. Fable took six:

- **The card and the keeping are for the account the page was drawn for.** If she signs in to
  another account in a second tab, the first tab gets no card and keeps nothing.
- **A person who leaves the list** (blocked, account closed) while the page is open is no
  longer chosen, and their card goes.
- **The fields are emptied only after a time was really kept,** not after any new load.
- **The part of a block drawn past midnight** cannot be grabbed; a press there puts the call
  there, like a press on any empty time.
- **A press beside the days** (on the column of hours) puts nothing.
- **The browser check of a refusal** asks for the server's own answer, not only the hint.

That last one, once strict, showed a fault of Fable's own: after a refusal the page was loaded
anew and her choice was gone. That is why the answer now appears beside the button (above).

Not taken: the check script empties the whole local table of "too many tries" before it runs.
It did so before this plan, and only on a test database.

## What Astra's check of the apps part changed (7 December 2026)

Astra read the phone-apps part: "ready with changes", nine points. Fable took all nine: each
was small and inside what the founder asked for.

- **A late answer cannot put a card back.** Only the answer to the question asked last is
  shown, also when two questions were about the same person.
- **Someone who has left her list is no longer chosen.** The screen says "not chosen yet" and
  the button sends nobody, where before it could still send the person it no longer showed.
- **Open time wheels follow a tap on the calendar** (iPhone), so "Done" does not write the old
  time back.
- **A day chosen in the field comes into view** on the calendar above it.
- **A look at a card saves no calendar** for a host who has never saved one.
- **No card where the server sends no calendar** (an older server).
- **Three checks made stricter:** the "too soon" sentence must be the server's own refusal;
  the first allowed minute is tested against one reading only; the break is the one she saved.

## What CodeRabbit's read of the apps part changed (7 December 2026)

CodeRabbit read the phone-apps part and had two small points. Fable took both.

- **Someone who left her list and comes back is chosen anew.** Before, the screen hid Ben's
  card while he was off her list (he had blocked her, say) but kept it; back on the list, the
  old card showed again without being asked for. Now a reading that no longer lists him
  forgets him and his card.
- **A chosen time is in view when the calendar is drawn again.** If the screen went to another
  step and came back, the field still held the time but the calendar had gone back to its
  first days. It now opens on the day of the chosen time.

## What is not built, and why (kept up to date)

Both parts are built: the website (part 1) and the phone apps (part 2).

In the apps, not built and why:

- **Her notes folded to one line.** The card in the app shows her note in full under "About
  Ben": the app has no folding piece for a note, and beside a request the app shows it in
  full as well.
- **Seven days side by side.** A phone is narrow: three days, as the app's calendar of hours.

Left out on purpose:

- **A kept time that repeats every week.** The founder asked whether it repeats, not for it to
  repeat. It would be a new rule (which weeks, what if one of them is taken, how many may wait
  at once), not a change of this screen. Can be planned if asked.
- **Her open hours drawn on this calendar.** A kept time is not limited by them, and they are on
  the calendar right above.
- **Names on the grey blocks.** They are on the calendar of her home page; here she only needs
  to see where she is free.
- **Moving a time she already keeps by dragging it.** The person was told the first time; moving
  it would have to tell them again. She removes it and keeps another, as today.
- **Dragging with a finger,** on a phone's browser and in the apps: a drag scrolls. A tap puts
  the block.
- **A profile page for a customer.** There is none in Connect; the card shows what a host may
  already see.
