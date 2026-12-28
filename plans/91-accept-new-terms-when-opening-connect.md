# Plan 91: a new Host Agreement is accepted when she opens Connect, and finished things leave the Hosting page

Asked by the founder on 6 December 2026, looking at the Hosting page of the test host:

- "once a task is done, it shouldn't be continuously shown right?" about the heading "Confirm
  who you are" with the green line "Done. Your identity is confirmed."
- About the three boxes "A new version of the Host Agreement takes effect on ...": "I don't
  think that is the right place. they clutter. shouldn't we just have them sign it when they
  log in and never see it again? like how Uber does it".

The founder said yes to building it as described below.

## What was there before

- The website's Hosting page always showed the section "Confirm who you are": before the check
  with a link to start it, after the check with the green line, for ever. The phone app never
  did: its "Getting started" card goes away when every step is done.
- Every version of the Host Agreement whose day had not come was announced in a box on the
  Hosting page (website) and a card on the Hosting screen (app), until its day. The last step
  of signing up did the same for the documents everyone accepts.
- On its day a new Host Agreement was asked for in a box with a tick on the Hosting page
  (plan 46, decision 8). A host who never opened that page was never asked.
- A new version of the three general documents already works the way the founder asks: the
  person is sent to one screen, "We have updated our terms", the next time they use Connect,
  on the website and in the app, and never sees it again after pressing its button (plan 46,
  decisions 4 and 5).

## What is built

1. **The section "Confirm who you are" is shown only until the check is passed.** Its link in
   the row "On this page" goes with it. If she ever has to do the check again, the section is
   back by itself. "Your account" still says "Your ID: Confirmed."
2. **No announcements on the pages.** The boxes about a coming version are gone from the
   Hosting page, the Hosting screen of the app, and the last step of signing up (website and
   app). The email that was sent ahead of a new version stayed at first and is gone since
   24 December 2026 (the founder: "No email at all"; plans/46-agreements-live.md, "No email about a coming
   version"). The
   document's own page still says, on the version in effect, that a new one is coming
   (`src/legal/document-page.tsx`): that is where a person who looks for it finds it.
3. **A new version of the Host Agreement is asked for on the screen that already asks for new
   terms.** From the version's day, a host who accepted an earlier version sees that one
   screen the next time she opens Connect, on any page of the website or in the app:
   "We have updated the Host Agreement", a link to the exact version, and one button, "Accept
   the new version". No tick, and no "18 or older" again. After pressing she lands where she
   was going and is not asked again until a later version starts. If the general terms have a
   new version on the same day, it is still one screen and one button for all of them.
4. **Several versions piled up are one screen.** Only the version in effect is asked for; it
   holds everything of the ones before it.
5. **One yes counts everywhere.** It is saved on the server beside her account (one line in
   `agreement_acceptances`, occasion `host_new_version`), so accepting on the website also
   settles the app, and the other way round.
6. *(Gone since 24 December 2026: no email is sent about a coming version at all, the founder's decision;
   plans/46-agreements-live.md, "No email about a coming version".)* **The email ahead of a new Host Agreement says the new place:** "From (day) we ask you to
   accept the new version the next time you use Connect."

## How

- `owesNewHostAgreement` (`src/legal/accept.ts`): she has a host profile, has accepted some
  version of the Host Agreement, and not the one in effect. It is read in the same one
  question to the database that already reads who is signed in (`src/lib/session.ts`), so the
  gate still costs one read. `welcomed` now means "nothing to accept": the general documents
  and, for such a host, the Host Agreement. Everything that already sends a person to the
  welcome step (the website's pages, the app's door) follows by itself.
- The welcome step (`src/lib/welcome.ts`, the website's page, the app's address and screen)
  shows and accepts what this person owes: the general documents, the Host Agreement, or both.
  Its words come from one function for the website and the app.
- `acceptGeneralAgreements` writes both kinds in one database step, judged with the person's
  line locked, as before.

## Choices that are mine (each can be changed)

- **A host who has no line for the Host Agreement at all is not stopped at the screen.** She
  is still asked in the box on her Hosting page, as plan 46 decided. No real host is in that
  state (nobody can apply without accepting); the hosts that about forty check scripts make
  directly are, and a lock for them would stop every one of those scripts.
- **The box on the Hosting page stays** for what it still asks: "business or private", the
  Identity Check Notice of a host who passed the check under an earlier one, and the case
  above.
- **No tick for a new version.** The founder asked for one button, as Uber does it. The first
  acceptance, when applying to host, keeps its tick.
- **The screen does not say what changed.** It links to the new version; the notice on the
  document's page says what changes (the email that said it is gone since 24 December 2026). With several versions piled up, one version's summary would mislead.
- **The announcements at sign-up went too.** A person who signs up a day before a new version
  accepts today's version and is asked on its day (the email about the coming one, sent in the same
  step until 24 December 2026, is gone).
- **The app's answers keep their place for announcements (`coming`), always empty,** because a
  copy of the app that is already installed checks that the place is there.

## What this changes in earlier plans

- Plan 46, decision 5 ("a new Host Agreement never sends anyone back to the welcome step") and
  decision 8 ("existing hosts are asked on their Hosting page, and are not locked out") no
  longer hold for a host who accepted an earlier version.
- Plan 45, part 09a, decision 7 (the app's last step of signing up says what is coming) is
  taken back.

## Astra's reading (commit a617279d), and what was taken

Astra (the Codex helper, effort high; it named itself "Codex (GPT-6)") found no way past the
screen without the line being written, and no line for a version that was not shown. Four
points:

1. *Taken.* The picture of a report (`/api/report/[reference]/picture`) was served to staff who
   still had terms to accept, while staff's pages send them to accept first. It now refuses
   them too.
2. *Taken.* A signed-in person with terms to accept is read as a guest on a host's public
   page, so a hidden page she may open as a member looked like "Not found". She is now sent to
   the welcome step and comes back to the page; for every handle that cannot be shown, so
   nothing is given away. A page that is open to everyone is still shown to her as to a guest.
3. *Not taken.* A host who opened the step when only the Host Agreement was owed, and presses
   its button after midnight on a day the general terms change too, is told "Please tick the
   box to continue" although her screen had no box. The screen she is shown next has the box
   and works; nothing wrong is written. Putting it right would change what a step with nothing
   sent is told, which the door's check script pins.
4. *Taken.* The lawyer's point and a comment said the email was the only announcement left. The
   document's own page still says that a new version is coming; both now say so.

## Astra's second reading (the whole pull request, 2a537b3b), and what was taken

1. *Taken (its one "must fix").* A new version takes effect at midnight UTC, which can be in
   the middle of a call. "End call now" was then refused for a host who owed the new Host
   Agreement (and, before this plan already, for anyone when the general terms changed). It is
   now answered for anyone signed in with a confirmed, open account, on the website and in the
   app; whose call it is is checked as always.
2. *Taken.* The redirect from a host page to the welcome step keeps `length` and `mlength`.
   *Not taken:* the Report page's way back after the step (not part of this change).
3. *Taken.* The app's address for a host page answers "accept first" where the website
   redirects, for every handle that cannot be shown.
4. *Not taken.* The Hosting page's box for a new Identity Check Notice still names the Host
   Agreement beside it. It did before this plan; a second yes writes nothing.
5. *Taken.* The check of both kinds at once takes one general line away first, so the press
   must write it.
6. *Taken.* The app's sentence for "accept first" no longer speaks of 18 or older; a phrase in
   the record corrected.

## CodeRabbit's reading (pull request 302, commit 331c6fe8), decided by Claude

Two points, both taken. Claude, who built this change, decided and made the fixes (the founder,
6 December 2026: "you decide").

1. *Taken.* In the app, "End call now" worked for a host who owed new terms, but the screen
   after it (Report, Block or Neither), blocking and the report form still answered "Please
   accept the current terms to carry on." So she could end the call and then not report or
   block. The rule now sits in the door itself (`src/lib/app-door/gate.ts`): every safety
   address for a member (ending a call, the call's live state, the screen after it, blocking,
   the report form and sending a report, blocking from a saved report) is answered for someone
   who still has terms to accept. The sign-in, a confirmed email address and whose call it is
   are checked as always. The special case that the second reading had put into one address is
   gone. The report form and sending a report are let through for a report about a call only;
   a report about a profile, a request or a message still waits until the terms are accepted
   (found by the automatic safety check of the commit: without this, an account that never
   accepted any terms could have sent reports about host profiles through the app's address).
   On the website nothing changed: after "End call now" she is shown the one screen,
   presses its button, and lands on the three choices.
2. *Taken.* The tick "18 or older" was judged from what the person owed when the request came
   in, before her line was locked. It is now judged in the writing itself
   (`acceptGeneralAgreements`), with the line locked: owed general documents without the tick
   answer "Please tick the box" and nothing is written; a host who only owes a new Host
   Agreement is not asked for it.

**Known, left as it is:** apart from "End call now" and, in the app, the steps after it, a
person who is in a call at the midnight a new version of something they accepted takes effect
is sent to the welcome step by the next thing they press. One press, and they are back. This
was so for the general terms before this plan.

*(28 December 2026, plan 184: it was worse than "the next thing they press". The app's screens were swapped away
when it came back to the front, and on the website the call's screen could no longer read its call. Both are put
right in `plans/184-a-call-is-not-interrupted.md`.)*

## What is not built, and why (kept up to date)

- Nothing is left out on purpose.
- Not tried on a real phone: the app's screen was read and its rules are tested, and the
  server's side is tried by `scripts/agreements-check.ts` and `scripts/app-door-check.ts`.
