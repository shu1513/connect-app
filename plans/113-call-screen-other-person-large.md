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
2. **Cory can move his picture.** He drags it with the mouse or a finger and lets go; it settles
   in the nearest of the four corners.
3. **A small menu on his picture** (a "⋯" button, shown when the mouse is over the picture and
   always on a touch screen) has four choices:
   - **"Bigger"** or **"Smaller"**: two sizes.
   - **"Move to another corner"**: the same as dragging, for someone who uses the keyboard.
   - **"Hide my picture"**: his picture leaves his screen, and a small button "Show my picture"
     stands in its corner. A line under the menu choice says: "Hana still sees you."
   - **"Side by side"**: the two equal tiles of today. A button "Hana large" in that view
     brings the new view back.
4. **Hana's camera is off:** the large space shows her name on the dark box, as her tile does
   today.
5. **Hana has not joined yet, or has left:** the large space says "Hana has not joined yet." or
   "Hana has left the call." These sentences exist already (the phone apps show them:
   `APP_ROOM_WORDS` in `src/lib/call-page/room-words.ts`). Cory's picture stays small in its
   corner.
6. **Hana shares her screen:** her screen takes the large space, shown whole. Her face moves
   into a second small picture beside Cory's.
7. **Cory shares his own screen:** Hana stays large for him. A line says "You are sharing your
   screen." He does not see his own screen large (it would show the call inside itself).
8. **The chat, the buttons, the clock and "End call now" stay as they are.** When the chat is
   open the video box is narrower, as today, and Cory's picture stays inside it.
9. **On a narrow screen** (the website on a phone) it is the same, with the two sizes a little
   smaller. Today the two tiles are stacked there.

**How much of a picture is shown.** The small pictures fill their box (the edges may be cut). A
shared screen is always shown whole. The large picture of a person fills the box when the
picture and the box have the same shape (both wide, or both tall), and is shown whole, with dark
bars, when they differ. The reason: a phone app sends a tall picture, and in a wide box "fill"
would cut Hana down to a strip across her face.

**What is remembered.** The corner, the size and "Side by side" are kept in this browser
(`localStorage`, one small entry), so Cory's next call opens the way he left it. "Hide my
picture" is not remembered: each call starts with his own picture in view, so that he sees what
Hana sees of him. Nothing of this is sent to the server.

**In the phone apps** the other person is already large. What is added there:

- Cory can drag his small picture to any of the four corners. It keeps clear of the band at the
  top (the clock, "End call now") and the buttons at the bottom.
- A tap on his picture opens the same choices: "Bigger" / "Smaller", "Hide my picture" (then a
  small button "Show my picture"), "Side by side" (the two pictures one above the other, each
  half of the screen) with the button back.
- When Hana shares her screen from the website, her face is shown in a second small picture.
  Today the app shows only her screen.
- The corner, the size and "Side by side" are remembered on the phone (`expo-secure-store`,
  which the app has already; no new library, so no new build of the app's own code is needed
  for this).

## Decisions

The founder's:

1. The other person is larger and oneself smaller, as in Zoom and Google Meet.
2. One's own picture can be made larger or smaller.

Fable's (each can be changed by a word from the founder):

3. Two sizes from a menu, not a corner to pull. (None of the three services describes pulling.)
4. The picture settles in one of four corners; it cannot be left in the middle of the other
   person's face.
5. "Hide my picture" and "Side by side" are offered (Meet and Zoom offer the first, Meet the
   second). "Side by side" is the cheapest to keep on the website, since it is today's screen.
6. "Hide my picture" lasts for one call only.
7. The choice is remembered on the device, not in the account: no new table, nothing new kept
   about a person on the server.
8. Before the other person has joined, one's own picture stays small (Meet shows it large until
   the other arrives; this is one state fewer).
9. The fill-or-whole rule above.
10. The phone apps get the same choices (the standing rule: every feature goes into the apps
    too).

## How it is built

### Part 1: the website (one pull request)

- A new piece `src/app/calls/[id]/call-stage.tsx` takes the place of `<VideoConference />`
  inside `<LiveKitRoom>`. It is put together from the video service's own smaller pieces, which
  `<VideoConference />` itself is made of (read in
  `node_modules/@livekit/components-react/dist/prefabs-*.mjs`): `LayoutContextProvider` (it
  carries "chat open or closed"), `useTracks`, `ParticipantTile`, `ControlBar` with
  `controls={{ chat: true }}`, `Chat`, `RoomAudioRenderer` (without it nobody hears anybody) and
  `ConnectionStateToast`. The buttons and the chat are the same pieces as today.
- `<QualityNotes />` stays where it is, inside `<LiveKitRoom>`; nothing about joining, the
  clock, more time, "End call now" or the end of a call changes (`call-room.tsx` keeps all of
  that).
- The rules with no screen in them go into `src/lib/call-page/stage-rules.ts`, with tests:
  which picture is large and which are small (from: who is here, whose camera is on, who shares
  a screen); the nearest corner to where a picture was let go; fill or whole; reading the
  remembered entry (anything unreadable means the starting look).
- Dragging uses the browser's own pointer events (mouse and finger alike), no new package.
- New sentences go into `ROOM_WORDS` in `src/lib/call-page/room-words.ts`, with their pinned
  copies in its test.
- Both pictures stay `ParticipantTile`s, so the class names the hidden-member check looks for
  (`.lk-participant-tile`, `.lk-participant-name`, `.lk-chat-messages`, `.lk-toast`,
  `.lk-control-bar`) are still there. `scripts/quality-member-real-check.ts` waits for
  `.lk-video-conference` to know the call opened: the new stage keeps that class on its outer
  box, so the script is not changed.
- **The hidden member of plan 77** (a third, hidden participant that measures the connection)
  must stay out of sight. The video service does not tell a browser about a hidden participant,
  so the new stage cannot draw it; `quality-member-real-check.ts` proves "two people, no third"
  on the real service and is run on the build day.
- A call has two people: each account is in a room once (a second device takes the first one's
  place). Should the service ever report more than one other person, the first is large and the
  rest are small pictures.

### Part 2: the phone apps (one pull request)

- `mobile/src/room/in-call.tsx`: the small picture becomes movable (React Native's own
  `PanResponder`, or `react-native-gesture-handler`, which the app has), with the tap menu, the
  two sizes, "Side by side", and the second small picture for the other person's face while
  they share a screen.
- The rules go into `mobile/src/lib/room-rules.ts`, with tests, as a second small copy: the
  app's bundler reads only three folders of the website's code, and the call page's folder is
  not one of them.
- The new sentences are added to `APP_ROOM_WORDS` and to what the server hands the app
  (`src/lib/app-door/room.ts`, `types.ts`), and to the list in `mobile/src/lib/room-rules.ts`.
  An app that is older than the server ignores them; an app that is newer than the server has
  its own fallbacks, as for the other sentences.
- **To be found out on the build day:** on Android the small picture is drawn by the phone in a
  layer of its own (`zOrder={1}`). Whether it follows a finger smoothly, and keeps its rounded
  corners while moving, is seen only on the Android test phone. If it does not, the picture
  moves when the finger lets go (it jumps to the corner) instead of following the finger.

## Checked how

- The tests of `stage-rules.ts` and `room-rules.ts`; lint, types, the whole test run, the build.
- **A real call between two hidden browsers**, each with a pretend camera (a still picture fed
  to Chrome), against the real video service, on a private copy of the test database: the way
  the pictures of 11 December were made. Looked at, and saved as pictures for the founder, at a
  computer's width and at a phone's width: both in; Hana's camera off; Hana not joined; Hana
  left; Hana shares a screen; Cory shares a screen; chat open; "Bigger"; moved to the top left;
  "Hide my picture" and back; "Side by side" and back; the page opened again (the look is
  remembered, "hidden" is not).
- `scripts/quality-member-real-check.ts` against a "_check" database: no third person on screen.
- The apps: the iPhone simulator and the Android test phone, one in a call with the other or
  with a browser.
- **What these checks cannot show:** a real face from a real camera in a hidden browser; how it
  feels to drag with a real mouse; Safari on a real iPhone (the hidden browser is Chrome).

## What is not built, and why (kept up to date)

- **Nothing is built yet.** This is the plan; the founder has not said "build".
- **Pulling a corner of one's picture to any size.** Two sizes instead (decision 3).
- **Leaving the picture anywhere on the screen.** Four corners (decision 4).
- **Remembering the look across devices.** It would need the choice kept on the server for each
  account (decision 7).
- **Pressing one's own picture to make oneself large and the other person small.** Not asked
  for; none of the three help pages offers it for a call of two.
- **A new look for the buttons and the chat panel.** They remain the video service's own design.
  Fable told the founder they look plainer than the rest of the site; that is a change of its
  own.
- **"Leave" and "End call now" look alike** (both red). Told to the founder on 11 December; not
  part of this plan.

## For the lawyer

One point, to be written into `docs/for-the-lawyer.md` in the pull request that builds part 1:
the website will keep one small entry in the person's browser (the look of the call screen: a
corner, a size, side by side or not). It says nothing about the person, is never sent to the
server, and is there because the person chose that look. The Privacy Policy's section 12 speaks
of cookies only, and says in another place that "nothing is stored on your device" for counting
visits. Question: does section 12 need a sentence about this entry?
