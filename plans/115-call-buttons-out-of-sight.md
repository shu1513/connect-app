# Plan 115: during the talk just the faces; fewer buttons

## What the founder asked (11 December 2026)

"how about instead of so many buttons in the bottom. we don't show any unless someone taps the
screen or moves their mouse in the website. so the talk itself would be just the faces. also I
feel that maybe we can reduce the number of buttons on the bottom because facetime doesn't have
that many buttons and facetime has a very nice user interface. so maybe we can model like
facetime a little". Then: "i meant to reduce the number of buttons just like facetime, if
possible".

It follows plans 113 and 114: as little as possible beside the other person.

## What is built

Cory is the customer, Hana the host.

### Phone apps

- **During the talk the screen is the two faces.** The row of buttons at the bottom and the dark
  band at the top (the clock button, "End call now") are out of sight.
- **A touch on the other person brings them for 5 seconds**; a second touch sends them away at
  once. Using a button starts the 5 seconds again.
- **They stay in view while there is a reason to:** nobody to look at yet (Hana has not joined, or
  has left); a chat line that Cory has not read (the chat button is drawn light, as before); a
  screen reader is on (it could not find buttons that come and go).
- **What must be seen without a touch still shows by itself** in the band at the top: the
  countdown in the last 2 minutes with "Add time", a sentence such as "Hana has their camera
  off", and the news that a call paid for afterwards has got its end.
- **Four buttons where there were six, and no words under them:** microphone, camera, chat, leave.
- **No loudspeaker button** (the founder, the same day: "we can also remove the volume button from
  the bottom I think. since people have volume control on their phone or computer"). The button
  did not set the loudness: it moved the sound between the loudspeaker and the ear. Without it
  the sound comes from the loudspeaker, or from headphones when some are connected, and a person
  without headphones cannot take it to the ear. Told to the founder.
- **"Turn camera" stands on one's own picture**, at its bottom right, with the other small buttons
  that a touch on that picture brings. An iPhone's own calls have it there too.

### Website

- **The row of buttons under the pictures is out of sight during the talk.** Moving the mouse over
  the call brings it; 4 seconds without moving and it goes. It does not go from under a mouse that
  rests on it. On a touch screen a touch on the other person brings it, a second one sends it away.
- **It stays** while Cory is alone in the call, while the keyboard is on one of its buttons, and
  while a chat line was not read.
- **Pictures without words on the buttons** at every width (the video kit's own "minimal" row):
  microphone, camera, share screen, chat, leave. The two small arrows beside microphone and
  camera (which device) stay: a computer often has several.
- The row's room is kept, so the pictures do not jump when it comes and goes.

## Which points are mine, not the founder's

- 5 seconds in the apps and 4 on the website; that a second touch sends the buttons away.
- When they stay (alone, an unread chat line, a screen reader, the keyboard on them).
- Which button left the row (turn camera, to one's own picture), and that the words under the
  buttons went.
- That "Leave" and "End call now" stay two buttons. They do different things: "Leave" steps out
  and one can come back while the time runs; "End call now" ends the call for both (plan 51).
- That the website's top line (the clock button, "End call now") and its page heading stay in
  view: they stand above the pictures, not on them.

## How

- `mobile/src/room/in-call.tsx`: `controlsOn` with a timer; the band and the row are faded, not
  taken away, so their measured heights stay and one's own picture does not jump; a see-through
  area over the other person takes the touch; `Round` lost its words; "turn camera" is drawn in
  the same box as the three small buttons, so a screen reader finds all four together.
- `mobile/src/lib/room-rules.ts`: `CONTROLS_SECONDS`.
- `src/app/calls/[id]/call-stage.tsx`: `data-bar` on the call's box, set by the mouse moving, a
  touch, and a timer; `variation="minimal"` on the row.
- `src/app/globals.css`: the row fades unless the keyboard is in it or the chat button counts an
  unread line.

## Checked how

- The website's lint and types; the apps' tests (420), lint and types.
- **The website, a real call between two hidden browsers** (17 checks passed; one more failed for
  a fault of the check itself, which counted the hidden names of microphones as words): out of
  sight after a few seconds; back when the mouse moves; gone after 4 seconds; staying under a
  resting mouse; showing while the keyboard is on a button; coming by themselves at a chat line
  and staying until it is read; at a phone's width a touch brings them, a second sends them away,
  a touch on one's own picture brings its small buttons and not the row; staying when Hana leaves.
- **The Android test phone, a real call:** just the faces; a touch brings the buttons without
  words and the band (five then; the loudspeaker button was taken off afterwards); a touch on one's own picture brings its four small buttons; "turn camera"
  turns the camera; the buttons go by themselves; a chat line from Hana brings them with the chat
  button drawn light; closing the chat leaves them in view.

## What the check of the code found (11 December 2026)

`gpt-6.2-sol` at high effort through the Codex helper, one round, seven points, all taken (the
third in part):

1. Website: a browser that will not play sound until the person presses something gets a button
   for that in the row, and the row was hidden: the row now stays until sound can play.
2. Website: without words the row's buttons had no names for a screen reader: each has its name
   now (also shown under a resting mouse).
3. Apps: a keyboard connected to an Android phone could reach buttons that were out of sight:
   they cannot be reached while hidden, and the see-through touch area is no stop for a keyboard.
   (Not built: bringing the buttons with such a keyboard; the phone has its touch screen.)
4. Website: a click on a button left the keyboard's mark on it, and the row then never went:
   only a keyboard that really is on a button keeps the row.
5. Apps: with the row gone nothing showed that one's microphone is off: a small red sign now
   stands on one's own picture; where there is no such picture, the row stays.
6. Website: a touch that sent the small buttons of one's own picture away also moved the row:
   it does only the first now.
7. Apps: a touch on a button while the row stayed for another reason did not start the 5 seconds
   anew.

Tried again after these: the website's real call (22 checks, the Tab key and a mouse click on the
microphone among them), and the Android test phone (four buttons; the red sign with the
microphone off).

## What is not built, and why

- **One red button** in place of "Leave" and "End call now". The founder asked whether "End call
  now" is needed at all (people may press it by accident; "leave then report someone is the same
  as end the call then report"). Explained and asked, not built: see the founder's answer.
- **The website's video does not fill the whole window.** Not asked for.

## Not checked by anyone

The iPhone simulator, a real iPhone, Safari and Firefox, the phones' screen readers (that the
buttons stay with one on was not tried), the countdown arriving while the buttons are out of
sight on a phone (the band's own rule; its parts were each seen).
