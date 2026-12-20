# Plan 151: a call now starts the moment she accepts

**Status:** a plan only. Nothing is built. The founder has not yet said "build it", and one
point below still waits for the founder's answer (see "Whose decision each point is").

Asked for by the founder on 19 December 2026, looking at the paragraph in the "Available now"
box on a host's page: "this text is unnecessary and I do not understand 'the call starts a
minute after they accept'? I thought that when someone calls someone live with online now and
call now, it functions like a phone call, it rings on the other person's end, and as soon as
the other person accepts, both people would be talking like facetime. It should be like that
if it isn't right now."

**Added the same day, part 4 (hanging up):** the founder asked how a call now ends when someone
leaves the room, and then: "what if someone thinks that leaving the room is the same as ending
the call. that is a common easy to think that way and the result would be horrible". Claude
proposed the two points of "How a call now ends" below; the founder: "Add to plan 151".

## How it is today

Sam presses "Call now" on Leo's page, ticks the box about his card and sends the request.
Leo's side rings for up to 2 minutes. Leo presses "Accept". Then:

1. The call is made with its start **60 seconds after** that press
   (`NOW.startAfterSeconds` in `src/lib/booking/now-rules.ts`, used by `instantStart` and
   `latestInstantStart`).
2. Leo is taken to the call page. Sam's waiting page asks the server every 2 seconds and takes
   him there too.
3. Each of them sees "Check your camera and microphone, then join" and must press **"Join
   call"**. In the phone apps there are two presses: "Go to the call" on the call's page, then
   "Join call" on the check screen.
4. Once both have pressed, they see and hear each other. A small clock says "Starts in 0:45".
5. Until the start Sam can still cancel for free.

**Where the minute comes from.** From plan 7 (`plans/07-available-now.md`, decision 2): money
was held on the card at the moment she accepted, and the bank needed time to answer before
anyone entered. Since plan 85 a call now is paid after the call and nothing is held when she
accepts, so that reason is gone. The older call now with a chosen length is left only for
hosts with no price, where no money is held either.

## How it will be

1. Sam sends the request. His screen says it is asking Leo, as today.
2. Leo's side rings, as today. He presses "Accept".
3. **Leo is in the call at once**, camera and microphone on. No check screen, no "Join call".
4. **Sam's screen turns into the call two or three seconds later**, camera and microphone on.
   He presses nothing.
5. The call's start is the moment Leo accepted. There is no "Starts in".

What goes from the screens: the paragraph in the "Available now" box on her page (her price
and the "Call now" button stay), and every "starts a minute after they accept" and "about a
minute later", on the website, in the phone apps and in the email.

## How a call now ends (part 4)

**Today.** The red button opens two choices: "Step out. You can come back." and "End call now,
for both." (plan 116). Sam picks "Step out", or closes the page, and thinks the call is over.
It is not: Leo reads "Sam has left the call. They can come back until the call ends." Nothing
is charged for that time, but Leo still counts as in a call and nobody else can call him,
until he ends it himself or the part the call is in runs out (up to 15 minutes at first, up to
an hour later). The app ends a call now by itself only when both have been gone for 2 minutes
(`endLeftCalls` and `BOTH_GONE_SECONDS` in `src/lib/booking/pay-after.ts`).

**How it will be, for a call now:**

- **The red button hangs up.** One press ends the call for both. No choices, no "Step out".
  What comes after the end (stars, tip, the report question) stays as it is.
- **One person gone ends the call.** Sam closes the page, or his connection is lost. He has
  **30 seconds** to come back. After that the call is over for both, and both are free again,
  Leo after his break. In those 30 seconds Leo reads one short line with the seconds running
  down. A connection that drops and comes back by itself within that time is not a leaving.

A booked call keeps its two choices and its fixed end: there the time was booked, and stepping
out and coming back is what people expect.

## What stays exactly as it is

- Leo has 2 minutes to answer. No answer: the request ends and nothing is charged.
- Sam can take the request back for free while it rings.
- The step where Sam ticks the box about his card.
- Sam pays for the time both were in the call, by the minute. Seconds in which only one of
  them was there are not charged.
- A call now ends 2 minutes before the next thing either of them is taken for, is never fixed
  when it could not run 5 minutes, and "Available now" goes off 10 minutes before a booked call.
- The ringing on Leo's side, and its second alert.
- Booked calls: their room opens 5 minutes early and they keep the check screen and "Join call".
- A call from "Available now" never counts as a missed call for the host (plan 99).

## Whose decision each point is

**The founder's (19 December 2026):**

- A call now works like a phone call: it rings, and as soon as she accepts both are talking.
- The paragraph in the "Available now" box is unnecessary.
- Someone who thinks that leaving is the same as ending must not leave a call running. The
  two points of part 4 were Claude's proposal; the founder said "Add to plan 151".

**Waiting for the founder's answer:**

- **The free cancel after she accepts ends.** Today Sam has the minute between "Accept" and
  the start to cancel for free. With no minute the call has started when she accepts, as on a
  phone. He can still end the call at once with "End call now" and pays only for the seconds
  both were in it. The Payment terms say today "cancel for free until the call starts"
  (section 4a.2), so they get a new version.

**The builder's (Claude's), each open to the founder:**

- **Every call now loses the minute**, also the older kind with a chosen length (hosts with no
  price). One rule, not two.
- **Straight in only from the ring.** Leo goes straight in from his "Accept" press, Sam from
  his waiting page, once. Whoever opens the call's page later (left and came back, or opened
  it on a second device) sees "Join call" as today. A camera never switches on because a page
  was opened.
- **The check screen is the safety net.** If the browser or phone refuses the camera or the
  microphone, a device fails, a face check is due (plan 62), or the server says no, the person
  sees the check screen of today and its sentence. A call that is connected counts for the
  payment even with no sound, so a person must be able to put it right.
- **Sam is told before he asks** that he will be in the call at once with camera and
  microphone on: one line of the list on the step with the tick, in place of "the call starts
  about a minute later".
- **Sam's page keeps asking every 2 seconds.** No new way for the server to call his page. So
  he arrives two or three seconds after Leo.
- **The "accepted" alert on Sam's phone** is good until the call's start today. With the start
  at "Accept" it would be thrown away unsent. For a call now it gets 2 minutes.
- **30 seconds** (part 4). Shorter, and one bad moment on a train ends a call. Longer, and Leo
  waits for nothing. The helper looks every 5 seconds, so it is 30 to 35.
- **Part 4 is for the call now with no fixed length** (every host with a price). The older
  kind with a chosen length (hosts with no price) has a fixed end like a booked call and keeps
  the two choices.
- **Counted only once both have been in the call**, as today's 2-minute rule is. A customer
  who never arrives is the case under "What is not built".
- **Who comes back within the 30 seconds presses "Join call"** (straight in only from the
  ring).

## What is not built, and why

- **The device's own question** ("Allow camera and microphone?") stays. It belongs to the
  browser and the phone and cannot be taken away. It comes once.
- **The step with the tick stays.** It is where Sam agrees about his card.
- **Nothing new for a customer who has walked away.** If Sam closed his page while it rang
  and Leo accepts, Leo is alone in the call, sees that Sam has not joined, and ends it; nothing
  is charged. Today the same happens a minute later. With part 4 it is one press on the red
  button.
- **Both say goodbye and both leave the call open in another tab or app.** Both are still
  connected, so the call goes on and is charged, as a phone call would be that nobody hung up.
  No simple way to tell this from two people who are quiet. Not solved here.
- **No faster channel than asking every 2 seconds.** Two seconds are short enough.
- **The first 15 minutes** (the first part the bank is asked about) begin at "Accept", so the
  seconds before Sam arrives are part of them. They are not charged. Not worth a rule.

## The parts

Each part is built, tried for real, read by Astra, sent as its own pull request and merged
before the next.

1. **The minute goes.** `startAfterSeconds` becomes 0 for every call now. The "accepted" alert
   gets its 2 minutes (`src/lib/booking/emails.ts`, `noticeForCustomer`). The sentences change
   (`src/lib/booking/now-words.ts`, the email, her page on the website). A new version of the
   Payment terms for section 4a.2, and the point in `docs/for-the-lawyer.md`. Tests and check
   scripts that hold the number (`now-rules.test.ts`, `now-words.test.ts`,
   `scripts/now-check.ts`, `scripts/pay-after-check.ts`, `scripts/app-now-check.ts`).
   After this part alone a call now already starts at "Accept"; "Join call" is still pressed.
2. **Website: straight in.** From "Accept" (`src/components/now-keeper.tsx`) and from the
   waiting page (`src/app/bookings/[id]/now-waiting.tsx`) into the call with no check screen
   (`src/app/calls/[id]/call-room.tsx`), with the safety net.
3. **Phone apps: straight in.** Past "Go to the call" (`mobile/src/app/calls/[id].tsx`) and
   past "Join call" (`mobile/src/app/room/[id].tsx`, `mobile/src/room/lobby.tsx`), with the
   safety net and the permissions the check screen asks for today. The paragraph goes from the
   box on her page (`mobile/src/app/h/[handle].tsx`). The server keeps sending the box's
   `words` to apps that are already installed: without it their "Call now" button is not drawn
   (`mobile/src/lib/host-rules.ts`, `nowPayAfter`).
4. **Hanging up.** In a call now the red button ends the call for both in one press, on the
   website (`src/app/calls/[id]/call-stage.tsx`) and in the phone apps
   (`mobile/src/room/in-call.tsx`, `mobile/src/lib/room-rules.ts`). The helper's pass
   (`endLeftCalls`) also ends a call now that both had come to when one of them has been out
   of it for 30 seconds and is not in the room at that moment. The line the other person
   reads meanwhile (`src/lib/call-page/room-words.ts`). The Payment terms and the lawyer file
   if their words on how such a call ends need it. Its check script (`scripts/pay-after-check.ts`).

## What can go wrong

- **A camera on by surprise.** Kept away by "straight in only from the ring" and by the line
  Sam reads before he asks. Leo pressed "Accept" on a ringing call.
- **Sound that the browser holds back** until a press. The call screen already shows a button
  for that; it must be tried in a real browser in part 2.
- **An app that is not updated** still shows "Join call" and the old sentence about a minute.
  It works; it is only one press slower.
- **A call counted from "Accept" with a customer who is slow to arrive.** Only seconds with
  both in the call are charged, and nobody is marked as missing.
- **A red button pressed by mistake** (part 4) ends a paid call at once, where plan 116 asked
  twice. As on a phone. Sam can call again if Leo switches "Available now" on again.
- **A weak connection** (part 4) that is gone for more than 30 seconds ends the call. Both
  see that the call is over, and pay for the time they talked.
- **A late message from the video service** (part 4) must never end a call that is going on:
  as today, the helper also asks the video service whether that person is in the room right now.

## What Astra found in the plan (GPT-6.3 Astra, 19 December 2026)

Asked before this plan was written, with the goal and the three points (minute gone, no "Join
call", sentences gone). Astra read the code and changed nothing. It agreed, and added:

- The customer's "accepted" alert would expire at once. *Taken (part 1).*
- The free minute for cancelling disappears, and the Payment terms say it. *Taken, and put to
  the founder.*
- Straight in only from the request or the acceptance, never from a reopened page. *Taken.*
- Keep the check screen as a fallback: a connected call counts for the payment. *Taken.*
- The phone apps have two presses in the way, not one. *Taken (part 3).*
- Remove the minute for the older kind of call now too. *Taken.*
- Keep the `words` field for installed apps. *Taken (part 3).*
- Three small pull requests in this order. *Taken.*

Claude read the places Astra named for the alert, the cancelling rule, the Payment terms, the
missed-call rule, the waiting page and the two check screens, and found them as Astra said.
Not looked at yet: the attendance sums line by line, and whether sound starts by itself in a
real browser and on a real phone. Both belong to the parts that touch them.

Part 4 was added after Astra's read. Astra has not seen it; it reads part 4 with that part's
code.
