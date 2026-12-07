# Plan 90: a request for a call now rings until it is answered

**Status:** being built, 6 December 2026. It follows plan 89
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
   not built").

## What gets built

- **Website** (`src/components/now-keeper.tsx`): the ring in place of the single sound, in
  the tab that keeps her on, while the box is open. The sound is prepared at the press on the
  slide, which is what a browser asks for. The tabs share who has been put aside. One
  sentence changes: "Not now" is said to stop the ringing.
- **Phone apps** (`mobile/src/lib/now.tsx`, `mobile/src/requests/now-box.tsx`): who has been
  put aside with "Later" moves to the one place above all screens, so the ring can go by it;
  the vibration and the sound repeat while this phone keeps her available and someone is
  asking who is not put aside.

## What is not built, and why

- **Connect's own chime in the phone apps.** Nothing in today's build of the apps can play a
  sound and stop it at will; the only sound it can make is a notification's. The one file
  it carries (`call_now.wav`, 29 seconds, for a phone in a pocket) cannot be cut short on an
  iPhone, so it would ring on into the call. A short file of the chime, or a player, has to
  be put into the build. It was looked at for a way to do it now: there is none without a
  new build of both apps. To be done with the next build.
- **A ring in a tab that slid on by itself after a reload, before she has clicked.** See
  decision 5.
