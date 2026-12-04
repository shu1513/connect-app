# Plan 82: a host's page goes live before the ID check; the check comes before her first call

**Status:** Built. Part 1 (the rules on the server, the website and the words) was merged with
pull request 258 on 4 December 2026; part 2 (the phone apps' screens) followed the same day.
Written 4 December 2026 by the builder (Fable), from the code as it was on `main` after pull
request 250 and from what the founder said that day. Nothing changes in the database's tables.

## For the founder: what this is

Today Ana, a new host, fills in her profile, and then her page stays hidden until she has done
two things: the ID check at Stripe (a photo of her ID and a selfie) and proving one Instagram,
TikTok or YouTube account. Many people stop at the ID check, because nobody has asked them
for a call yet and the check feels like a lot for nothing.

From now on Ana's page goes live as soon as she has proven one social account. She sets her
hours, shares her link, and people can ask her for a call. The ID check comes at the moment it
matters: **before she can say yes to a call.** When Ben asks her for a call, her request list
says "Confirm who you are to accept this request", with a button that starts the check. Once
she has passed, she presses Accept as usual.

Nobody is ever on a call with a host who has not passed the check, and no host is ever paid
before she has passed it. That part is the same as today.

Some things cannot wait for the check at the moment of "Accept". Ana cannot use them until she
has passed the check. Each is shown greyed out, with the line "Confirm who you are to use
this" and a button that starts the check:

- **"Available now"**: she still presses Accept, but she has two minutes to answer, which is
  too short for an ID check.
- **A membership**: a member books a time and it is fixed at once, and a member pays every
  month without any yes from her.
- **A time kept for one person**, and **"Propose another time"**: the person books it and it
  is fixed at once.

## What the founder decided (4 December 2026)

1. **A host's page may go live before the ID check. The check is needed before she accepts a
   call.** The founder's reason: fewer people give up on becoming a host.
2. **"Available now" is only for hosts who have passed the check.** A host who has not passed
   sees it greyed out (not hidden), with a line that says why and a button to start the check.

The founder was told of the one real cost and went on: Mia, who is 16 and ticks "I am 18 or
older", today never gets a public page. With this plan her page, photo and name are public,
and adults can send her requests, until she tries to accept one and the check pauses her
account. She is never on a call. It is in the lawyer's file.

## The builder's choices (the founder can change any of them)

- A. **A proven social account is still needed before the page goes live.** It is what stops
  a fake page for a famous person. So "live" now needs one thing, not two.
- B. **Memberships, a time kept for one person, and "Propose another time" need the check
  too**, greyed in the same way. The founder was told this in one sentence and answered "ok
  you can grey it"; the builder read that as covering these as well.
- C. **The customer is told nothing new.** Ben asks as usual and nothing is charged. If Ana
  does not pass the check in time, his request runs out exactly as an unanswered request
  does today, with the same message. If her check gives an age under 18, her account is
  paused, and a pause ends her waiting requests at once: Ben gets the usual "declined" email.
- D. **Ana is told at the moment it matters.** The email and the notice about a new request
  say, for a host who has not passed: "Confirm who you are to accept it." Her Hosting page
  keeps "Confirm who you are" in the "Getting started" list, with the note that she can do it
  now so that she can accept her first request right away.
- E. **While Stripe is still looking at her check** (usually a minute or two) she cannot
  accept yet. The line then says that the result is on its way, not "start the check".
- F. **A host who has used all three tries** sees "write to us", as today. Nothing new.
- G. **A result of "under 18" pauses the account at once, as today, and now also takes her
  page down.** A paused account's page is otherwise still shown, and before this plan an
  under-18 person never had a page. So the pause sets her page back to "not live" in the
  same step. (Found by Astra's check of this plan.)
- H. **Staff's "Approve" button still needs a passed check.** It is for the rare case: a page
  that staff suspended or declined, or one that is stuck. A page comes back that way only for
  a host who has passed.
- I. **The home page's sentence** "Every host's ID is checked." becomes "Every host confirms
  their ID before a call." The old one would no longer be true.
- J. **Three legal texts get a new draft version**, because each says today that every host
  has passed the check before her page is shown: the Terms of Service (4.4), the Identity
  Check Notice (section 1) and the Host Agreement (2.1). The new words: a page may be shown
  before the check; every host has passed it before she takes a call, and before she can
  switch on "available now", offer a membership or keep a time for someone. Nothing else in
  them changes. All documents are still drafts.
- K. **Pages that are waiting today are not touched by a database change.** There are no real
  hosts yet. A waiting page with a proven account goes live the next time one of its steps is
  asked about (an account confirmed, a pause lifted).
- L. **Starting a project needs the check too.** Projects are switched off and hidden (plan
  69), but staff can switch them on, and a project takes money with no call. So the one step
  that starts a project refuses a host who has not passed. No screen changes for it.

## Part 1: the server, the website, the words

### The rule, in one place

One question, `hostMayTakeCalls(hostId)`, in `src/lib/safety/identity.ts`: has this person
passed the check (`identityState(...).passed`: a verified check by an adult that staff have
not set aside)? Every place below asks it on the server, inside its own database step where
it has one. The screens only draw what the server would answer anyway.

### What changes on the server

1. **The page goes live** (`approveIfReadyIn`, `src/lib/profiles/profiles.ts`): the line that
   needs a passed check goes. Still needed: a page that is "pending", one account that counts,
   an account neither paused nor closed. `saveAdultResult` keeps calling it (harmless).
   And the other way round: a result of "under 18" (`pauseUnderage`, `src/lib/safety/reports.ts`)
   sets a live page back to "pending" in the pause's own database step.
2. **Accept** (`acceptInStep`, `src/lib/booking/bookings.ts`): refused for a host who has not
   passed, with "Confirm who you are before you accept a request." This one step is behind the
   website's Accept, the phone app's, and the answer to an instant request.
3. **"Available now"** (`setAvailableNow`, `src/lib/booking/now.ts`): switching on is refused
   with "Confirm who you are before you switch on Available now." Switching off always works.
4. **A membership** (`saveOffer`, `src/lib/membership/offers.ts`): switching it on is refused
   the same way. Switching off, and changing one that is off, always work.
5. **A time kept for one person, and a proposed time** (`keepTime` and `proposeTime`,
   `src/lib/booking/kept-times.ts`): refused the same way.
5a. **Starting a project** (`startProblem`, `src/lib/projects/projects.ts`): refused the same way.

### What changes on the website

6. **The Hosting page** (`/host`): "Getting started" becomes: 1. Fill in your profile. 2.
   Prove one Instagram, TikTok or YouTube account. 3. Your page goes live. 4. Confirm who you
   are, so you can accept calls. Then payouts and the calendar as today. The sentences about a
   page that is not public yet name only the social account.
7. **Requests** (the Requests page, the home page's request rows and a request's own page):
   for a host who has not passed, the place of the Accept button holds "Confirm who you are
   to accept this request" and a button to `/identity` that comes back to the same page.
   Decline stays. "Propose another time" is greyed with the same line.
8. **"Available now"** (`/host/now` and the switch on the home page, where there is one): the
   switch is drawn greyed and cannot be pressed; under it "Confirm who you are to use this"
   and the button.
9. **Membership** (the Hosting page's membership box): the "on" choice is greyed with the same
   line and button.
10. **Keep a time for one person** (the calendar page): no change. She can only keep a time
    for someone she has had a call with, so a host who has not passed has nobody to choose and
    the page already says so. The server's rule (5) is there all the same.
11. **The email and the notice about a new request** to a host who has not passed carry the
    extra sentence of choice D.
12. **The home page for visitors:** the sentence of choice I.
13. **Staff's People page:** the sentence "It goes live by itself once its owner has passed
    the identity check and one ... account is confirmed" names only the account. A live page
    whose host has not passed shows "ID check not done yet", so staff can tell.

### The legal texts

14. New draft versions, each differing from the one before only in the sentences named in
    choice J and the few that lean on them: Terms of Service (4.4, and 4.5's "the person who
    passed the identity check"), Identity Check Notice (section 1, and section 6's "you cannot
    host"), Host Agreement (2.1, and "you did the identity check yourself" in the summary and
    in 2.5, which a new host has not done yet when she accepts the agreement).
    `IDENTITY_WORDS.what` ("Hosts need it") stays true and stays.
15. `docs/for-the-lawyer.md` gets a section for this plan (see below).

### How it is checked

- The small tests beside the words (`hosting-words.test.ts`, the legal registry's tests).
- A new check script, `scripts/id-before-call-check.ts`, on a database of its own: a host with
  a proven account and no ID check has a live page and can be asked; Accept, "Available now",
  switching a membership on, keeping a time and proposing a time are each refused with their
  sentence; after a passed check each one works; a request to her that is never answered runs
  out as usual.
- The check scripts that pin the old order (`journey-check`, `accounts-check`,
  `app-hosting-check`, `stand-in-check`, `verified-check`) are changed to the new one and run.
- A look in the browser as a host who has not passed: Hosting, Requests, "Available now",
  membership, calendar.

## Part 2: the phone apps

The server's rules of part 1 already hold for the apps: a press that is not allowed is
answered with the same sentence. Part 2 makes the apps draw it before the press:

- the app's door tells each of these screens whether the host has passed;
- Requests: "Confirm who you are to accept this request" and a button to the app's own
  "Confirm who you are" screen, in place of Accept;
- "Available now", membership, "Keep a time" and "Propose another time": greyed, with the line
  and the button;
- "Getting started" in the app already takes its lines from the server, so it follows part 1.

Checked with `app-hosting-check`, `app-now-check`, `app-requests-check` and a look on the
iPhone simulator.

As built: on the phone the line and a button "Confirm who you are" stand in Accept's place
(no greyed Accept beside them: one button to press is clearer on a small screen), and
"Propose another time" is not shown. The three choices of "Available now" and the membership
form are greyed, with the line and the button. "Keep a time" is as on the website: she has
nobody to choose until she has had a call. A membership that is already on can still be
changed and switched off.

## For the lawyer (goes into `docs/for-the-lawyer.md`)

- A person under 18 who lies about her age can now have a public host page, with her photo,
  name and social account, and can be sent requests by adults, until the ID check stops her.
  Before, the page was never shown. She can never be on a call or be paid. Is the tick "I am 18
  or older" enough for that stretch, in the United States, the United Kingdom and the European
  Union? Should a page whose host has not passed carry less (no photo, say)?
- The home page says "Every host confirms their ID before a call." Is that a safe sentence?
- The three new draft versions: are the new sentences right?

## What Astra's check of this plan found, and what was done with it

Twelve points. Taken: an under-18 result must take the page down (choice G); projects (choice
L); the screens must not say "the result is on its way" for a check she left unfinished at
Stripe (the line now says "Your ID check is not finished yet", with the way to the check's
page); the under-18 pause ends waiting requests at once (choice C); more legal sentences
(point 14); the Hosting page's own ID box said "before your page can go live"; staff's
"Missing" list; "Available now" does have an Accept press (the explanation above); the
check scripts whose test hosts switch on a membership without a passed check.

Not taken, because they are not about this change: a call already under way when staff set a
check aside, and a host whose check was set aside collecting what she earned before. Both are
as they were before this plan. And coming back to the home page after the check: the button
leads back to the Requests page, which shows the same rows.

## Still open

- Whether customers should see, on a host's page, that she has or has not passed the check
  yet. Not built: it could make people ask less, and a call can never happen without it.
- Part 2 needs a walk on a real phone, as every phone change does.
