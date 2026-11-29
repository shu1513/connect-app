# Phone apps, part 09c: the connection check before a call

**Status:** built on 28 November 2026 (see "As built" at the end). Written 20 November 2026 by the builder alone. Part of plan 45. The
first draft left this feature out; the founder asked for every feature, and Astra's check
said it needs an owner. It is its own small part. Read again against the code on 27 November
2026, after pull request 123: `src/lib/connection/`, `src/components/connection-test.tsx` and
`/api/connection-test` have not changed since this was written, and nothing here had to
change. It is read once more on the day it is built.

## For the founder: what this is

Before a call, a person can check whether their connection is good enough, and is warned if
it is not. It never stops anyone from joining (your decision in plan 12).

## What is there today (read in the code)

`src/components/connection-test.tsx`, `src/lib/connection/` and `/api/connection-test`
(plan 12): on the call's page before joining, and on a page of its own. The server only
hands out a pass to a private test room. **The browser does the measuring and the judging
itself:** it sends a made-up moving picture for a few seconds, reads the reports that come
back from the other end (how long a round trip takes, how much is lost), and applies a plain
rule (`src/lib/connection/answer.ts`): *good* needs two complete, different reports; *weak*
for a bad figure or an interruption; *no connection* when the room cannot be reached; *not
measured* when there is too little to go on. No measurement is sent to the server. It can be
run again, and it stops when the person presses Join. Nothing is kept or shown after the
call. The address for the pass accepts only what the website's own page sent.

## Decisions (the builder's)

1. **First prove it can be done on a phone at all.** The website makes its picture with a
   tool browsers have; whether the phone's kit can send a made-up picture without the
   camera, and hands out the same reports, is not established. The first step of this part
   is that proof, on the Android test phone. If no made-up picture can be sent, the camera's
   picture is used instead (the person is about to give that permission for the call
   anyway), and the screen says so. If the reports cannot be read, the result is "not
   measured", never "good".
2. **The judging uses the website's own rule file, read by the app, not copied,** and happens
   on the phone, as it does in the browser. The pass for the test room comes from a twin of
   the address under the door.
3. **Where it is:** on the call's page before joining, as on the website, with "Check again";
   it stops when Join is pressed. And from the Account page, on its own.
4. **It only warns.** No button is taken away because of it.
5. **On mobile data** the check uses a few megabytes; the screen says so before it starts on
   a connection that is not Wi-Fi.

## How it is tried

- `connection-check` unchanged and green; the twin hands a pass to the app's signed-in person
  and refuses a stranger; the app's tests run the shared rule on made-up reports for each of
  the four answers.
- On the Android test phone, with pictures: a good result; a poor one, with the test phone's
  network made slow on purpose; "Check again"; Join pressed during a check.

## What cannot be tried here

A real mobile network; an iPhone.

## Keeping the 4.9%

No money.

## Astra's second check (20 November 2026): "not ready", now worked in

1. *The judging was put on the server; it happens in the browser, and nothing is sent.*
   Corrected throughout.
2. *Whether a phone can send a made-up picture and read the reports is not known.* Decision 1
   makes that the first step, with a fallback.

## As built (28 November 2026)

**Who built it.** A second Claude, started from the terminal on the founder's credits with a
written brief, wrote the first version in one run (19 minutes); the builder of this plan read
every change, ran the check scripts, walked both phones and made the changes named below.

**What was built,** decision by decision:

- *1, the proof:* a phone's video kit can make a picture from the camera or the screen and from
  nothing else, so **the check sends the camera's picture** for about 8 seconds, into the
  private test room whose pass cannot receive. The reports can be read on a phone: the
  Android test phone gave "no problems", "weak" and "could not reach" from real figures. `mobile/src/room/connection-run.ts`.
- *2:* the app reads the website's rule file as it is (`src/lib/connection/answer.ts`; the
  reading of one report moved into it from `run-test.ts`, so browser and phone read reports by
  one rule) and the sentences from one new words file (`src/lib/connection/words.ts`), which
  the website's box now reads too, word for word. The pass comes from the twin
  `/api/app/connection-test`, on the website's own `startTest`, so the limits are shared.
- *3:* on the screen with the camera check and "Join" (the app's page of a call has no "Join";
  that screen has), under "Join", so that "Join" never moves under a finger when the box
  changes height; and from the Account screen, on a screen of its own. It stops when "Join" is
  pressed, when the camera is switched off, and when the app leaves the front.
- *4:* it only warns; no button is touched.
- *5:* on anything that is not Wi-Fi (or when the phone cannot tell) the box says "This phone
  does not seem to be on Wi-Fi. On mobile data the check uses up to a few megabytes." before
  the person starts.

**Different from the plan, and why:**

- **The check never starts by itself in the app.** The website's starts by itself on a call's
  page, with a made-up picture. The first version did the same on Wi-Fi with the camera's
  picture; the builder of this plan took that out. A person's camera picture should not leave
  the phone without a press, and decision 1 says "the screen says so", which only means
  something before it happens. The box says what will be sent, and the person presses "Test
  your connection". *(The builder's choice; the founder can have it start by itself.)*
- **The two sentences that say what the camera is for name the check now** (the iPhone's own
  question, in `mobile/app.json`, and the app's sentence before Android asks). The privacy
  draft's line about the test got one sentence for the apps. All three are in
  `docs/for-the-lawyer.md`, point 28.
- **The button says "Test again",** the website's words, not "Check again".
- **Mirrored, not shared:** the test's four numbers (8 seconds, 25 seconds, 15 pictures a
  second, 1.2 megabits) and the "could not reach" rule live in browser-only code on the
  website, so the app has its own copy, each with a comment that names the other.
- **The words are in the app, not sent by the server** (they come from the shared words file):
  changing a sentence needs a new version of the app.

**Checks.** `app-connection-check` is new (21 checks: who is refused, what the pass can do,
the limits shared with the website's address, no secret printed); `connection-check` and
`app-room-check` unchanged in what they prove. Lint, the type check and the unit tests pass
for the website and the app.

## On the phones (28 November 2026)

**Android test phone,** from the Account screen and from a call's camera check: "No connection
problems found."; "Your connection is weak."; with the phone's network switched off, "This
device could not reach the video service."; the sentence about mobile data with Wi-Fi off.
("We could not measure your connection" was seen on the iPhone simulator, below.) Switching the camera
off in the middle of a check stops it and the box is back at the start; "Join" pressed in the
middle of a check ends the check and enters the call with a working camera; after two checks
the preview still moves.

**One finding to carry to part 20.** On the test phone about half the checks said "weak" on a
connection the video service itself graded "excellent" in most real calls there. The figures
show why: the simulated phone's network loses a burst of packets every now and then (seen in
the middle of a 24-second run too, and as an occasional "poor" in real calls), and one burst in
eight seconds lifts the average over the website's limit of 3%. That is the shared rule
working as written on a network that really stumbles; whether a real phone on real Wi-Fi gets
"weak" too often can only be seen on real phones. The limits are "starting values" in one file
for both.

**iPhone simulator:** the button on the Account screen, the screen, and a check. The simulator
has no camera, so nothing could be measured, and the answer was the one meant for that: "We
could not measure your connection on this device. That is not a sign of a problem." A real
measurement on an iPhone is part 20's.

Not tried: a real mobile network; a real iPhone; the iPhone's changed camera sentence on
screen (it shows only the first time the phone asks, in a new build).

## Astra's look at the code (28 November 2026): "not ready", four and six points

Taken:

- *A failed "Join" hid the check for the rest of that visit.* When a try at joining ends with
  the camera check still on the screen ("Cannot reach Connect"), the check's box is there
  again, at its start. Tried on the Android phone, with the phone cut off from the website.
- *A check that was still opening the camera could start after the app had been away.* On the
  check's own screen: "Test your connection" pressed, the app left before the camera was open,
  and came back. That press is dropped now; nothing is sent without a new one. (Read in the
  code, not played on a phone: the camera opens too fast there to get in between.)
- *Three lines of the check script were weaker than their labels:* the pass's last moment must
  be a real time in the coming minute, the website's pass must give the same rights with the
  same values, and a refusal for "too soon" must carry a sentence.

Not taken, with the reason:

- *"Could not reach the video service" when Connect itself took most of the 25 seconds to hand
  out the pass.* The app draws the line where the website's test draws it: a video service
  that was asked and did not answer inside the limit is "could not reach", which is the true
  answer on a network that silently swallows video. The case needs Connect's own server to be
  14 seconds slow.
- *The check script does not prove that the app it talks to uses the same database.* None of
  its seven siblings does, except the door's own; it refuses any database not named "_check".
- *The mobile-data sentence is missing for the instant before the phone has said what it is
  connected by;* a credential inside a pass's hidden part; the secret test running after the
  lines are printed. Small, and the same in the sibling scripts.

## CodeRabbit (28 November 2026): two remarks, both taken

- *The sending ended only when a reading came back.* If the phone's reports had hung, the
  camera's picture would have gone on being sent until the 25-second limit. The sending now
  ends by a clock of its own after 8 seconds, whatever the readings do. Timed on the Android
  phone: 8.4 seconds from connected to disconnected.
- *The sentence about mobile data could be missed in the instant before the phone has said what
  it is connected by* (Astra had the same point). The way to start a check is now shown only
  once the phone has said, so that sentence is always there first; nothing flashes on a phone
  that is on Wi-Fi.
