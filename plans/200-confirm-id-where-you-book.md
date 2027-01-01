# Plan 200: a customer confirms their ID right where they book

**Status:** All three parts are built: the rules on the server, the website, and the phone apps
(31 December 2026). The founder said yes
to the sentences and to choices A and C on 31 December 2026. Written 31 December 2026 by the builder (Fable), from the code as it was on `main` after
pull request 809 and from what the founder said that day, on pictures of the screens as they are.

## For the founder: what this is

Maya, a host, has ticked "Only people who have confirmed their ID." Sam, a customer, wants to book
her. Today Sam goes through more screens than he needs:

1. Above Maya's calendar he reads "Maya only takes calls from people who have confirmed their ID."
2. He picks a time and reads a box, "One thing first", with a long paragraph and the button
   "Verify who I am".
3. That button opens a page of ours, also called "Verify who I am", with the same button again.
4. Stripe's own pages: a photo of his ID and a selfie.
5. Back on our page: "Done. Your identity is confirmed." and a button, "Continue where I was".
6. Maya's page again, where he can at last ask for the call.

After this plan:

1. Sam picks a time. The box under it says two sentences and has the one button, "Verify who I am",
   with the Identity Check Notice line under it. The button opens Stripe at once.
2. Stripe's own pages, as today.
3. Sam is back on Maya's page, at the time he chose, with "Your identity is confirmed." in green
   above the form for his request.

Steps 1, 3 and 5 of today are gone. If Stripe needs a minute for its answer, Sam sees one quiet
screen between 2 and 3, "Stripe is verifying…", which moves him on by itself.

## What the founder decided (31 December 2026)

1. **The box has no title.** "One thing first" goes.
2. **The box says:** "Maya only takes calls from people who have confirmed their ID. To confirm who
   you are and that you are 18 or older, follow Stripe's identity confirmation steps." Then the
   button "Verify who I am", then the line "By continuing you agree to the Identity Check Notice."
   (Both sentences exist today, each in one place; the second is the founder's of 25 December.)
3. **The button in the box starts Stripe's check.** Our own page "Verify who I am" is no longer a
   step on the way.
4. **Someone who is not signed up sees nothing of this.** They see "Sign up to book this call", as
   today, and the box only after signing up. (This is how it works today; it stays.)
5. **After a pass, Sam goes straight back to where he was**, with a green line. No page with
   "Continue where I was" in between.
6. **While Stripe is checking, Sam sees only "Stripe is verifying…" and "This may take 1 to 2
   minutes."** No button, no count of tries, nothing to press. The screen moves on by itself.
7. **A "no" from Stripe comes with its reason**, where Stripe gives one that Sam can act on.
8. **A try counts only when Stripe really ran a check.** Opening Stripe and leaving, or pressing
   "Decline" on Stripe's first screen, costs Sam nothing, as it costs us nothing (Stripe charges
   $1.50 for a check it has finished, pass or fail, and nothing before that).
9. **Nobody is paused on unclear information.** An account is paused as under 18 only when a birth
   date read from the ID says so.
10. **Someone Stripe will not check because of their age gets no more tries.**

## What still needs the founder's yes: the new sentences

Each of these is new. None is built until the founder has said yes to it, or has given his own.

- a. The green line on Maya's page: **"Your identity is confirmed."** (The founder's was "My
  identity is confirmed."; his rule is that a sentence keeps "you" and only a label says "my".)
- b. The waiting screen: **"Stripe is verifying…"** and **"This may take 1 to 2 minutes."** (His, with
  "1 to 2" written out.)
- c. The waiting screen after three minutes, in the place of b: **"This is taking longer than
  usual. You can come back later."** (Astra's.)
- d. The three reasons, each in the place of "The check did not go through. You can try again.":
  - **"Your ID has expired. Please use one that is still valid."**
  - **"Your selfie did not match the photo on your ID. Please try again."**
  - **"This ID cannot be checked. Please use a passport, a driving licence or an ID card."**
- e. For someone Stripe will not check because of their age: **"Stripe cannot check your ID. Please
  write to us."**
- f. The same case in the email a host gets about a new request, in the place of "… and you have
  used all 3 tries of the ID check. Please write to us.": **"Before you can accept it, you need to
  confirm who you are. Stripe cannot check your ID. Please write to us."** (No new email: one line
  in an email that is sent today.)

## The builder's choices (the founder can change any of them)

- A. (The founder said yes, 31 December 2026, on a picture of both.) **The line above the calendar
  goes, for everyone**, with its link "Confirm mine". With the new
  box the same sentence would stand twice on the page, and today people who are not signed up read
  it too.
- B. **Our page "Verify who I am" stays, for what it is still needed for:** the link on the Account
  page ("Confirm my ID"), a host's own check, and every "no" (the reason, how many tries are left,
  the button to try again, "write to us").
- C. (The founder said yes, 31 December 2026, on a picture of both.) **A check that Sam opened and
  did not finish is not "being checked".** Today the app treats
  the two alike, so someone who left Stripe halfway reads "Your last check is still being looked
  at" for two days, beside a button "Start a new check". From now on: not finished means he simply
  sees the box with its button again, as if he had never pressed it. (Astra would send him to our
  page with a new sentence, "You didn't finish your check."; the builder did not take that: no
  new sentence, no extra screen.)
- D. **While Stripe is checking, the box on Maya's page also says "Stripe is verifying…"**, with no
  button. Otherwise Sam could go back to her page and start a second check beside the first.
- E. **The waiting screen asks every five seconds and stops after three minutes.** The helper in the
  background keeps asking Stripe (it does today), so when Sam comes back later the answer is there.
  No email tells him: plan 140 says to ask before adding one, and none is proposed.
- F. **A reason is read from Stripe when the page is shown, and is not kept.** Nothing new about a
  person is written into our database for it.
- G. **A reason is not said when it would only help a cheat**: Stripe's "the picture of the face was
  tampered with" and its two "could not be verified" answers keep today's plain sentence.
- H. **One rule for tries, for hosts and customers alike.** The rule lives in one place in the code,
  and a host opening Stripe and leaving costs us as little as a customer doing it.
- I. **Starting a check cancels his own unfinished one at Stripe first.** Without this, rule 8 would
  let someone open ten checks, cost nothing, and then send all ten in. With it there is never more
  than one open at a time, and the three tries bound what an account can cost, as they do today.
- J. **"Call now" and a member's booking get the same box**, since they show the same "One thing
  first" today.
- K. **The phone apps get all of it** (part 3), with the same sentences.
- L. **No sentence is translated.** Everything here is English until the founder says "translate".

## Already made (31 December 2026, on this branch)

On the Hosting page the tick under "Who can ask me for a call" reads "Only people who have
confirmed their ID." (before: "… can ask me for a call."), and the grey line under it ("Stripe
checks a photo ID and a selfie. You see only the result. Requests already waiting stay.") is gone,
on the website and in the phone apps. The founder asked for both.

## What Stripe's own pages say (read 31 December 2026)

- A check has four states: the person still has something to do (`requires_input`), Stripe is
  checking (`processing`; "most verification checks are processed in less than 1 minute"), passed
  (`verified`), cancelled (`canceled`). Results "aren't immediately available".
- A check that did not pass carries a reason: a short code and a sentence that "can be shown to
  your user". For a document with a selfie the codes are: `document_expired`,
  `document_unverified_other`, `document_type_not_supported`, `selfie_document_missing_photo`,
  `selfie_face_mismatch`, `selfie_unverified_other`, `selfie_manipulated`; and for the session:
  `consent_declined`, `under_supported_age`, `country_not_supported`.
- Billing: "You will not be billed until the VerificationReport is complete", and a report is
  complete when it says verified or unverified. $1.50 a check for a business in the United States.
- A check can be cancelled "at any point before it's processing or verified".
- To let a person go on with a check, its address must be fetched again; the address "can only be
  used once".
- Stripe does not check minors. Its list of uses that are not allowed names "verifying anyone
  considered a minor or who is under the age of 16", and `under_supported_age` means "Stripe doesn't
  verify users under the age of majority". That age is 19 or 21 in some places (Alabama, Nebraska,
  Mississippi, several Canadian provinces), so this answer is NOT a clear "under 18".
- The report of a check has the birth date "as it appears in the document" (`document.dob`), which
  our restricted key may read, as it reads the birth date of a passed check today.
- Stripe's test version offers: pass, fail, each of them at once or after a wait, and "consent
  declined". It offers no "under age". So that answer can only be pretended in our own tests.

Not found on Stripe's pages, and asked of nobody yet: the exact age at which Stripe refuses in each
country; whether a check refused for age is billed; whether the birth date is filled in on such a
check.

## The rules, exactly

### 1. Where a person's checks stand (`src/lib/safety/identity.ts`, `identity-rules.ts`)

Today `pending` is true for three things: a check that was opened and not sent in ("started"), one
Stripe is checking ("processing"), and one that passed with the age not read yet. It is split:

- **`checking`**: "processing", or "verified" with the age still open. Stripe has everything; the
  person waits.
- **not sent in**: "started". Said nowhere. It is not a used try and it blocks nothing.

`pending` is removed from `IdentityState` in favour of `checking`, everywhere it is read (the ID
page, the apps' door, a host's `hostIdStand`, the one button of plans/176). A host who opened Stripe
and left thus reads "Verify who I am" again, not "the result is on its way". The apps' door still
sends a field named `pending`, now meaning `checking`: a copy of the app from before reads no answer
without it (`isIdentity`).

**Stripe is asked whenever a check can still change.** Today the ID page and the apps' door ask
Stripe only when `pending` is true or a try is used. After the split a first check that was just
sent in would be neither, and its result would never be fetched. So `IdentityState` also says `open`
(a check is "started", or `checking`), and both places ask Stripe when it is true.

**`checking` comes before "no tries left".** Someone whose third check is running reads the waiting
lines, not "You have used all 3 tries".

**"Not sent in" never writes over another answer.** A slow look at Stripe may come back with
"requires input, no error" after a quicker one wrote "processing" or "failed". That older answer is
written only over "started".

**A used try** is a check Stripe ran: every check except "started", "canceled", set aside by staff,
and "could not be read" (plans/86). Today "started" counts; from now on it does not.

**A check counts as failed only when Stripe made a report for it.** `look` already fetches the
report. `requires_input` with an error and a report: "failed", a used try. `requires_input` with an
error and NO report (`consent_declined`): it stays "started".

### 2. Starting a check (`startNumberedCheck`)

In this order, for everyone:

1. Passed already: refused, as today. No tries left: refused, as today. A check of his is
   `checking`, Stripe will not check him because of his age, or the account is paused: nothing is
   started and nothing is said (the caller shows where he stands). All of this is asked as things
   are written down, before Stripe is asked anything.
2. Every check of his that can still change is looked at once more at Stripe and written down, and
   step 1 is asked again. Then his checks are read ONCE, and that one reading decides the rest.
   Every check in it that is still not sent in is cancelled at Stripe. If Stripe will not cancel it
   (he sent it in in that very moment), Stripe is asked how it stands; if that cannot be learned,
   nothing is started. What Stripe hands back is read too: a check it ran after all is written as
   "failed" (or refused for age), never as "canceled", so a check Stripe ran is never wiped out.
   (For the same reason a cancelled check that has a report and an error is "failed" wherever it
   is read, not only here.)
3. A new check is made under a label counted from that same reading. So two presses at the same
   moment read the same, ask Stripe under the same label, and are given one and the same check, as
   today. Nothing is locked for this: Astra's first point asked that two presses cannot make two
   checks, and one reading does that without holding a database connection while Stripe is asked.

**The same press arriving twice.** A check that was made less than ten seconds ago is not cancelled
by the next press: the press is answered with that same check (Stripe gives the same address for
the same label). Otherwise a double click would cancel the check under the person's feet and send
them to a dead page at Stripe.

### 3. Stripe says "no"

`look` also hands back Stripe's code. It is used in the moment and never written down, except for
what rule 4 keeps. `refreshIdentity` reads a failed check again whenever the ID page is shown (it
does today), so the reason on the page is always Stripe's newest.

- `document_expired` → sentence d1.
- `selfie_face_mismatch` → d2.
- `document_type_not_supported`, `country_not_supported`, `selfie_document_missing_photo` → d3.
- everything else, and whenever Stripe could not be asked → today's "The check did not go through.
  You can try again."

### 4. Stripe says "under age" (`under_supported_age`)

This answer is looked for FIRST, before the rule "no report, no try" of rule 1: Stripe may refuse
for age without making a report, and that must not become a check he can start again without end.

The birth date is read with the restricted key and is not kept. It stands in another place than a
passed check's (`last_verification_report.document.dob`, not `verified_outputs.dob`), so it gets a
read of its own. Stripe does not promise to fill it in. What the read can give:

- a whole birth date (year, month and day): used as below;
- no report, no birth date, part of one, or Stripe's 48 hours are over: "no birth date";
- Stripe could not be reached, or refused a fresh check (a key set up wrongly): nothing is written,
  and the check is read again next time.

- **Under 18 by that birth date** (`adultAt` says false): the account is paused and her page taken
  down, by the same step as today (`pauseUnderage`).
- **18 or older by it, not decided (the hours around an 18th birthday), or no birth date given:** no
  pause.

In every case the check gets a final status of its own, "age_refused" (a word in the status column,
like "same_id" and "unreadable"; no change to the database's tables). It is final in the same two
places as those (`stillOpen`, and the loop of `refreshIdentity`): never read from Stripe again,
never written over. "Under 18" is written on it (`adult` false) only for the first case, in the same
database step as the pause; otherwise `adult` stays empty.

`underage` in `IdentityState` (which keeps a page from going live again when a pause is lifted) is
true for such a check with `adult` false too, by the same rule as today: as long as no check has
passed.

While a person has an "age_refused" check and has not passed, they have no tries left. Wherever
"You have used all 3 tries" is said today, they read sentence e in its place: the ID page, the
apps' ID screen, and the line in a host's email about a new request (sentence f). For that
`hostIdStand` gets a fifth answer, "age_refused".

A check written as "failed" before this plan is read from Stripe again whenever its owner opens the
ID page (it is today), and is then sorted by these rules. Nothing is moved over by hand.

What is kept that was not kept before: that Stripe would not check this person because of their
age. Nothing else.

### 5. The box (`request-box.tsx`, `now-box.tsx`, the member's booking, `confirm-id-first.tsx`)

Only for someone signed in, as today. What it shows follows from where the person stands:

- **Can start** (not passed, a try left, nothing being checked, no refusal to read): the two
  sentences of decision 2 (for a call that costs nothing: the second only), the button, and the
  notice's line unless he has agreed to the notice in force. The button is a form that starts the
  check (the same step as the ID page's button), with the time he chose as the place to come back
  to.
- **`checking`:** "Stripe is verifying…" and "This may take 1 to 2 minutes." It looks again every
  five seconds while the tab is in front, for three minutes.
- **Anything else** (a failed check to read about, no tries, a refused ID): the first sentence and
  the button "Verify who I am" as a link to our ID page, which says what happened.

The line above the calendar (`data-verified-only`) and "Confirm mine" are removed.

### 6. Coming back from Stripe (`/identity/return`)

The host's way on to the payout form (`then=payouts`, plans/176, `leadsOnAfterCheck`) is not
touched. A place to go back to is never one of the identity pages themselves (`returnPath`).
Otherwise, after the result was read from Stripe:

- under 18 → `/paused`, as today;
- **passed, with a place to go back to** → that place, with a mark in the address and the box in
  view. The green line is shown only when the mark is there AND the server sees that the person
  looking has passed. (A signed notice, as other pages use, is tied to the page and not to the
  reader: passed on to a friend, it would tell the friend "Your identity is confirmed.");
- passed, with no such place (he came from the Account page) → our ID page, which says "Done. Your
  identity is confirmed.", as today;
- **`checking`** → the waiting screen (`/identity/wait`), which keeps the place to go back to;
- **not sent in** → the place he came from, and the box is there as before; with no such place, our
  ID page;
- **a "no"** → our ID page, which says why.

### 7. The waiting screen (`/identity/wait`, new)

A page with the two lines and nothing else under the site's top bar. It is drawn by the server,
which asks Stripe each time; a small part in the browser asks for the page again every five
seconds while the tab is in front, and once when the tab comes back to the front. Whatever the
server then finds, it sends him on by rule 6; while the check is `checking` it draws itself and
sends him nowhere. After three minutes the asking stops and the two lines become sentence c. Our ID page sends a person whose check is `checking` here, so "Start a new
check" never stands beside a check that is running.

### 8. Our ID page (`/identity`)

As today, but: no "Your last check is still being looked at…" line and no "Start a new check"
(a check that is running has the waiting screen; one that was not sent in is not mentioned); a
person who has passed and has a place to go back to is sent there at once; the reason of rule 3;
sentence e of rule 4. "Continue where I was" is no longer shown to anyone.

### 9. The phone apps (part 3)

- The host's screen: the line about ID and its button go.
- The box (on a host's screen, the booking screen, a member's booking, "call now"): the server sends,
  beside what it sends today, the second sentence with its link, the notice to agree to, and where
  the person stands (can start, checking, or "see the ID screen"). The button starts the check and
  opens Stripe's page in the browser sheet, as the host's one button does today
  (`mobile/src/requests/accept-setup.tsx`); back in the app the box is read again. While `checking`
  it shows the two lines and asks again every five seconds, for three minutes, as the ID screen does
  today. After a pass the request form stands there with the green line.
- The ID screen: while `checking`, only the two lines.
- A copy of the app from before this plan is still sent the words it reads today, and still opens
  the ID screen from the box.

## How it is built

Three parts, each a pull request of its own, each with Astra's read of the code before it is opened.

1. **The rules on the server** (rules 1 to 4), with their tests. Nothing on a screen changes but what
   follows from rule 1.
2. **The website** (rules 5 to 8, choice A), with pictures for the founder.
3. **The phone apps** (rule 9), walked on the iPhone simulator.

## How it is checked

- Tests of the rules with a pretended Stripe (`IdentityOutside` already lets a check script give
  Stripe's answers): each state of a check, a try counted or not, cancel before start, each reason,
  "under age" with a birth date under 18, over 18, around the birthday, and missing.
- The check scripts that read these screens and rules are run and brought up to date:
  `verified-check`, `one-id-check`, `safety-check`, `id-before-call-check`, `app-booking-check`,
  `app-now-check`, `two-steps-check`, `journey-check`, `face-check-check`.
- By hand, with Stripe's test version: pass at once, pass after a wait (the waiting screen), fail,
  "consent declined" (no try used), leaving Stripe halfway (no try used, the box is there again).

What no check here can show: Stripe's real answer for a real ID of someone under age, how long
Stripe takes with real photos, and what Stripe bills for a check it refuses for age.

## Astra's read of this plan (31 December 2026)

Ten points, all taken, each as the smallest change that answers it; they are written into the rules
above. In short: two presses at one moment are given one and the same check (by one reading of his
checks, not by a lock: see rule 2);
a cancel that Stripe refuses starts nothing, and a cancel never wipes out a check Stripe ran; an
older answer never writes over a newer one; "under age" is looked for before "no report"; the birth
date of a refused check is a read of its own, with its three outcomes; `underage` covers it; Stripe
is asked whenever a check can still change; the green line needs the reader's own pass; "no tries"
is not said to someone refused for age; and the sentence "never more than three finished checks"
was wrong (staff can give tries back, and plans/86 and 179 do) and is corrected. Astra's verdict:
sound to build with these answered. No second read of the plan: the code of each part is read.

## Part 1 as built (31 December 2026)

Built as the rules above say, with Astra's read of the code (six points, all taken) in
`docs/module-record.md`. Two things differ from what was first written here, both in rule 2 and both
noted there: nothing is locked (one reading decides), and a press that arrives again within ten
seconds is answered with the same check. Sentences e and f are in; a to d come with part 2.

## Part 2 as built (31 December 2026)

Built as rules 5 to 8 and choice A say. What differs from, or adds to, what is written above:

- **The box after three minutes of waiting** says sentence c too, like the waiting screen (rule 5 only
  said that it stops asking). One small part draws both (`src/components/id-waiting.tsx`).
- **The page "Verify who I am" says why the last check did not go through by itself**, in a red box
  under its title, whenever the newest check Stripe ran was a "no" and a try is left. It is no
  longer a message that only someone coming back from Stripe reads: the box's button ("see") leads
  to this page later too, and it must say the same then.
- **A host coming back without having sent her check in** goes back to the page she pressed on
  (`/start` or her Hosting page), where the button stands as before, and no longer to "Verify who
  I am". The same rule as for a customer.
- **Stripe's own "Go back" link after "I do not agree"** returns to us with the way back encoded
  twice. `pathBeforeCheck` reads through that, so such a person lands on the host's page again.
- **Stripe's test version** offers five outcomes: pass, fail, each of them "async" (after a wait),
  and "Consent declined". It offers no expired ID and no selfie mismatch, so the three reason
  sentences (d) were not seen with a real check; the page was seen with the plain sentence.
- **The green line for a member's booking** is shown when the address has the mark and the host
  only takes people with a confirmed ID (that summary is shown to nobody else, so the person has
  passed).
- The phone apps still get the old words and open their ID screen from the box, until part 3.

## Part 3 as built (31 December 2026)

- **What the server sends the apps.** With the answer "the ID check comes first" (a time under her
  calendar, a kept time, a call right now, a member's booking) now comes the box itself (`id`):
  where the person stands ("start", "checking", "see"), her rule, the second sentence with Stripe's
  name marked, the button's words, the notice a press agrees to, and the three waiting lines. With
  the summary after a pass comes "Your identity is confirmed." (`confirmed`). A copy of the app from
  before still gets the words it reads today and opens its ID screen.
- **The box in the apps** (`mobile/src/hosts/confirm-id-box.tsx`) is the website's box: no title,
  the two sentences in one paragraph, the button, the small line about the notice. The button starts
  the check and opens Stripe's page in the browser sheet, as the host's one button does. Back in the
  app the screen is read again, and the button stays busy until that answer is there.
- **The green line** is shown only on the screen that showed the box just before. Someone who opens
  a booking screen later, already confirmed, does not read it.
- **While Stripe is checking** the box, and the screen "Verify who I am", show only the two lines and
  ask again every five seconds for three minutes, then say the "longer than usual" line. Coming back
  to the app asks once more.
- **The screen "Verify who I am"** says why a check did not go through in the box it already had for
  a refused ID, so a copy of the app from before shows it too.
- **The host's screen**: the line about ID and its button are gone.
- **Walked on the iPhone simulator** against Stripe's test version: the box under a chosen time;
  leaving Stripe without finishing (the box as before, no message); a pass (back under the chosen
  time with the green line and the form); the two waiting lines on the booking screen and on the ID
  screen, each moving on by itself when the check's result was written; a "no" (the reason in its
  box, the button, "2 of 3 tries left"); the box that leads to the ID screen after a "no".
- **Not walked:** the Android test phone (the code is shared; the sheet there closes with its own
  button, as for the host's button), a member's booking screen and the call-now screen in the app
  (the same box; their server answers are checked by script), and the three-minute end.
- **Still sent for older copies of the app:** the old title and sentences of the box, and the two
  fields of the host's screen about the ID line. They can go when old copies are no longer served.

## The look of the waiting lines (31 December 2026, after part 3)

The founder, on a picture of the phone's waiting screen: the two lines "could be bigger? or more
centered? the point is more eye-pleasing", on the website too; then "do what you think is the best
after getting the opinions". Astra's view and the builder's agreed, and this is built:

- The two lines stand in the middle, under a small turning circle. The first line is large (24 on
  a screen of its own, 20 in a box), the second stays easy to read (16 and 15, grey): how long the
  wait is matters, so it is not made small and faint (Astra's point).
- On a screen that holds nothing else (the website's waiting screen; in the apps "Verify who I am",
  a kept time's screen and a member's booking screen) the lines stand in the middle of the screen's
  height too. In a box under a chosen time they have room above and below.
- The apps' "Verify who I am" screen shows no title while waiting: the Back link and the lines.
- After three minutes: the one "longer than usual" line, in the same place, regular weight, no
  circle. It should not look like an error.
- Someone who asked their device for less movement: the website's circle stands still, the apps
  leave it out.

## Not built, and why

- **No email when the result arrives** after Sam left the waiting screen. Plan 140: ask first.
- **No tool for staff to give tries back** to someone who wrote to us. There is none today either;
  it is done in the database by hand.
- **A check that failed is not cancelled at Stripe.** Its address works once and only we can fetch
  a new one, so he cannot send it in again by himself.
- **Stripe is not told of results by itself (no webhook).** The app asks, as today.
- **No change to the legal texts.** The Identity Check Notice already says that a person agrees "by
  pressing a button that starts an identity check and takes you to Stripe", with the notice "linked
  beside that button", and that the birth date is used only for "18 or older" and not kept.
- **The three questions for Stripe's support** (see "What Stripe's own pages say") are the
  founder's to send; the builder writes them out.

## For the lawyer (goes into `docs/for-the-lawyer.md` with part 1)

1. Stripe's terms do not allow its check to be used on a minor. We ask everyone to confirm "18 or
   older" at sign-up, before any check. Is that enough?
2. Someone who is 18 in a place where adulthood begins at 19 or 21 cannot pass Stripe's check, so
   cannot host, and cannot book a host who asks for a confirmed ID. Is our "18 or older" the right
   line, or should it be "an adult where you live"?
3. Stripe's page says of a person who declines its check: ask your lawyer whether another way to
   verify, without face measurements, must be offered. We offer none.
4. We now keep one more fact about a person: that Stripe would not check them because of their age.
5. A person found to be under 18 by the birth date on a REFUSED check is paused, as one found so on
   a passed check is today.
