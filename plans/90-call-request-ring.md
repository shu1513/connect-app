# Plan 90: a request for a call now rings until it is answered

**Status:** built, 6 December 2026, website and phone apps. It follows plan 89
(`plans/89-available-now-everywhere.md`).

## For the founder: what this is

Anna is a host and has slid "Available now" on. Ben asks her for a call right now. Until
today Anna heard one short sound, under a second, and then nothing. If she had looked away
for a moment she could miss it, and she only has 2 minutes.

Now it **rings**: a soft two-note chime, a pause, the chime again, until Anna answers, puts
the box aside, or the time is up. Then it stops at once.

## The founder's words (6 December 2026)

> you said that you made a sound when customer calls the online now host, is the sound
> similar or is the phone ring? or some kind of sound people are more used to when being
> called?

> is a ring like a real call a better sound alert? what do you and astra think

Both the builder and Astra answered yes. The founder: "Yes, build it".

## Decisions

1. **It rings until she answers (the founder's).** The ring goes on while someone is asking
   whom she has not answered and not put aside. It stops at once when she presses Accept,
   Decline, Decline and block, "Not now" (in the apps: "Later"), and when the request is gone
   because its time is up.

2. **A sound of Connect's own, not a phone's ringtone (Astra's point, the builder agrees).**
   A phone's ringtone would make a request feel like a call she is expected to pick up. The
   chime says "someone is asking" and leaves her free to decline. On the website it is the
   soft two-note chime plan 89 already played once, now every 3 seconds.

3. **It rings in one place only: the place that keeps her available (the builder's).** With
   two Connect tabs open, the tab she slid it on in rings; the other shows the box and is
   silent. If her phone keeps her available, the phone rings and a browser tab is silent.
   Otherwise two tabs would ring over each other.

4. **"Not now" counts in every tab (the builder's).** If the ringing tab is not the one she
   is looking at, "Not now" in the tab in front must still stop the ring. So the tabs of one
   browser tell each other who has been put aside, and "Call request (1)" brings the box
   back in all of them.

5. **A browser plays no sound on a page she has not clicked on (not ours to change).**
   Sliding "Available now" on is a click, so normally the ring works. The one case without
   it: she loads the page anew and the tab slides on again by itself (plan 89, decision 5).
   The ring then starts with her first click or key press on the page; the box and the tab's
   title show in any case.

6. **In the phone apps (the builder's).** The phone that keeps her available vibrates and
   plays its plain notification sound every 4 seconds, where it did both once. "Later" stops
   it. Connect's own chime in the apps comes with the next build of the apps (see "What is
   not built"). A phone that only shows a period kept by a browser tab is now silent: the
   tab rings.

7. **Quiet from her press on Accept or Decline, and when Connect no longer says the person
   is asking (Astra's points, then CodeRabbit's).** While her answer is on its way nothing
   rings. And on the website it only rings for people Connect has named in the last 15
   seconds: Connect takes a request off its list when its time is up or it was answered
   somewhere else, and with no connection there is no fresh list, so the ring stops within
   15 seconds. In the apps the ring goes with the box: a phone that cannot reach Connect
   shows no box (as before), and does not ring.

## What gets built

- **Website** (`src/components/now-keeper.tsx`): the ring in place of the single sound, in
  the tab that keeps her on, while the box is open. The sound is prepared at the press on the
  slide, which is what a browser asks for. The tabs share who has been put aside. One
  sentence changes: "Not now" is said to stop the ringing.
- **Phone apps** (`mobile/src/lib/now.tsx`, `mobile/src/requests/now-box.tsx`): who has been
  put aside with "Later" moves to the one place above all screens, so the ring can go by it;
  the vibration and the sound repeat while this phone keeps her available and someone is
  asking who is not put aside.

## How it was tried (6 December 2026)

- Unit tests, type check and style check, website and phone app: all pass.
- By hand in a browser as the test host, **with pretended answers from the server inside the
  page**. The test host could not be slid on for real: another piece of work had left a test
  call for that host running until 17:50 in the shared test data, and it is not ours to
  remove. What makes the chime was counted, since the sound cannot be heard from where the
  build runs:
  - with the box up, two notes every 3 seconds;
  - "Not now" and the Escape key: no note in the next 7 seconds; "Call request (1)": the
    notes come again; "Decline": none after it;
  - a second tab that only shows the period plays no note; "Not now" there closes the box in
    the first tab and stops its notes; "Call request (1)" there brings both back;
  - with the connection cut, the notes stop when the time to answer is up, with the box
    still on the screen;
  - while a slow answer to "Decline" is on its way (7 seconds), no note;
  - after the last changes (CodeRabbit's review, below): a request whose time is up by the
    computer's clock still rings while the server lists it; when the looks for the list get
    no answer (the signs of life still do), the notes stop within 15 seconds, each look is
    given up after 10 seconds, and the notes come back when a look is answered again; with
    the connection cut, the notes stop within 15 seconds, the box still on the screen;
  - someone put aside in another tab, then "Not now" here for someone else: when the server
    lists both, the box stays away, no note, and the button says "Call request (2)".

**Not tried:**

- **With a real request from the server**, for the reason above. The ring only goes by what
  the page already knows (who is asking, who is put aside, whether this tab keeps her on),
  and plan 89 tried those with real requests.
- **By ear**, anywhere. Someone has to listen to it once, on the website and on a phone.
- **The phone apps on a phone or the simulator.** The same test call stands in the way of
  sliding it on there, and a simulator neither vibrates nor can be heard. The phone part is
  covered by the type check, the style check and the unit tests only.
- **Safari.** The try was in the app's own browser pane (Chrome's engine).

## Astra's check of the code (6 December 2026, gpt-6.2-astra, effort high)

Six points. Five were taken:

- **The ring could outlive the request** when the connection was lost. Now nothing rings
  after the last moment the request can be answered (decision 7).
- **It rang on while her answer was on its way.** Now it is quiet from her press.
- **A phone that only shows a period kept by a browser tab still buzzed and sounded once.**
  Now only the place that keeps her available makes any sound.
- **Safari can cut the sound off when she looks away from the tab.** Any press of hers on
  the page now wakes it again, also a finger's tap.
- **"Not now" in a tab whose list was a moment old could bring back the ring** for someone
  she had put aside in another tab. The tabs now tell each other whom she put aside, not
  their whole list.

Not taken:

- **In the app, a sound that was being prepared at the very moment she pressed "Later"**
  can still play, once. One short sound at worst; stopping it would need a new handle
  through the code that makes notifications.

## The builder's own read, in CodeRabbit's place (6 December 2026)

CodeRabbit's first answer on pull request 295 was that its review limit was reached. The
builder read the whole change once more and found one point:

- **A computer whose clock runs fast.** The stop "when the time is up" went by the clock of
  her computer. If that clock is 2 minutes fast, every request looks over the moment it
  arrives, and nothing would ring. The first fix still asked her computer's clock; the one
  that stayed came with CodeRabbit's review (next section): her clock is not asked at all.

## CodeRabbit's review (6 December 2026)

Its second try went through. Four points, all small. Three were taken:

- **A slow clock and no connection: the ring could go on for minutes.** Taken, in a simpler
  form than proposed: the website rings only for people Connect has named in the last 15
  seconds (decision 7). No clock of her computer is compared with the server's any more.
- **A request answered somewhere else could ring on if the look for the list never came
  back.** The same rule covers it. And a look that gets no answer is now given up after 10
  seconds, so the next look can go out. (CodeRabbit also wrote that the list is only looked
  at when she comes back to the tab. That is not so: it is looked at every 3 seconds.)
- **"Not now" replaced whom she had put aside in another tab.** Now it adds to them.

Not taken:

- **In the apps, keep ringing while the phone cannot reach Connect.** A phone that cannot
  reach Connect shows nothing from before as standing, so the box is gone (a rule from the
  first build of the apps, plan 45). A ring with no box to answer in would be worse. The
  comment in the code and decision 7 now say so plainly.

## What is not built, and why

- **Connect's own chime in the phone apps.** Nothing in today's build of the apps can play a
  sound and stop it at will; the only sound it can make is a notification's. The one file
  it carries (`call_now.wav`, 29 seconds, for a phone in a pocket) cannot be cut short on an
  iPhone, so it would ring on into the call. A short file of the chime, or a player, has to
  be put into the build. It was looked at for a way to do it now: there is none without a
  new build of both apps. To be done with the next build.
- **A ring in a tab that slid on by itself after a reload, before she has clicked.** See
  decision 5.
- **The seconds shown in the box go by her computer's clock** (as since plan 89). On a
  computer whose clock is wrong they are wrong by as much; what she can still answer is
  the server's to say. To show them by the server's clock, the server has to send its own
  time with the list, as it does for the apps. Not part of the ring; left as it is.
