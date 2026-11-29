# Phone apps, part 09b: during the call (a locked phone, connection grades, more time, the chat)

**Status:** built (28 November 2026); see "As built" at the end. First written as a plan only. Written 20 November 2026 by the builder alone. Part of plan 45. Made
when Astra's check split the first draft of part 09; its points are worked in. Brought up to
date on 27 November 2026, after the website changed (the list is at the end).

## For the founder: what this is

The four things that happen inside a call beyond seeing and hearing: what the app does when
the phone is locked or another app comes to the front; the connection grades that later serve
as evidence for a refund; asking for more time; and the text chat.

## What is there today (read in the code)

- **Connection grades** (plan 13): `quality-notes.tsx` sends, for both people, on entering, on
  every change and at intervals, the grade LiveKit gives, with a number for the connection, a
  running number and a time the server corrects. They are received by
  `/api/calls/[id]/quality` (`src/lib/quality/notes.ts`), which today accepts only what the
  website's own page sent (`fromThisSite`), and which checks the person, the room's time, the
  size and repeats. They are **evidence for refunds**, not for charging.
- **More time** (plan 9; `src/lib/extend/`): the customer asks near the end, choosing minutes
  from the choices that fit (or their own number). **The server tries the saved card itself:**
  the card that paid for the call's hold, if it can be used again (the one kept with the
  booking, part 06); for a member paying extra time by card, the membership's saved card.
  There is no card form; a card that was typed in for one use cannot pay for more time.
  The answer is a request in
  the state "checking" or "waiting". If the bank wants its own approval, the request fails and
  the call ends when it would have. A free call's extension needs no money. A member's is paid
  from the month's time if it covers all of it, and otherwise wholly by card, at the price
  shown; the screen says which, and sends what it showed; if that has changed, nothing is
  asked and the new way and price are shown to be pressed again. The host can accept only
  once the money is ready, and only inside the time allowed.
- **More time and a bank dispute** (plan 47, decision 9): added time paid by card is a new
  payment. A customer whose bank has an open dispute about a Connect payment, or who won one
  although Connect had sent its proof and has not been allowed to pay again since, cannot
  start one
  (`whyNoNewPayment` in `src/lib/disputes/paying.ts`, asked inside the step that writes the
  request in `src/lib/extend/extend.ts`). The request is refused with the server's own
  sentence. More time taken from a membership's month is not stopped.
- **The chat** is LiveKit's own, in the website's ready-made call screen; nothing of it is
  kept after the call.
- **"End call now"** (plan 51, built 26 and 27 November by another session, also in the app:
  `mobile/src/room/in-call.tsx`, `mobile/src/app/room/[id].tsx`, `mobile/src/app/ended.tsx`):
  the red button ends the call for both, and each person lands on a screen with "Report",
  "Block" and "Neither". For more time it means two things. A request for more time that is
  still waiting ends with the call: the server answers "This call has ended." to any further
  step. And time that was added is charged by the same rule as the call it belongs to (plan
  51, decision 9; `src/lib/payments/ended.ts`). What that comes to depends on who pressed,
  how the call is billed, what the booking's words said, whether the host was in the call at
  that moment or the call had not started, and whether a report lowered the charge. So no
  screen of this part says an amount of its own: it shows the server's sentence. **The app's
  part of "End call now" was typed and unit-tested, but never run on a phone** (part 09a).

## Decisions (the builder's)

1. **When the app is not at the front, or the phone is locked: the sound goes on and the
   camera goes off.** This is Connect's choice, for privacy: nobody should be on camera
   without the call on their screen. The other person sees "camera off". Coming back turns
   the camera on again only if it was on before. The server goes on counting, since the
   person is still in the room and can be heard.
2. **What each kind of phone needs for that,** written down so it is not left to chance:
   - Android: an ongoing notice in the phone's top bar for as long as the call lasts ("In a
     call on Connect", with a way back), started while the app is on the screen, of the
     "microphone" kind, with the permissions that go with it;
   - iPhone: the call's sound set up as a conversation, and the app allowed to keep sound
     going in the background.
   A phone call coming in, or headphones plugged in or out, must not break the call: the
   sound moves, or the call pauses and comes back. Written for both; proven only on real
   phones.
3. **Connection grades are sent by the app as the website sends them,** to a twin of the
   address: the twin lets the app in by the door instead of by "our own page", and every other
   check (the person, the room's time, the size, repeats) is the same shared code. The
   website's own address keeps its check unchanged. A refund request about a call with one
   person in the app and one on the website must show grades for both.
4. **More time works exactly as the server already does it, with no card sheet.** The app
   shows the choices and prices the server sends, says how each would be paid, sends what it
   showed, and shows "checking", "waiting for the host", "the way or price changed, press
   again", "the bank did not allow it", or the new end. The time on the screen moves only
   when the server says the end has moved. The host's Accept appears only when the server
   says the money is ready. **A refusal because of a bank dispute** is shown with the
   sentence the server sends the apps (part 09a, decision 5: it names email and the website,
   not "your messages") and nothing else: no card sheet and no "try again", since trying
   again cannot help. A call that ends while a request waits takes the request's box off the
   screen; the screen after the call is plan 51's, which exists.
5. **The chat is in the app:** a person on the website may type, and the person in the app
   must be able to read it and answer. LiveKit's kit for phones carries the same chat as its
   website parts; that the two really talk to each other is tried in a mixed call before it
   is relied on. As on the website, nothing of it is kept.
6. **The apps' switches apply here too:** with memberships off for the apps, more time for a
   member's call is offered by card only if the server offers it so; the app never decides.
7. **Part 09a comes first.** Plan 51's screens came into the app without a phone, and reading
   them found words about a contribution in what the app is sent. Walking those screens and
   putting that right is part 09a, a small pull request of its own; this part is built on
   top of it.

## How it is tried

- Check script: grades sent the app's way are accepted, and are refused for a stranger,
  outside the room's time or too large; the same note sent twice is kept once and the second
  sending still succeeds; a refund request's summary for a mixed app and
  website call holds both people's grades; more time asked the app's way in each case (card,
  membership time, free, the bank refusing, the way changed meanwhile); more time by card
  refused for a customer with an open bank dispute, with the server's sentence, while the
  same customer's more time from a membership's month still goes through; a request that
  waits when the call is ended with "End call now" can no longer be accepted.
- `extend-check`, `refunds-check` and `member-calls-check` unchanged and green.
- On the Android test phone with the website as the other person, with pictures: the app sent
  to the background and brought back, with the camera off and on; the phone locked and
  unlocked; the ongoing notice; more time asked, accepted and the end moving; a refused
  extension; the chat in both directions.

## What cannot be tried here

A phone call coming in; headphones; an iPhone's behaviour in the background. Listed in
part 20 for the two-phone test.

## Keeping the 4.9%

More time is more of the same one-to-one call, paid the same way as the call.

## Brought up to date (27 November 2026)

Read again against the code on `main` after pull request 123. What changed in this plan:

1. *A customer with a bank dispute cannot add time by card* (plan 47). "What is there today",
   decision 4, the check script.
2. *"End call now" exists, in the app too, and was never run on a phone* (plan 51), and one
   sentence of its screen names a monthly contribution. Both are part 09a's, which is built
   first (decision 7).
3. Nothing changed in the connection grades or the chat: `src/lib/quality/` is as it was.

This plan is read against the code once more on the day it is built.

## Astra's check of this update (27 November 2026): "not ready", worked in

1. *The sentence about added time after "End call now" said more than the rule does.* "What is
   there today" now names what the amount depends on, and no screen says an amount of its
   own.
2. *The refusal for a bank dispute points to "your messages", which in the app will be
   something else.* Decision 4, with part 09a.
3. *What is already built and wrong should not hide inside this part.* It is part 09a now.

## As built (28 November 2026)

Read against the code of the day first: nothing in `src/lib/extend` or `src/lib/quality` had
changed since the plan was brought up to date. The first version was written by a terminal
Claude from this plan; the plan's builder read it, ran the check scripts and walked the phones.

**What was built, by decision:**

1. *Camera off when the app is not at the front.* One plain rule, `whenAppMoves`
   (`mobile/src/lib/during-rules.ts`, with tests), asked in `mobile/src/room/in-call.tsx`
   whenever the phone says the app moved and whenever the camera or microphone goes on or off.
2. *What each phone needs.* Android: the notice "In a call on Connect"
   (`mobile/src/room/call-notice.ts`), a service of the microphone kind written into the app's
   settings by `mobile/plugins/call-notice.js`. The camera check asks once, at "Join", for
   permission to show notices (Android 13 and later), with one sentence on why. iPhone:
   background sound is allowed in `mobile/app.json`. A microphone the phone dropped while the
   app was away comes back on if the person had it on; one they muted stays muted.
3. *Connection grades.* A twin address, `/api/app/calls/[id]/quality`, let in by the door;
   `receiveNotes` skips only the "our own page" check for it. The website's address is unchanged.
4. *More time.* The website's sentences moved, word for word, into `src/lib/extend/words.ts`,
   and the website's call screen reads them from there. `src/lib/app-door/more-time.ts` turns
   the shared reading of where the call stands into sentences, choices and prices; they come in
   the `live` answer. Two new steps, `more-time` and `more-time-answer`, on the website's own
   functions. Asking from the app passes "for the app" to `whyNoNewPayment`.
5. *The chat.* LiveKit's own (`useChat`), behind a sixth button; both sides use the same topic.
6. *The apps' switches.* With memberships off for the apps, time from a month is not offered
   and the step refuses it; a choice the server itself puts on the card is still offered by
   card, and then no word names a membership.

**Where the build differs from the plan, or reads it one way:**

- **"Other" (the customer's own number of minutes) is not in the app.** The website works a
  typed number's price out in the browser; the app holds no price rule, so it offers the
  server's 5, 10 and 15. Told to the founder.
- **"Time was added to this call."** stands where the website says "10 minutes added.": once
  the end has moved, the server's reading no longer names the request.
- **A customer with a bank dispute sees the server's sentence in place of the card choices,**
  before any press (the reading of "no try again"). The step refuses too.
- **One new package, `react-native-background-actions` 4.1.1.** Nothing installed gives a
  service of the microphone kind, and React Native stops an app's timers in the background
  unless such a task runs; the video kit keeps its connection alive on timers.
- **A person who refused the microphone gets no notice** (Android refuses a service of this
  kind without it), so their call runs only while the app is in front.
- **On an iPhone, "inactive" counts as not at the front** (control centre, a call banner): the
  camera goes off there too.
- The app's call page still says "paid from your membership" whatever the switch (`paidHow`,
  part 08's); left, it is part 13's.

**How it was tried:** `scripts/app-during-check.ts` (new, 59 checks: grades the app's way, a
mixed app and website call, more time on a free call, by card with a real hold at Stripe in test
mode, the bank refusing, an open bank dispute, a member's call with the switch on and off, "End
call now" while a request waits). `app-room-check`, `app-calls-check`, `extend-check`,
`refunds-check` and `member-calls-check` green. Lint, the type check and the unit tests pass
for the website and the app. The walk on the phones is written under "On the phones" below.

## Astra's first look at the code (28 November 2026): "not ready", six and five points

**Taken:**

- *The camera could come back on against the person's own press.* Someone presses "camera off"
  and locks the phone at once; the video kit still said "on" when the app left, so unlocking
  switched it on again. What is kept now is the person's own last choice (as for the
  microphone), not what the kit says at that instant (`whenAppMoves`, with tests).
- *A refusal could name a membership while memberships are off for the apps* ("your membership
  has no saved card any more", "your membership time no longer covers this"). Such a refusal
  now reaches the app as "That could not be asked. No time was added. Look at the choices
  again." (`refusalForApp`, with tests; `app-during-check` plays a real press).
- *The check script printed the start of an answer before testing it for a secret.* It prints
  the answer's field names now. And it checks that a paused person's note was really kept.

**Not taken, with the reasons:**

- *Switch the camera off when Android's notification shade is pulled over the call.* Android
  says "blur" for the app's own dialogs too (the question before "End call now"), so the camera
  would go off on the person's own press. The person is still holding the phone at the call;
  the rule is for another app in front and a locked phone, as the plan says.
- *A host on the phone can accept more time that a website customer pays from a membership's
  month, while memberships are off for the apps.* The switch is about what a member is offered
  and can start in the app. The host starts nothing of a membership: she answers a request in a
  call the app already lets her hold, and her question names no membership. Refusing would
  leave a host on the phone unable to say yes during a live call.
- *The app's step accepts a number of minutes the screen does not offer* (7, say). The server
  works the price out by its own rule whatever is sent, as it does for the website's "Other";
  a changed copy of the app can only ask for what its own person then pays.
- *After a failed reading, an old choice can be pressed a second time* (refused by the server);
  *"Decline" can succeed in the moment after "End call now"* (the request ends either way, and
  the same on the website); *a customer with a bank dispute whose month covers every choice
  still reads the website's sentence about a longer request*; *the check script's helper looks
  at every overdue request in its own database* (it runs alone in one). All harmless; left.

## On the phones (28 November 2026)

**Android test phone (the customer in the app, the host on the website in a browser, a free
test call):**

- The camera check says once why a notice will show, and the phone asks its own question about
  notices at "Join". Allowed.
- In the call: six buttons, with "Chat". The phone's own list of running things shows the
  call's service as "foreground", of the microphone kind, and its notice reads "In a call on
  Connect. Touch to go back to the call."
- The app sent to the background: on the website the customer's camera goes off within
  seconds and the sound stays on. The phone locked for 80 seconds: still in the call, sound on,
  connection "excellent". Touching the notice leads back to the call's screen, and the camera
  is on again.
- A camera the person switched off by hand stays off after leaving the app and coming back.
- "Leave" takes the notice down.
- The chat in both directions: a line written on the website shows in the app under the host's
  name; a line written in the app shows on the website under the customer's name. The
  keyboard pushes the writing box up. (The chat's panel let the buttons behind it show through;
  its background is solid now.)
- More time on a free call: in the last 90 seconds the app shows "Add time: +5 min, +10 min,
  +15 min. The host is asked right away." After "+5 min": "Asked for 5 more minutes. Waiting
  for Hana Host." The website shows the host "Cory Customer asks for 5 more minutes." with
  Accept and Decline; after Accept the app says "Time was added to this call." and its clock
  shows five minutes more. A call with no room after it shows the server's sentence instead of
  choices.
- The grades both people sent for these calls are in the database, the app's beside the
  website's.

**iPhone 18 Pro simulator (the same two-sided free call), on a fresh build with background
sound allowed:**

- No sentence about a notice on the camera check, and no question about notices (they are
  Android's).
- Six buttons. Their words were a size too large for an iPhone's width ("Microphon / e on");
  they are a size smaller now and fit on both phones.
- The chat in both directions, as on Android.
- The app sent to the home screen for 75 seconds: still in the call, sound on, connection
  "excellent"; back in the app the call's screen is as it was.
- More time: the choices, "Asked for 5 more minutes. Waiting for Hana Host.", the host's Accept
  on the website, "Time was added to this call." and five minutes more on the clock.
- Not to be judged here: the camera going off and coming back. The simulator has no camera at
  all (its picture is black from the start, and "camera on" does nothing in it). The rule that
  decides is one and the same for both phones and is proven on Android; a real iPhone is part
  20's.

Not tried on a phone here: more time paid by card and from a membership's month (the check
script plays both against Stripe's test mode), a phone call coming in, headphones, the
keyboard on a real iPhone over the chat.

## Astra's closing look (28 November 2026): "not ready", four points, all small and all taken

- *A camera press the phone refused while the app was away could be tried again on coming
  back.* The rule now reads the person's choice at the moment of coming back, not a copy kept
  when the app left (`whenAppMoves`, with a test).
- *"Nothing is held" could be untrue in one rare case* (a membership's card retired in the
  very moment of the hold). The neutral sentence says only what is certain: "That could not be
  asked. No time was added. Look at the choices again."
- *A lost answer could hide a request that did arrive:* the app kept "Cannot reach Connect"
  over the server's "Asked for 5 more minutes. Waiting for ...". A request that stands is said
  first now.
- *A slow chat send could wipe what the person had typed meanwhile.* Only the sent text is
  cleared.


## CodeRabbit (28 November 2026): four small remarks, two taken

- *Taken: "Join" pressed, then the camera check left while the phone asks about notices.* That
  press no longer joins anything (`mobile/src/room/lobby.tsx`).
- *Taken: a made-up price in "what the screen showed" could make the reading itself fail*, and
  the address then answered with an error instead of a refusal. Anything but a number is now no
  price at all, for the website and the app alike (`readShown`, with a test); the same for the
  number of minutes in the app's step.
- *Not taken: one more try for a batch of connection grades whose sending failed in the moment
  of leaving.* The website's call screen does the same, and a sending that just failed would
  most likely fail again.
- *Not taken: reading the clock once more after the choices are worked out.* It needs the
  database to take long exactly across the last moment for asking, and nobody is harmed beyond a
  refused press with the server's own sentence.


## After the merge: "Other" minutes in the app (28 November 2026)

The founder asked for it: in the app too, a customer can type his own number of minutes, as
under "Other" on the website, instead of only "+5 min", "+10 min" and "+15 min".

The server now sends, beside the quick choices, every whole number of minutes that can be asked
for right now, each with the same words, price and way of paying a quick choice has, and left
out by the same rule (`askFor` in `src/lib/app-door/more-time.ts`). The app holds no price rule,
as before: it looks the typed number up among these (`typedChoice`, with tests) and sends that
entry exactly as it sends a quick choice, to the same address, where the server checks it as it
always did. A number the server did not send cannot be asked: the app then shows the server's
sentence that names the numbers that can ("Enter a whole number of minutes from 5 to 40.").

**Asking opens 2 minutes before the end, not 1 minute 30 (the founder, 28 November 2026).** With
a number to type on a phone, 75 seconds from the first sight of the buttons to the last moment
for asking was tight. One number for the website and the app (`ASK_OPENS_SECONDS` in
`src/lib/extend/rules.ts`); the screens start asking the server for news half a minute before
that, as they did (`WATCH_SECONDS`, now 150). Asking still closes 15 seconds before the end and
the host can accept until 5 seconds before it. The refusal for asking too early says "the last
2 minutes", and the agreement draft says "normally from two minutes"
(`docs/legal/astra-drafts.md`). This replaces the founder's own earlier choice (plan 09,
decision 2).

**Tried (28 November 2026).** `app-during-check` (with a real ask of 7 typed minutes by card,
$9.33 held at Stripe's test mode), `app-room-check` and `extend-check` pass, with lint, the type
check and the unit tests. On the Android test phone, in a free call with the host on the
website: the choices and "Other" appeared just after 2:00 was left and not before; "3" typed
gave "Enter a whole number of minutes from 5 to 60." with "Ask" greyed out; "7" gave "+7 min";
"Ask", the host accepted on the website, and the clock gained 7 minutes ("Time was added to
this call."). On the iPhone simulator: the choices at 1:54, "12" typed gave "+12 min", "Ask"
gave "Asked for 12 more minutes. Waiting for Hana Host." and the keyboard went away. Not tried
on a phone: a typed number paid by card or from a membership's month (the check script plays
the card), and the number pad on a real iPhone.

**Astra's look at this change (28 November 2026): "ready with changes".** One point taken in
the code: a member with a bank dispute whose month covers the quick choices but not everything
that fits read "A longer request is paid by card" under numbers that stop at what the month
covers; the line under the choices is now the sentence for the dispute whenever any number was
left out because of it (with a test). Three check-script lines taken (the typed 7 must really
be among the numbers sent; asking is tried at exactly 2:01 and 2:00 left; a missing field is
reported, not thrown). Not taken: a membership in the check script with only 30 minutes left,
to play a typed number by card on a member's call (the unit tests play it).
