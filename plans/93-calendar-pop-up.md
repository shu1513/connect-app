# Plan 93: requests stand out in the calendar, and a press opens a box on the same page

The founder looked at "Your calendar" on the home page on 7 December 2026 and said two things.

1. **A request is hard to see.** It is a white block with a dashed grey line, so it looks less
   important than a booked call. "Maybe we better have a more obvious and action calling way to
   show requests in calendar."
2. **A press takes her away, or shows the answer out of sight.** A press on a request opens the
   separate requests page: "I got taken to a different page which is not user friendly. Maybe
   better to stay on the same page but have a pop-up box like 'Share your link'." A press on a
   booked call draws its row under the calendar: "I have to use my mouse to scroll to see it.
   That is also not very user friendly."

Fable described the answer below in words; the founder said "you can build both".

## What is built

### The website (part 1)

**A request's block** (`src/components/calls-calendar.tsx`). Filled with the dark orange of the
Accept button, with bold white words: "**2 requests**". So the colour says "this waits for your
answer", on the block as on the button. Booked calls stay light peach. The key under the calendar
says "Waiting for your answer" beside a small square of that orange.

(Fable first described and built it light blue, believing Accept was blue. On the real page
Accept is orange, and light blue stood close to the light teal of "You booked", so it was changed
before anything was merged. The founder was told, with a picture of each.)

**One box for every block.** A press on any block opens a box in the middle of the screen, over
the calendar, with the page behind dimmed. It is the browser's own dialog, as the box for a call
right now is (plan 89). It closes with the X, the Escape key, or a press beside it, and she is
where she was: the same days, the same place in the hours.

- **A request** ("2 requests waiting for your answer"): the people who asked for that time, drawn
  by the same piece as the list of requests (`RequestList`), so photo, name, length, price,
  rating, their words, "Answer by", Accept, Decline and "Propose another time" are the same and
  follow the same rules. After an answer she comes back to the same days. If people are left for
  that time (she declined one of two), the box stays open with the rest and says what happened.
  If nobody is left, the box closes and the sentence stands over the calendar's days.
- **A call**, hers as host, one she booked, or one that is over: what its row said (time, person,
  length, money, what she is told about the customer, what it earned), and one clear button:
  "Open this call", or "See the details" for a call that is over.
- **A request she sent herself:** how it stands, and "Open your request".
- **A note for a day:** its text and "Remove".
- **A time she keeps for one person:** who and when, and "Open Hours and time off", where she can
  remove it. (Before, a press went straight to that page.)

The row under the calendar, and its line "Choose a call to see it.", are gone: nothing is shown
twice. The List view is as it was.

On a narrow screen the box stands at the lower edge of the screen, as wide as the screen.

**How the answer comes back** (`src/app/bookings/[id]/back-to.ts`). The forms in the box name
where they are: `calendar:<day>`. The answer then returns to `/?in=calendar&day=<day>`, and the
home page hands its sentence to the calendar instead of drawing it at the top. A short mark in
the address (`n`) tells one answer from the next, so a box opened later does not repeat the
sentence of an earlier answer.

### The phone apps (part 2, its own pull request)

The same two things (`mobile/src/home/calendar.tsx`, `mobile/src/home/calendar-box.tsx`):

- A request's block has the Accept button's orange and bold white words ("2 requests"), and can
  be tapped (before, it could not). The key says "Waiting for your answer".
- A tap on a block opens a box over the screen, in its middle, with the screen behind dimmed, as
  the box for a call right now is. The X, a tap beside it and Android's back button close it.
  For a request: the people who asked for that time, with Accept, Decline and "Propose another
  time". These are the Requests screen's own pieces, taken out into `mobile/src/requests/list.tsx`
  so the two can never differ. After an answer the box stays while people are left and says what
  happened; when nobody is left it closes, and the sentence stands over the calendar's days.
  For a call, her own request, or a kept time: what the row said and one button. The row under
  the hours is gone. A tap that leads to another screen puts the box away first.
- While an answer is on its way the box does not close, so the server's sentence is not lost.
- If the request she answered was the only thing on her calendar, the calendar goes; the
  sentence is then said on the home screen in its place.

## Fable's choices (say the word and they change)

- A. The Accept button's orange for a request, and the words "Waiting for your answer" in the key.
- B. The box is in the middle of the screen, not a small bubble beside the block: a bubble gets
  cramped on a phone, and the middle box is already known from the rest of Connect.
- C. Notes and kept times open the same box, so every block answers a press the same way.
- D. The box keeps a request for a call right now, where its block is on the calendar, with
  Accept and Decline as the requests page has them.
- E. The box does not slide in; it appears.

## What is not built, and why (kept up to date)

- Nothing is left out of part 1. Part 2 (the phone apps) follows in its own pull request, because
  it has to be looked at on the iPhone simulator and the Android test phone.
- Plan 92 (shorter request rows with a small week beside each time) was merged while this was
  built. The box shows its shorter rows by itself. The small week is left out of the box: she
  has her week in front of her already, and the box is narrow.

- On the phone a day's note still unfolds under its day, as before, and is not in the box: its
  words are already in sight where she taps. It can be moved into the box in an hour if wanted.
- On the phone a request for a call right now is not answered in the box: the box has the
  "Available now" button, as the Requests screen has. That is how the apps answer such a call.
- On the phone the screen does not scroll to the sentence after the last answer. The block she
  tapped is gone or has become a call, which shows what happened; the sentence is over the days.
- A screen reader's label for a person in a request (name, length, price) leaves out the rating
  and the ID mark, and a private note's label leaves out its text. Both were so on the Requests
  screen before this plan; Astra noticed them. Not changed here: it is its own small fix.
- If one of two people takes a request back while the box is open, the box's heading can say
  "2 requests" over one person for up to 15 seconds. Not built: rare, and it mends itself.

## How it is checked

- `src/app/bookings/[id]/back-to.test.ts`: where an answer from the calendar returns to.
- `scripts/home-browser-check.ts` and `scripts/dated-notes-check.ts`, in a real browser: a press
  on a call, a request, a note and a kept time opens the box; Accept and Decline from the box;
  the box closes; the days in view stay.
- A look at the real page, with pictures for the founder.
- The phone apps: types, lint, 378 tests; and a walk on the iPhone simulator and the Android
  test phone (a request's box, Decline and Accept in it, a person's row leading to the request's
  page, a call's box, her own request's box, the Requests screen). Not seen on a phone: a kept
  time's box, "Propose another time" sent from inside the box, and the two rare cases above the
  box now guards (closing during an answer; her only request).
