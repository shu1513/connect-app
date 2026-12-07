# Plan 92: shorter boxes on the home page, and a small week beside each request

The founder looked at the home page on 7 December 2026 and found three things too big or
loose. This plan writes down what was asked, what was built, and which points were Fable's
choice. It was written after the pictures: the founder wanted to see the real page first, and
said yes to each look from a picture of the test site.

## What the founder asked for

1. **The grey line under "Share your link" goes.** Done first and merged on its own (pull
   request 304; plans 74 and 87 carry the note).
2. **The card "Your call starts soon" is too tall.** "We can structure it better?"
3. **"Propose another time" could be a button like Accept and Decline.** "I am not sure, what
   do you think?" Fable said yes; the founder saw the picture.
4. **The request boxes are big.** "Not sure if it is necessary."
5. **A small calendar at the right of each request box,** "to see where this slot would take up
   in the calendar", with "a clever way" for requests at the same time. Fable first built one
   day; the founder asked for the week instead ("Yes, build the week").

## What is built

**The card of the next call** (`src/app/page.tsx`, `src/components/countdown.tsx`). From 768
pixels wide it has two columns: the person on the left; on the right, behind a thin line, the
countdown, the sentence about the room, and the button. "You can enter" and the time left are
one line. Narrower, the countdown stays under the person, and its words and button stand side
by side where both fit. No word changed.

**The requests** (`src/app/host/requests/request-list.tsx`, on the home page and on the
requests page alike).
- Each request is one short row: photo, name line, their words, "Answer by" on the left;
  Accept, Decline and "Propose another time" on the right. Where the two do not fit side by
  side, the buttons stand under the person.
- "Propose another time" is drawn exactly like Decline. A press unfolds the small form under
  the row; a second press folds it. It needs no script: the row is told by the page's style
  that the fold is open.
- Less room between the boxes; a thin line between people who asked for one time.

**The small week** (`src/components/slot-strip.tsx`, numbers in
`src/lib/booking/slot-strip.ts`). From 768 pixels wide, each time asked for has, at the right
of its box, the seven days of the week that holds it:
- her calls (as host or as customer) and the times she keeps for one person, as grey bars;
- the time asked for in orange, on a day that is lightly tinted, its letter bold;
- where several people asked for the same time, one orange sliver for each, side by side, each
  as long as that person's call would be.

The week, its days and its hours are the viewer's own (time zone, first day of the week), as
on the big calendar. The server does not know them, so it hands over what she has in the eight
days either side of each time, and the browser draws the picture.

**The phone apps** (`mobile/src/home/next-call.tsx`, `mobile/src/requests/propose.tsx`). The
countdown is one line, as on the website. "Propose another time" is a button like Decline,
under Accept and Decline (a phone is too narrow for three side by side; the website does the
same at that width).

## Fable's choices (not asked for one by one; say the word and they change)

- A. Two columns from 768 pixels; the countdown's digits 30 pixels tall (40 before).
- B. On a phone-width screen "Propose another time" stands on a second line.
- C. The grey bars carry no names and no words: at this size they would not fit, and her
  calendar with the names is further down the same page.
- D. The time asked for is solid orange, not dashed as in the first drawing: a dashed outline
  was too faint at this size.
- E. A very short call is drawn at least 6 pixels tall (3 for a grey bar), so it can be seen.
- F. At most four slivers side by side; more people than that still show four.
- I. Where she already has something at the very time asked for, the orange takes the left half
  of the day and that grey bar the right half.
- G. The hours shown are 9 in the morning to 9 at night, and earlier or later where something
  that week needs it.
- H. The first, day-only picture was replaced, not kept as a choice.

## Not built, and why

- **The small week on a phone-width screen and in the phone apps.** There is no room beside
  the request, and under it the box would be taller again, which is what the founder wanted
  less of. Could be built as a fold ("Show my week") if wanted.
- **Names or times on the bars, or a press that opens that day in the big calendar.** Not
  asked for. The big calendar is on the same page.
- **The week on the page of one request** (`/bookings/<id>`). Not asked for; the list is where
  the founder saw the need.

## Checks

- `scripts/home-browser-check.ts`, part 6: the third button stands beside Decline and looks
  like it; a press shows the form under the three without moving the button; the week is
  drawn once for a time three people asked for, with seven days, three slivers on the tinted
  day and her other call of that day as a grey bar on the right side of it; at phone width
  the week is not shown.
- `scripts/home-check.ts`: the form of "Propose another time" is found from its new place.
- The website's tests, types and lint; the phone app's tests, types and lint.
