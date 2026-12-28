# Plan 184: a call is not interrupted by "accept the new terms" or "update the app"

Built on 28 December 2026, for the website and the phone apps.

## Where this comes from

Plan 182, part 14, made new versions of the Payment Terms and the Host Agreement ready to go online. The two
reviews of that part (Astra's points 1, 2 and 6, and CodeRabbit) found an older gap, there since plan 91: a
person who is in a call at the moment new versions start can be taken out of it by the question to accept them.
The same goes for "please update the app". Plan 182 wrote it down under "Not built in part 14" with the advice
"put new versions online at a quiet hour". This plan closes it.

No rule changes about who has to accept, or who has to update. Only the moment changes: the question waits until
the person has left the call and its screens.

## An example

Hana hosts a call with Sam from 11:50 PM to 12:20 AM. At midnight a new Host Agreement starts. Before this plan,
Hana's call screen was replaced by "We have updated our terms" a few seconds after midnight, while Sam sat alone
in the call and her connected time went on counting. Now Hana stays in the call. When it ends she sees the step
that asks, presses its button once, and lands on the call's own page with the stars, "Report" and "Block".

## What was found, each tried before anything was changed

1. **Phone app: true.** Whenever the app comes back to the front it asks the server its opening question
   (`mobile/src/lib/opening.tsx`). If the answer says "terms to accept" or "this copy is too old", the root layout
   swaps every screen away (`mobile/src/app/_layout.tsx`), the call included, although the server still answers a
   call's own addresses for her (`src/lib/app-door/gate.ts`, `safety`). **One more way in, not in the reviews:** a
   host's app also asks about "Available now" by itself, on every screen (`mobile/src/lib/now.tsx`); when that is
   refused it puts the opening question, with the same end.
2. **Website, the call's live address: true.** `/api/calls/[id]/live` answered 401 to someone with terms to
   accept. The call screen then got no answer when the clock reached the end, waited half a minute, and showed
   "This call has ended", also when the server had moved the end (a call now that is paid for afterwards moves it
   all the time).
3. **Website, the card step: true, but only in sentences.** `/api/bookings/[id]/card-saved` said "Please sign in."
   to someone who was signed in. So did joining a call and asking for more time.
4. **Website, found while looking, and the worst of them.** The frame around every page looks every 15 seconds
   for people asking a host for a call (`src/components/now-keeper.tsx`). Told "please sign in", it draws the page
   anew, and for a host with terms to accept that is the terms' page. A host who came to her call from her home
   page was out of it within 16 seconds (tried in a hidden Chrome, see below).
5. **Both: the notes about the connection stopped.** The call's screen sends them in the background; they are the
   record a connection refund is judged by. They were turned away from the moment the terms changed.

## What was built

**Phone apps.**

- While one of a call's own screens is in front, an answer of the opening question that says "terms to accept" or
  "this copy is too old" waits, and nothing about the app changes. The screens are: the call (`room/[id]`), the
  screen after it (`results`), the three choices (`ended`), and a report about a call (`report`).
- When the last of those screens is left, the question that waited is put again, and its answer counts. So the
  question comes at the next thing she does.
- A question the call's screen puts itself, because the server refused it, never waits. Someone who opens the
  room with terms to accept is led to the step at once, as before.
- Every other answer counts at once in a call too: signed out somewhere else, or somebody else signed in.
- The rule is `waitsForCall` and the count is `callHold`, both in `mobile/src/lib/opening-rules.ts` and tested
  there. A screen says it is one of them with `useCallScreen()` (`mobile/src/lib/opening.tsx`).
- The app's address for the connection notes is a safety address now, like the call's live state.

**Website.**

- `/api/calls/[id]/live` and `/api/calls/[id]/quality` answer someone who is signed in with a confirmed, open
  account, also with terms to accept (`src/lib/call-page/in-call-user.ts`, `userInCall`). "End call now" already
  did, since plan 91; it uses the same few lines now. Whose call it is is checked as always.
- The frame does not draw the page anew while this tab is connected to a call (`src/lib/call-page/in-call-now.ts`,
  set by the call's screen, read by `now-keeper.tsx`). Before she has joined, it still does, which is how she gets
  to accept before a call.
- An address that turns someone away says why: "Please accept the current terms to carry on." to someone who is
  signed in and has terms to accept, "Please sign in." only to someone who is not (`turnedAwaySaid`). Used by the
  card step, joining a call, asking for more time and answering such a request. Both sentences existed, in every
  language; no new text.

## The tests and the real checks

- Unit tests: `mobile/src/lib/opening-rules.test.ts` (the hold: what waits, what does not, the question put again,
  one call screen taking another's place); `src/app/api/calls/[id]/live/route.test.ts` (owes terms during a call;
  nobody, a closed account, an unconfirmed address; somebody else's call); `src/lib/call-page/in-call-user.test.ts`.
- `scripts/end-now-check.ts`, part 5: with the customer's terms made older in the middle of a running call, his
  pages lead to the step that asks, the live address answers, the notes get past the door, somebody else's call
  stays shut, and joining, more time and the card step say "Please accept the current terms to carry on."
- `scripts/app-door-check.ts`: the app's notes address is not stopped at the door for someone with terms to
  accept; joining a call still is.
- **New: `scripts/call-stays-browser-check.ts`.** A hidden Chrome with a stand-in camera and microphone, as a host
  who can use "Available now". Before she joins, terms to accept bring the step by itself. In the call, half a
  minute later, the frame has been told "please sign in", the page is still the call's and she is still
  connected. "End call now" works, and the next page is the step, which leads on to the call's own page.
  With the fix switched off for one run, the two middle checks fail: she is on the terms' page.
- All three were run on 28 December 2026 against a private database (`influencer_app_p184_check`) and passed.

## What is not built, and why (kept up to date)

- **Not tried on a phone.** The app's rules are tested and the server's side is tried by the check scripts, but
  nobody held a phone through a version change. The small piece between them (`useCallScreen`, about ten lines)
  is only read. It is worth one look on the test phone before new versions next go online.
- **Coming back into a call after the connection dropped still asks for the terms first,** on the website and in
  the app. Joining a call starts something, and the rule "accept before you join" stays. The sentence now says
  so. In the app she is led to the step at once and comes back to the call from her home screen.
- **More time during a call waits for the terms too.** A customer with terms to accept cannot ask for more time,
  and a host with terms to accept cannot answer such a request (accept or decline): each is told "Please accept
  the current terms to carry on." Adding time is a new payment, so it stays behind the terms.
- **On the website, the page after the call comes one press later.** After "End call now", or when the time runs
  out, the next page is the step that asks; its button leads on to the call's page with "Report" and "Block".
  That is as plan 91 left it ("One press, and they are back"). In the app those screens come first, because the
  app has safety addresses for them.
- **The card step itself still waits for the terms** (point 3). Someone who sends a request in the seconds before
  midnight and whose card is confirmed in the seconds after is told to accept first; once he has, the request's
  page finishes the card step by itself. Letting the step through would let a request reach a host from someone
  who has not accepted the terms in effect.
- **A host's note typed during a call** is saved by the page as she types. With terms to accept, that save is
  refused like every other press. Not looked at further: it is her own press, and the call goes on.
- **Translations**: none needed, no new sentence.

## Found on the way, not part of this plan

- `scripts/app-door-check.ts` fails two older checks on main ("the step has exactly the parts the app knows"):
  the welcome step's answer has a part `whole` that the script's list does not know. The script fell behind an
  earlier change.
- `npm ci` with npm 11.21 refuses the lock file ("does not satisfy"); npm 11.6, which the automatic checks use,
  installs it.
