# Plan 113: in a call, the other person is large and you are small

## What the founder asked

On 11 December 2026 the founder looked at real pictures of the website's call screen: the two
people stand side by side, each in a tile of the same size. The founder:

> "right now I see this half and half thing. shouldn't it be more like zoom/google meet? where
> you see the other person bigger and you have a smaller screen? (and just like zoom/google meet
> you can adjust the size of your own screen)"

Fable agreed, and the founder asked for research first: "first research how zoom/google
meet/microsoft team do it". Then: "do you want to do the plan flow with astra first (no need for
code rabbit for the plan flow yet)". So this is a plan only. Nothing is built until the founder
says so.

## What the three services do (read on their own help pages, 11 December 2026)

- **Google Meet.** With two people, "your self-view shows as a floating picture at the bottom
  right corner". You can drag it "to a corner of your screen", minimize it, or show yourself "in
  a tile" beside the other person. The choice "saves for future meetings".
  (support.google.com/meet/answer/9292748)
- **Zoom.** With two people, "your video will be smaller at the top and their video will appear
  below"; on a phone you are "a video thumbnail in the bottom-right corner". "Hide Self View"
  takes your own picture off your screen; the other person still sees you. "Expand self view" and
  "Shrink self view" are menu choices in one newer layout. (support.zoom.com, articles KB0063672
  and KB0068249)
- **Microsoft Teams.** "You can place your video outside the meeting window or hide it
  altogether" ("Hide me"). Its page does not describe the screen of a call between two people.
  (support.microsoft.com/en-us/teams/meetings/use-video-in-microsoft-teams)

None of the three pages describes pulling the corner of your own picture to any size. What they
share: the other person large, you small in a corner, a way to move your picture, a way to hide
it, and (Zoom) two sizes. This plan copies Google Meet, the clearest of the three and the one
that also runs in a browser.

## Why it is half and half today

The website hands the whole call screen to the video service's ready-made piece
(`<VideoConference />` from LiveKit, in `src/app/calls/[id]/call-room.tsx`). That piece is made
for meetings of many people and gives each person an equal tile. The phone apps never used it:
their screen (`mobile/src/room/in-call.tsx`) already shows the other person across the whole
screen and oneself in a small box at the bottom right, fixed in place and size.

## The change, told with Cory and Hana

Cory is a customer on the website. Hana is the host. Both are in the call.

1. **Hana fills the video box.** Cory sees himself in a small picture in the bottom right
   corner of that box, above the row of buttons. His own picture is mirrored, as today.
2. **Cory can make his picture bigger or smaller.** A small "⋯" button on his picture (shown
   when the mouse is over the picture or the keyboard has reached it, and always on a touch
   screen) opens a short menu: **"Bigger"** or **"Smaller"** (two sizes), **"Move to another
   corner"**, and **"Hide my picture"**.
3. **Cory can move his picture.** He drags it with the mouse or a finger and lets go; it settles
   in the nearest of the four corners. "Move to another corner" does the same for someone who
   uses the keyboard.
4. **"Hide my picture"** takes his picture off his own screen; a small button "Show my picture"
   stands in its corner. A line under the menu choice says: "Hana still sees you."
5. **Cory's own camera is off:** his small picture shows his name on a dark box, as his tile does
   today, and keeps its menu.
6. **Hana's camera is off:** the large space shows her name on the dark box, as her tile does
   today.
7. **Hana has not joined yet, or has left:** the large space says "Hana has not joined yet." or
   "Hana has left the call. They can come back until the call ends." These sentences exist (the
   phone apps show them: `APP_ROOM_WORDS` in `src/lib/call-page/room-words.ts`). **While the
   connection is being found again**, the large space says "The connection was lost. Trying to
   connect again…" and never "has left": during a reconnect the video service forgets the other
   person for a moment, and the apps already put this sentence first.
8. **Hana shares her screen:** her screen takes the large space, shown whole, for as long as she
   shares; her face is a second small picture beside Cory's (today's screen shows her face
   too). When she stops, her camera (or her name, with the camera off) is large again. If both
   share, Hana's screen is the large one for Cory.
9. **Cory shares his own screen:** Hana stays large for him. A line says "You are sharing your
   screen." He does not see his own screen large (it would show the call inside itself).
10. **The chat, the buttons, the clock and "End call now" stay as they are.** On a computer the
    open chat makes the video box narrower and Cory's picture stays inside it; on a screen up to
    600 pixels wide the chat covers the call, as today.
11. **On a narrow screen** (the website on a phone) it is the same, with the two sizes a little
    smaller. Today the two tiles are stacked there.

**How much of a picture is shown.** The large picture keeps the video service's own rule, as
today: a wide picture fills its box, a tall picture (a phone's) and a shared screen are shown
whole. A small picture fills its box (a phone's tall picture gets a tall box).

**Nothing is remembered.** Each call starts the same way: Cory's picture small, bottom right, in
view. The size, the corner and "hidden" last for the call he is in.

**In the phone apps** the other person is already large. What is added there:

- A tap on Cory's small picture opens the same choices: "Bigger" / "Smaller", "Move to another
  corner", "Hide my picture" (then a small button "Show my picture").
- He can drag his picture to any of the four corners. It keeps clear of the band at the top (the
  clock, "End call now") and the buttons at the bottom, in both sizes, and never lies over the
  open chat.
- With his own camera off the app shows no picture of him (as today); when the camera comes back
  on, the picture returns in the size and corner he chose.
- What the app shows while Hana shares her screen does not change (her screen, large).

## Decisions

The founder's:

1. The other person is larger and oneself smaller, as in Zoom and Google Meet.
2. One's own picture can be made larger or smaller.

Fable's (each can be changed by a word from the founder):

3. Two sizes from a menu, not a corner to pull. (None of the three services describes pulling.)
4. The picture can be moved, and settles in one of four corners. Kept although the founder asked
   only for the size: in a corner it can lie over something the person wants to see (a shared
   screen's corner, say), and all three services let it be moved or put away.
5. "Hide my picture" is offered (all three services offer it).
6. Nothing is remembered from one call to the next.
7. Before the other person has joined, one's own picture stays small (Meet shows it large until
   the other arrives; this is one state fewer).
8. The phone apps get the same choices (the standing rule: every feature goes into the apps
   too).

## How it is built

### Part 1: the website (one pull request)

- A new piece `src/app/calls/[id]/call-stage.tsx` takes the place of `<VideoConference />`
  inside `<LiveKitRoom>`. It is put together the way `<VideoConference />` itself is
  (`node_modules/@livekit/components-react/src/prefabs/VideoConference.tsx`): a
  `LayoutContextProvider` that carries "chat open or closed", `useTracks`, `ParticipantTile`,
  `ControlBar` with `controls={{ chat: true }}`, `Chat`, `RoomAudioRenderer` (without it nobody
  hears anybody) and `ConnectionStateToast`. Its outer box keeps the class
  `lk-video-conference`.
- **The chat stays on the page for the whole call and is only shown or hidden** (`display`), as
  in `<VideoConference />`: a chat that is only put on the page when opened would miss what was
  written while it was closed, and the count of unread lines on its button.
- **The menu button is not put inside a `ParticipantTile`.** A tile that is handed something
  inside it stops drawing its own video, its camera-off name, its muted sign and its name. The
  button stands beside the tile, in the box around it. The tile's own "focus" button is left
  out of the new stage (nothing reads it there).
- `<QualityNotes />` stays where it is, inside `<LiveKitRoom>`; nothing about joining, the
  clock, more time, "End call now" or the end of a call changes (`call-room.tsx` keeps all of
  that).
- The rules with no screen in them go into `src/lib/call-page/stage-rules.ts`, with tests: what
  the large space holds (from: is the connection being found again, is the other person here,
  were they here before, is their camera on, do they share a screen) and which small pictures
  there are; the nearest corner to where a picture was let go.
- Dragging uses the browser's own pointer events (mouse and finger alike), no new package.
- New sentences go into `ROOM_WORDS` in `src/lib/call-page/room-words.ts`, with their pinned
  copies in its test.
- **The hidden member of plan 77** (a third, hidden participant that measures the connection)
  must stay out of sight. The video service does not tell a browser about a hidden participant,
  so the new stage cannot draw it. A call has two people, and the stage draws one other person
  only: the first, never "the rest". `scripts/quality-member-real-check.ts` is run on the build
  day against the real service. What it looks for stays true in an ordinary call: exactly two
  `.lk-participant-tile`, each with its `.lk-participant-name`; `.lk-chat-messages` on the page
  and empty; no `.lk-toast`; the microphone button at
  `.lk-control-bar button[data-lk-source="microphone"]`. (It does not look at the phone apps'
  screens; nothing about the hidden member changes there.)

### Part 2: the phone apps (one pull request)

- `mobile/src/room/in-call.tsx`: the small picture gets the tap menu, the two sizes and "hidden",
  and becomes movable (React Native's own `PanResponder`, or `react-native-gesture-handler`,
  which the app has). No new library.
- The few new words ("Bigger", "Smaller", "Move to another corner", "Hide my picture", "Show my
  picture", "… still sees you.") are kept **in the app itself**, not sent by the server. The app
  refuses to open a call when one of the sentences it expects from the server is missing
  (`isRoom` in `mobile/src/lib/room-rules.ts`), so a new sentence in that list would lock a newer
  app out of every call on an older server.
- The rule for the nearest corner goes into `mobile/src/lib/room-rules.ts`, with a test.
- How it reaches a phone: the everyday test app loads its code from this Mac and has the change
  at once; a build made for a store carries its code inside and has it from the next build.
- **To be found out on the build day:** on Android the small picture is drawn by the phone in a
  layer of its own (`zOrder={1}`). Whether it follows a finger smoothly, and keeps its rounded
  corners while moving, is seen only on the Android test phone. If it does not, the picture
  moves when the finger lets go (it jumps to the corner) instead of following the finger.

## Checked how

- The tests of `stage-rules.ts` and `room-rules.ts`; lint, types, the whole test run, the build.
- **A real call between two hidden browsers**, each with a pretend camera (a still picture fed
  to Chrome), against the real video service, on a private copy of the test database: the way
  the pictures of 11 December were made. Looked at, and saved as pictures for the founder, at a
  computer's width and at a phone's width: both in; Hana's camera off; Cory's camera off; Hana
  not joined; Hana left; Hana shares a screen and stops; Cory shares a screen; chat open, and a
  line written while it was closed is there when it opens; "Bigger"; moved to the top left;
  "Hide my picture" and back.
- `scripts/quality-member-real-check.ts` against a "_check" database: no third person on screen.
- The apps: the Android test phone (a real camera) in a call with a browser: both sizes and all
  four corners leave the buttons, "End call now" and the chat usable. The iPhone simulator for
  the menu and the corners only: it has no camera, and its own picture is black.
- **What these checks cannot show, and a person must try:** the app on a real iPhone; the
  website in Safari on a real iPhone (the hidden browser is Chrome); how dragging feels with a
  real mouse.

## After the founder saw the pictures: small buttons with pictures, no words

The founder, 11 December 2026, on the pictures of the built screen: "I don't think 'show my
picture' or 'Bigger move to another corner hide my picture' should be so big. I think zoom
just use a tiny icon for these", then "the idea is nothing blocks the face of the other person
during the conversation", "or as little as possible that blocks the other person's face. I
want the people to lose themselves in the conversation".

So the list of words and the button "Show my picture" are gone, on the website and in the apps:

- The three choices are **three small round buttons with pictures on them** (two arrows for
  bigger or smaller, four arrows for another corner, an eye crossed out for hiding), and they
  lie **on one's own picture**, along its top. Nothing of them lies over the other person.
- They are there only when wanted: on a computer while the mouse is over one's own picture (or
  the keyboard is on one of them); on a touch screen after a touch on one's own picture, and a
  touch anywhere else sends them away.
- A hidden picture leaves **one small round button with an eye** in its corner.
- The words are still there for those who need them: a screen reader says them, and on a
  computer they show under a resting mouse ("Hide my picture. Hana still sees you.").

Mine, not the founder's: which three pictures stand on the buttons; that the buttons show on a
touch only (not always) on a phone; their sizes (24 pixels on a computer, 28 for a finger; the
eye 32 on the website and 36 in the apps).

**For the founder to think about, not built:** in the apps the band at the top (the clock, "End
call now") and the row of buttons at the bottom lie over the other person's picture all the
time, as before this plan. Other services let them fade after a few seconds and bring them back
on a touch. That would serve "lose themselves in the conversation" most, but the clock of a
paid call would then be out of sight, which is a decision for the founder.

## What is built

The founder, 11 December 2026, after reading the plan and what its check found: "build it with
the build flow".

**Part 1, the website** (branch `claude/plan-113-call-stage-website`):

- `src/app/calls/[id]/call-stage.tsx` stands where `<VideoConference />` stood in
  `call-room.tsx`. Nothing else in `call-room.tsx` changed.
- `src/lib/call-page/stage-rules.ts` (with tests): what the large space holds, which small
  pictures there are, the nearest corner, the next corner.
- Nine new sentences in `ROOM_WORDS`; the three sentences for "not joined", "left" and
  "reconnecting" are the apps' own (`APP_ROOM_WORDS`).
- The stage's look is at the end of `src/app/globals.css` (class names beginning `call-stage`).
  The two sizes are a share of the video box's width (a fifth and a third; more on a narrow
  box). On a box up to 520 pixels wide one's own picture carries no name while the camera is on:
  the name would cover the face.
- The choices are three small buttons on one's own picture (see the section above). The first
  build had a "⋯" button that opened a list of words; the reviews' points about that list
  (below) are kept as a record of what was checked then.

**Part 2, the phone apps** (branch `claude/plan-113-call-stage-apps`):

- `mobile/src/room/in-call.tsx`: a touch on one's own picture brings the three small buttons on
  it (a touch anywhere else sends them away; the first build had a list of words beside it). The picture is dragged with React Native's own `PanResponder`; no new library.
  Hidden, a small round button with an eye stands in its corner.
- `mobile/src/lib/room-rules.ts` (with tests): where the picture stands and how large it is
  (`picturePlace`), the corner it settles in (`pictureCornerAfterDrag`), the next corner, and the
  seven sentences, which are the app's own. The two sizes are 104 by 152 and 156 by 228 points.
- The picture keeps clear of the band at the top and of the buttons at the bottom by their
  measured heights (a request for more time makes the band taller, and the picture moves down).
- While the chat is open the picture stands above the chat, on the side it was on, and is made
  smaller where the room above the chat is not enough; a drag then only changes its side, and
  "Move to another corner" moves it to the other side. Closing the chat puts it back.
- The question for the build day is answered: on the Android test phone the picture follows the
  finger while it is dragged, so nothing had to be changed to "jump when the finger lets go".

## Checked how (part 1)

- Tests, lint, types and the build.
- A real call between two hidden Chromes with pretend cameras, against the real video service,
  on a private copy of the test database: 40 checks, all passed after the fixes below. Among
  them: alone; both in (two tiles, no notice, the chat on the page and empty: what the
  hidden-member check looks for); the list of choices, "Bigger", "Move to another corner",
  Escape, a drag with the mouse to the top right, a press without moving; "Hide my picture" and
  back, with the keyboard on the button that takes the pressed one's place; either camera off; a
  chat line written while the chat was closed (counted on the button, there when opened); the
  other person shares, both share, sharing stops; a phone's width, also with two small pictures
  at "Bigger" and with the note "You are sharing your screen." above pictures in a top corner;
  the open chat lying over one's own picture on a phone's width; the other person leaves; no
  errors in either browser.
- **Not run:** `scripts/quality-member-real-check.ts` (it needs the hidden member's secret and a
  running member). What it looks for was checked by the call above instead, except the hidden
  member itself, which this change does not touch.
- **Not checked, a person must try:** Safari on a real iPhone, Firefox, a real finger dragging,
  a real camera.

## Checked how (part 2)

- The apps' tests (419), lint and types.
- **The Android test phone, in a real call with the website as the other person:** the list of
  choices; "Bigger" and then "Smaller" offered; "Move to another corner" twice, the list staying
  open and moving with the picture; a slow drag across the screen (pictured half way: the
  picture is under the finger) settling in the nearest corner; "Hide my picture" and "Show my
  picture"; the chat open with the picture above it and made smaller, a drag to the other side,
  a line from the other person arriving; the chat closed and the picture back at the bottom; the
  camera off (no picture) and on again (same size, same corner); the other person sharing a
  screen.
- **The iPhone simulator, in the same call:** the list of choices, "Bigger", a drag to the top
  left (the picture stands under the band at the top, the list under the picture), "Hide my
  picture", the chat open. The simulator has no camera and drew no video at all, its own or the
  other person's, so there the pictures are outlines only.
- **Not checked, a person must try:** a real iPhone (with a real picture), and the screen
  readers of both phones (VoiceOver, TalkBack).

## What the check of the code found (part 1, 11 December 2026)

`gpt-6.2-sol` at high effort through the Codex helper, one round, nine points. Taken:

1. On a phone the small picture could lie over the open chat: the stage now orders its parts
   among themselves only (`isolation`).
2. Two small pictures at "Bigger" were wider than a phone's screen: they now become smaller
   instead, and no picture is taller than the stage.
3. A shared screen takes the large space only once its picture arrives.
4. The list of choices no longer calls itself a "menu"; it closes when the keyboard leaves it,
   and the keyboard is never left on a button that is gone.
5. One finger at a time; a drag the browser takes away settles nowhere new.
6. On a narrow box only the name is hidden, and only while the camera is on; a muted microphone
   keeps its sign.
7. Pictures in a top corner stand under the note "You are sharing your screen."
8. The "⋯" button is also always shown where any pointer is a finger (a laptop with a touch
   screen).
9. In part: the small picture's "fill" could lose to the video service's rule by the order of
   the style sheets. It was made certain instead of taken out, and the plan now says that small
   pictures fill their box.

Not taken at first, from point 2: keeping the list of choices inside a very low window.
CodeRabbit named a real case for it (a phone held on its side), so it was taken after all, below.

Found by Fable while looking at the pictures: on a phone's width the list was cut off by the
stage's edge when two pictures stood in a left corner (now placed against the pictures' corner),
and the note about sharing broke into two lines.

## What the check of the code found (part 2, 11 December 2026)

`gpt-6.2-sol` at high effort through the Codex helper, one round, six points. Taken:

1. With large letters or on a small phone the list of choices could reach past the screen: it
   is now never higher than the room it has (its rows scroll), and its letters grow to one and a
   half times at most.
2. In part: with large letters "Show my picture" in a bottom corner could reach behind the
   buttons. It now stands on the picture's lower edge and grows upward.
5. On an Android phone a screen reader went through the band at the top and the buttons before
   it came to the open list: both now step aside while the list is open.
6. Where the picture had to be made smaller for lack of room (a phone held on its side), a drag
   to the side quietly turned "top" into "bottom": such a drag now only changes the side.

Not taken:

- From point 2: when the band at the top leaves no room at all above the open chat, "Show my
  picture" is behind the chat until the chat is closed. There is then no room for the picture
  either.
- Point 3: dragged downward while the chat is open, the picture goes behind the chat until the
  finger lets go; it then stands above the chat again.
- Point 4: a drag that begins on the picture while its list is open only closes the list; the
  next drag moves the picture.

Tried again on the Android test phone after these changes, in a new call: the list on the
bigger picture, "Hide my picture", and both once more with the phone set to its largest letters.

Found by Fable on a last read, after that try: a picture that went away while a finger held it
(the camera going off in the middle of a drag) could come back where the finger was instead of
in its corner. One small safeguard puts it back. **This one was not tried on a phone.**

## Checked how (the small buttons)

- The website's tests, lint and types; the apps' tests (420), lint and types.
- **The website, a real call between two hidden browsers** (23 checks, all passed; 25 after the check of the code): no buttons
  while the mouse is elsewhere; the three buttons, 24 pixels, inside one's own picture, with
  the mouse over it; each of them; a drag; the eye button (32 pixels, no words) after "hide",
  with the keyboard on it, and back; then as a phone with a finger: nothing until the picture
  is touched, the three buttons at 28 pixels, a touch elsewhere sends them away, a drag with a
  finger, "hide" with a finger.
- **The Android test phone, a real call:** a touch on one's own picture brings the three
  buttons on it; bigger; another corner twice; hide (a small eye in the corner) and back; a
  drag.
- **Not tried again after this change:** the iPhone simulator (it was walked with the list of
  words), the shared screen and the chat (their code did not change).

## What the check of the code found (the small buttons, 11 December 2026)

`gpt-6.2-sol` at high effort through the Codex helper, one round, five points, all taken:

1. In the apps the three buttons reached past a picture that had been made narrower (above the
   open chat): they are now made smaller with it.
2. On the website "the mouse is over the picture" was asked of the style sheet, which a laptop
   with a touch screen or a phone with a mouse answers wrongly: the mouse itself now says it.
3. A quick flick with a finger could count as a touch (the buttons came, the picture stayed):
   what a press holds is now kept apart from what the screen was last drawn from.
4. On the website the buttons reached past a very narrow upright picture: they now shrink.
5. In the apps "still sees you" was a hint, which an iPhone's screen reader can be set to
   leave out: it is part of the button's name now, as on the website.

Tried again after these: the website's real call (25 checks, with a quick flick and a picture
84 pixels wide among them), and on the Android test phone the buttons on the bigger picture
above the open chat.

## What CodeRabbit found (the small buttons)

Three points on the apps, all taken:

1. If the camera went off while the small buttons were there (the app sent to the background),
   the note "the buttons are open" stayed, and a screen reader on Android could no longer
   reach the microphone, camera and "Leave" buttons. The buttons now close with the picture.
2. The unseen area that closes the buttons was named "Close", the chat's word. It has its own
   name now ("Close the choices for your picture"), kept in the app.
3. The buttons on a picture squeezed very narrow: they shrink with it (already done after the
   check of the code), and a picture under 74 points wide shows none.

Tried after these on the Android test phone, in a real call: the buttons, a touch elsewhere
closing them, and the buttons on the small picture above the open chat. **Not tried:** the
camera going off while the buttons are open (it takes sending the app to the background), and
a screen reader.

## What CodeRabbit found (part 1)

Three small points, all taken:

1. A phone turned on its side, or another camera chosen, during the call: whether one's own
   picture is upright is now read from the picture as it is at this moment.
2. The list of choices also closes when the keyboard leaves its button backwards (Shift+Tab).
3. A low video box (a phone held on its side): the list lies over the pictures instead of above
   them, and is never higher than the box.

The real call was held again afterwards: 40 checks, all passed.

## What is not built, and why (kept up to date)

- **The small buttons carry no words to read.** The founder asked for small pictures. On a
  phone nothing tells a seeing person in words that the other person still sees them after
  "hide"; a screen reader says it.
- **In the apps, the small picture does not glide into its corner;** it is there at once when
  the finger lets go. A glide needs an animation of a video layer, which was not tried.
- **Pulling a corner of one's picture to any size.** Two sizes instead (decision 3).
- **Leaving the picture anywhere on the screen.** Four corners (decision 4).
- **"Side by side"** (today's two equal tiles, as a choice). It was in the first draft and in
  what Fable told the founder; taken out after the check of the plan as more than was asked.
  The founder did not like that view. One word brings it back.
- **Remembering the size and corner for the next call.** Also in the first draft, also taken
  out: it would keep an entry in the person's browser and on the phone, with a question for the
  lawyer, for a press that takes a second.
- **In the apps, the other person's face while they share a screen.** The app shows their
  screen only, as today.
- **Pressing one's own picture to make oneself large and the other person small.** Not asked
  for; none of the three help pages offers it for a call of two.
- **A new look for the buttons and the chat panel.** They remain the video service's own design.
  Fable told the founder they look plainer than the rest of the site; that is a change of its
  own.
- **"Leave" and "End call now" look alike** (both red). Told to the founder on 11 December; not
  part of this plan.

## For the lawyer

Nothing. The plan keeps nothing new about a person, on the server or on the device.

## What the check of the plan found (11 December 2026)

The founder asked for Astra. `~/.codex/config.toml` named `gpt-6.2-sol` at high effort that day,
and that model ran, through the Codex helper; the founder was told. One round, ten points, each
read against the code by Fable, who decides.

Taken:

1. A new sentence in the list the app expects from the server would lock a newer app out of
   calls on an older server (`isRoom`). The new words live in the app.
2. The chat must stay on the page and only be shown or hidden; on a narrow screen it covers the
   call. The first draft said otherwise.
3. During a reconnect the other person is gone for a moment: "Trying to connect again…" comes
   before "has left", and "has left" uses the apps' full sentence.
4. A menu inside a `ParticipantTile` would replace the tile's own video and name; the tile's
   focus button would do nothing.
5. What happens when a shared screen ends, and when both share.
6. The stage draws one other person, never "the rest"; what the hidden-member check looks for is
   written out.
7. One's own camera off; the menu button reachable by keyboard.
8. The iPhone simulator has no camera: a real iPhone is named as a thing a person must try.
9. The "fill or whole" rule of the first draft is gone: the video service's styles already show
   a tall picture and a shared screen whole.
10. In part: "Side by side", remembering, and the second small picture in the apps are gone;
    "no new build" is said correctly.

Not taken, from point 10: the check advised a picture fixed in its corner with two sizes and
nothing else. Moving it and hiding it are kept (decisions 4 and 5): they are small, all three
services have them, and a picture that cannot be moved lies over a corner of a shared screen.
The founder can take them out with a word.
