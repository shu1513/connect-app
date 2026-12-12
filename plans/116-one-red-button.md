# Plan 116: one red button

## What the founder said (11 December 2026)

First a doubt: "I feel that we already have leave. do we need 'end call now'? because someone
will press 'end call now' by accident. also leave then report someone is the same as end the
call then report". The builder explained what "End call now" does that "Leave" cannot (below)
and proposed one red button. The founder: "I think that is good too", and "when someone presses
the red leave button, there should be a confirmation. just in case they pressed it
accidently". Shown the question as it stood (with its sentence on what ending costs): "way too
long the sentence and takes up the screen. how about when you tap the red leave button, 2
options appear above the button: 'Step out. You can come back.' 'End the call for both.' if the
person taps anywhere else, then they disappear and they stay in the call".

## What is built

Cory is the customer, Hana the host.

- **One red button**, in the row of buttons (plan 115). The button "End call now" at the top of
  the call is gone, in the phone apps and on the website.
- **A press on the red button does nothing yet.** Two choices appear just above it:
  "Step out. You can come back." and "End call now, for both."
- **A press anywhere else** sends the two choices away, and the person stays in the call. So
  does a second press on the red button, and the Escape key on the website.
- **"Step out"** is what "Leave" was: Cory is at the camera check and can come back in with
  "Join call" while the call's time runs. Hana stays in the call.
- **"End call now, for both"** is what "End call now" was (plan 51): the call ends for both,
  nobody can come back in, both get the screen with "Report", "Block" and "Neither", and the
  money follows who ended it. It ends at that press: the second question ("Yes, end the call" /
  "No") and its sentence on what ending costs are gone.

## Why "End call now" was not simply removed

The builder read the money rules before answering (plans 51 and 57, `attendanceChargeCents`):
a booked call pays Hana for the time she is connected.

- Hana leaves for good: Cory pays her minutes. The same as her "End call now".
- Cory leaves for good after 10 of 30 minutes: with "Leave" alone, Hana would have to sit in
  the empty room for the other 20 minutes to be paid for them, not knowing whether he comes
  back. With "End call now" he pays the time he booked, the room closes, and she is free.
- Leaving looks the same as a dropped connection or a short break. Only a press that says "end
  it" tells the two apart; the founder's rule of November hangs on it.

So both stay, behind one button.

## Which points are mine, not the founder's

- **The second choice reads "End call now, for both."**, not the founder's "End the call for
  both.". The words a customer accepted at booking say: "If you end the call yourself with
  'End call now', you pay for your whole booked time". So do the agreements. With the old name
  inside the choice those sentences still point at something on the screen; other words would
  need new versions of them. Told to the founder.
- A second press on the red button, and Escape, also close the choices.
- The choices keep the row of buttons in view while they are open.
- On "Become a host", the answer to "What if a call goes badly?" now says: "Press the red
  button, then 'End call now, for both'."

## How

- Phone apps, `mobile/src/room/in-call.tsx`: `leaveOpen`; a see-through layer over the whole
  call ("Stay in the call" for a screen reader) and the two choices above the row's height. The
  app's words are its own (`LEAVE_WORDS` in `mobile/src/lib/room-rules.ts`). The server still
  sends the old question's words; the app no longer shows them.
- Website, `src/app/calls/[id]/call-stage.tsx`: the red button is the video kit's own, so its
  press is caught on the way down (`onClickCapture`) before the kit would leave the room. The
  choices are drawn at the button's place; `room.disconnect()` for the first, the page's
  `endNow` for the second. Look in `src/app/globals.css` (`.call-leave-choices`).

## Checked how

- Lint, types and tests on both sides (2,234 and 420).
- A real call between two hidden browsers, 38 checks, held again after the check of the code
  (Enter held down on the red button; the keyboard going on to the chat's button). For the red button: no button named "End
  call now" on the page; a press brings the two choices just above it and Cory stays in the
  call; they keep the row in view; a press elsewhere, Escape, and a second press send them
  away; at phone width they fit; "Step out" lands at the camera check and Hana stays; Cory
  comes back in; Hana's "End call now, for both." takes both to the page that says who ended
  it, and the call is written down as ended by her.
- A real call on the Android test phone: the two choices above the red button; a touch
  elsewhere sends them away; they stay while open; "Step out" lands on "Join call"; back in;
  "End call now, for both." is written down as ended by the customer and lands on "The call
  has ended" with "Report", "Block" and "Neither". After the check of the code: Android's
  "back" sends the choices away and Cory stays in the call.

Not checked by anyone: the iPhone simulator, a real iPhone, Safari, Firefox, screen readers.

## What the check of the code found (11 December 2026)

`gpt-6.2-sol` through the Codex helper, one round, five points; four taken.

1. Website: Enter held down on the red button opened the choices and, by the key repeating,
   pressed "Step out" at once. Taken: a repeating key does nothing on the choices.
2. Apps: Android's own "back" left the call from under the open choices. Taken: it sends the
   choices away.
3. Apps: a screen reader on an iPhone could not reach "Stay in the call", and on Android it
   could still reach one's own picture beneath. Taken: one box holds the choices and "Stay in
   the call"; one's own picture is hidden from the reader meanwhile. Not built: moving the
   reader's place onto the first choice by itself.
4. Website: with the choices open, the keyboard could go on to the chat's button and open the
   chat, and the choices stayed. Taken: they close when the keyboard goes elsewhere.
5. Apps: a touch on a notice (say "the camera could not be switched on") while the choices are
   open sends the notice away and leaves the choices. Not taken: the person stays in the call,
   and the next touch closes them.

It found no way to send "End call now" twice, no stale choices after the call ended, and
nothing broken by what was removed.

## What CodeRabbit found (11 December 2026)

One read of plans 115 and 116 together; three points, all taken.

1. The answer to a bank about a charge after the customer ended the call still said "the app's
   question before the button ends a call says what ending it costs". There is no such question
   any more: the clause is gone (`src/lib/disputes/proof.ts`). What he agreed to when booking
   stays in it. Not built: writing down for each call which of the two ways the customer saw;
   no real customer has ended a call yet.
2. The drawing on "Become a host" still showed a clock and a red "End call now" button. Drawn
   again: no clock, and the call's four round buttons, the last one red.
3. The lawyer's section 25 still said the customer is told three times, the third at the press.
   Marked as changed there, and named in section 69 with the question whether the answer
   changes.

## What is not built, and why

- **The sentence on what ending costs, at the press.** The founder found it too long. A
  customer still reads the rule when booking and on the call's results; in the call nothing
  says it any more. In the lawyer's file (section 69).
- **A report straight from "Step out".** Not asked for; the report link is on the results page.
