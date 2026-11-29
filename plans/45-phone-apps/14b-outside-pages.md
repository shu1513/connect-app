# Phone apps, part 14b: the payout account, a host's ID check, and proving a social account

**Status:** a plan only. Written 20 November 2026 by the builder alone. Part of plan 45. Made
when Astra's check split the first draft of part 14 and found its way of proving a social
account unsafe. Astra's second check ("not ready") found the hand-over to the app still
open in two places (the answer was not tied to the attempt before it reached the app, and a
plain app link can be claimed by another app); decision 2 is rewritten for both. This is the
one part with new security work, and it is shown to Astra again before it is built.
Read again against the code on 27 November 2026, after pull request 123. The payout account
(`src/lib/payments/hosts.ts`) and the proof of a social account have not changed since this
was written. The ID check has (`src/lib/safety/identity.ts`, plan 46): a person agrees to
the Identity Check Notice in its current version before each check, that version is written
on the check, and a result of "under 18" pauses the account at once. The app's own ID check
for customers already does all of this (part 06); a host's check in this part uses the same
screens and the same address, and adds nothing of its own. It still goes to Astra, and is
read once more against the code, before it is built.

## For the founder: what this is

Three things a host does on an outside company's own page, started from the app in a browser
sheet: setting up the payout account at Stripe, the ID check at Stripe (built in part 06 for
customers, used again here), and proving a TikTok or Instagram account by signing in there.

## What is there today (read in the code)

- **The payout account** (`startPayoutSetup`, `ensurePayoutAccount`, `payoutSetupLink` in
  `src/lib/payments/hosts.ts`): Stripe gives a link that works once and runs out; it comes
  with two addresses of ours, one for "finished or left" (`/host/payouts-return`) and one for
  "the link ran out, give me a new one". Coming back does not mean it is finished: the server
  asks Stripe (`refreshPayoutsReady`). A host whose account is already ready can update it.
  Both of our pages ask for a signed-in browser.
- **The ID check:** part 06.
- **Proving an account by signing in** (`connectInstagram`, `connectTikTok`,
  `instagram-login.ts`, `tiktok-login.ts`, the two return addresses): the outside company is
  sent a random value; **the browser is given a cookie** holding a signed note of that value,
  who the person is, and until when; coming back, the server compares the two and the
  signed-in person. So only the browser that started can finish. Instagram is done through
  Meta's sign-in for businesses. TikTok's sign-in is also used for the photo (part 14), which
  is a different purpose.

## The danger, in plain words

If the app only carried a signed ticket in the address, someone could start proving an
account in *their* app, send the link to a famous person's assistant with some excuse, and
when that person signed in at TikTok, the famous account would be attached to the stranger's
Connect account. The website is protected against this by the cookie. The app has no cookie
in the sheet, so it needs its own protection.

## Decisions (the builder's)

1. **Stripe's two flows:** the app asks the server to start; the sheet opens Stripe's page;
   Stripe sends the person back to a fixed page of ours on the website's own secure address,
   one for "finished or left" and one for "the link ran out". Neither needs a sign-in, takes
   a person or a destination from its address, shows a result, or changes anything; each
   only offers "Return to Connect" with a button, and hands back to the app.
   If the sheet does not work on some phone, the phone's ordinary browser is used the same
   way. The app then asks the server, and the server asks Stripe: "not finished yet" and "the
   link ran out" are shown as that, with "Continue" (a fresh link, asked for through the
   door). It also works when the person finished on another device and comes back by hand.
2. **Proving an account, safely.** The rule: **only the signed-in app that started an attempt
   can attach the account that came back through that same attempt.**
   - The app makes a secret, keeps it, and sends the server only its fingerprint when it
     starts. The server records an attempt: this person, this phone's sign-in, this company,
     this purpose (proof, or photo), a few minutes to live, usable once.
   - The outside company sends the person back to **our own page on the website's secure
     address**. That page checks that the answer belongs to an attempt that is open (the
     random value the company sends back, as today), asks the outside company who signed in
     (with the same return address the attempt started with, and TikTok's own extra key
     where it has one), and notes the answer on the attempt. **It attaches nothing.** A
     website sign-in that happens to exist in that browser is ignored.
   - The page then hands the phone a ticket that works once, through a link that only the
     real Connect app can open (a verified link, which another app on the phone cannot claim;
     a plain "connect://" link could be claimed by any app on Android).
   - The app that started the attempt, still signed in as the same person, presents the
     ticket **and** its secret through the door. Either one alone does nothing; the app can
     never fetch the result just by asking again and again.
   - **The app shows the account's name that came back and asks "Attach @name to your
     profile?"** On yes, the server attaches exactly that account, for exactly that purpose,
     once. The attempt is used up in that one step, so two returns at once cannot both win,
     and the person's account is checked to be open and active at that moment.
   A link that was forwarded, a different person's app, an attempt used twice or too late, a
   changed value, a ticket without the secret, and "photo" used for "proof" are each
   refused. The website's own way does not change.
3. **The ID check for hosts** is part 06's, with "continue where you were".
4. **Each of these is switched on for the apps only after it has worked** in the outside
   company's test mode on the Android test phone, and stays marked "to prove on real phones"
   until it has worked on real ones. Until then the app says, for that one thing, that it is
   done on the website. (This is not a payment, so pointing to the website is allowed.)

## How it is tried

- `accounts-check`, `safety-check` and `payments-check` unchanged and green.
- Check script: the payout account started, left unfinished, the link run out, finished,
  updated; proving an account: the good path, and each attack in decision 2 by name.
- On the Android test phone, with pictures: the payout account and the ID check in the sheet
  (Stripe's test pages) and back, in a browser that never signed in to Connect; TikTok's
  sandbox if its test address is running; Meta's flow as far as its test mode allows.

## What cannot be tried here

Meta's and TikTok's real pages in a real phone's sheet; an iPhone.

## Keeping the 4.9%

Nothing is paid in any sheet.

## Read against the code on the day it is built (29 November 2026): the code-level plan

Read against `main` after pull request 143 (part 14's first two pieces; its third, the photo,
is in pull request 144). Where this section and the decisions above disagree, this section
wins.

### 1. What can be built and tried now, and what cannot

**Now: Stripe's two flows** (decisions 1 and 3). They need nothing that does not exist: the
app's own ID check (part 06, built) already leaves for Stripe's page in the phone's browser
sheet and comes back through one fixed page of ours that anyone may open
(`/identity/done`), and the result is then read by the app from the server, which asks
Stripe. The payout account is built the same way, and the host's ID check *is* part 06's
screen.

**Not now: proving an account by signing in at TikTok or Meta, and the photo from TikTok**
(decision 2). The plan's own design needs two things that do not exist yet:

- *a link that only the real Connect app can open* (a "verified" link). That takes a real
  `https` address of Connect's with two small files on it, and the app's lasting identity at
  Apple and Google. The test website on this Mac has neither; and
- *the outside companies' own test apps pointing at that address* (TikTok's and Meta's
  settings name the exact address a person is sent back to).

Without them the hand-over to the app, which is the very thing Astra's two checks of this
plan were about, cannot be tried at all. Decision 4 already says that each of these is
switched on for the apps only after it has worked in test mode on a test phone, and that
until then the app says that it is done on the website. **So decision 2 is not built in this
part.** The app already says "done on Connect's website for now" in each place (part 14,
second and third piece). The design above stays as the plan for it; it is built, and shown
to Astra again, when the real address and the store identities exist (part 20 brings both).

*This is the builder's reading of the founder's "build every part": a part of a part that
cannot be tried anywhere, and whose whole point is a safety property, is not built blind.*

### 2. The payout account from the app

- **`src/lib/payments/payout-words.ts`** (new, with a test): the sentences of the website's
  "Getting paid" section that say where the account stands (not started, not ready yet,
  ready, could not be asked), and the two buttons' words. The website's page and its return
  page read them from there, word for word. **Not moved, and never sent to the app:** the
  sentences about earnings, collecting and the fee, and everything of the earnings list
  (part 16).
- **`GET /api/app/hosting/payouts`** ("member", someone with a host profile): asks Stripe
  afresh (`refreshPayoutsReady`) where the account stands, as the website's page does, and
  answers with the sentence and the button there is ("Set up payouts", "Continue payout
  setup", "Update your payout details at Stripe"). If Stripe cannot be asked: the sentence
  for that, and what was last known is said to be only that.
- **`POST /api/app/hosting/payouts/start`** ("active"): `ensurePayoutAccount` and
  `payoutSetupLink`, exactly as the website's button, with two fixed pages of ours as the
  addresses Stripe sends the person back to. Answers with Stripe's page. The app opens only
  an address of Stripe's (checked on the phone, as for the ID check).
- **`/host/payouts-done`** (new page, built like `/identity/done`): for "finished or left"
  and for "the link ran out" alike. It asks for no sign-in, reads nothing from its address,
  knows nobody, shows no result and changes nothing: "Return to the Connect app", with a
  fixed link into the app's payout screen. Back in the app, the screen asks the server,
  which asks Stripe; "not ready yet" and "the link ran out" both show as "not ready yet"
  with "Continue payout setup", which asks for a fresh link.
- **The app:** `mobile/src/app/hosting/payouts.tsx`, reached from the Hosting screen; the
  step "Set up payouts" of "Getting started" leads to it (`where: "payouts"`).
- **The host's ID check:** the step already leads to the app's ID screen. Nothing more.

### 3. The check script and the walk

`scripts/app-hosting-check.ts` grows a section: no payout part and no start without a
profile; a paused account cannot start; the answer for an account not started; `start`
answers with an address of Stripe's and nothing else (Stripe's test mode); the fixed page
needs no sign-in and reads nothing from its address; no word or field about earnings, a
collection, a fee, a contribution or a tip in any answer. `payments-check` unchanged.
On the Android test phone and the iPhone simulator: "Set up payouts" opens Stripe's test
page in the sheet; leaving it leads to the fixed page and back into the app; the screen then
says "not ready yet" with "Continue payout setup".

### 4. Questions for the checker

1. Is section 1 sound: is there any honest way to build and try decision 2's hand-over on a
   test website with a plain `http://localhost` address and no store identities, which this
   reading has missed? If not, is leaving it unbuilt (and said to be done on the website)
   right, or would you build any piece of it now?
2. Does a fixed, sign-in-free return page for the payout account open any hole that
   `/identity/done` does not (the website's own return page asks for a sign-in and tells the
   result)?
3. Is anything in section 2 about earnings, or more than decision 1 needs?

## Astra's check of the code-level plan (29 November 2026): "ready with changes", worked in

Astra agrees: build the payout account now, reuse the ID screen, and keep signing in at
TikTok and Meta (with the photo from TikTok) switched off in the app; a plain test address
"cannot prove that the phone delivered a provider's ticket exclusively to Connect". The one
public return page is sound. Where this section and the plan above disagree, this section wins.

1. *What is put off is narrower than section 1 said.* Decision 4 is about when a thing is
   switched ON, not about when it is built. The server's half of decision 2 can be tried
   honestly now, with a made-up answer in the outside company's place: the return only
   notes the result and attaches nothing, and attaching needs the very sign-in that started,
   the ticket, the secret and a plain yes, once, for the purpose that was recorded.
   **Taken as a second piece of this part,** after the payout account. The public hand-over
   to the app and the app's own buttons stay unbuilt until the real address and the store
   identities exist.
2. *Stripe switched off, and when Stripe is asked.* The payout screen's reading first looks
   whether the person has a profile, then whether Stripe is set up at all ("Paid calls are
   switched off because Stripe is not set up.", no button). With no payout account begun it
   says so without asking Stripe and without writing anything. With one, it asks Stripe
   afresh and writes down what Stripe said, as the website's page does; if Stripe cannot be
   asked, what was last known is shown and said to be only that. The Hosting screen's own
   reading still writes nothing.
3. *The phone opens only Stripe's own address for this* (checked on the phone, as for the ID
   check), and if the browser sheet cannot be opened it uses the phone's ordinary browser,
   for the payout account and for the ID check alike.
4. *What the screen says after coming back is whatever the fresh reading says,* never a fixed
   "not ready yet": a host whose account is ready may have opened Stripe's page only to
   change her bank details. The same reading is made when the person comes back through our
   page, closes the sheet by hand, or opens the screen later. A host always has a way to the
   payout screen from Hosting, also when every step is done.

**Smaller, taken:** both of Stripe's return addresses are the one fixed page; the app's list
of where a step leads learns "payouts"; the phone test says plainly what could and could not
be walked inside Stripe's own page.

## As built, first piece: the payout account (29 November 2026)

Built by the plan's builder in the desktop session. No new package, no migration.

- **`src/lib/payments/payout-words.ts`** (with a test): where a payout account stands, in the
  website's own sentences, and the three buttons' words. The website's Hosting page, its
  return page and its button read them from there. Nothing about earnings, collecting or
  the fee is in it.
- **`src/lib/app-door/payouts.ts`**, **`GET /api/app/hosting/payouts`** and
  **`POST /api/app/hosting/payouts/start`**, as section 2 and Astra's points 2 and 4 say:
  no profile, Stripe switched off, no account begun (said without asking Stripe, nothing
  written), an account begun (Stripe asked afresh, its answer written down; "what we last
  knew" when it cannot be asked). Starting is the website's button, on the same functions.
- **`/host/payouts-done`:** the one page Stripe sends a person back to. No sign-in, nothing
  read from its address, nobody known, no result: "Return to the Connect app".
- **The app:** `mobile/src/app/hosting/payouts.tsx`, reached from the Hosting screen by
  every host (also when every step is done) and from the step "Set up payouts". It opens
  only an address of Stripe's own (`https://connect.stripe.com`, seen on a real test link),
  in the browser sheet, or in the phone's ordinary browser if the sheet cannot be opened
  (`openOutside`, now also used by the ID check). Whenever the screen comes to the front it
  asks the server afresh.
- **A host's ID check** is part 06's screen; the step already leads to it.

**Checked:** `scripts/app-hosting-check.ts` grew to 80 checks: no profile; a host with no
account (Stripe not asked, nothing written); a paused account can look and cannot start;
"Set up payouts" answered with Stripe's own page and nothing else, a test payout account
opened for her (Stripe's test mode; removed again at the end); asked again, "not ready yet"
with "Continue payout setup", written down; a fresh link at each press; the return page with
no sign-in and with things in its address; nothing about a fee, a collection or a statement
in any answer. Lint, the type check and the unit tests, website and app.

**On the phones (29 November 2026).** iPhone simulator, with a host profile made for the
walk: "Set up payouts" opens Stripe's own test page in the browser sheet
(connect.stripe.com); closing the sheet without filling anything in, the app says "not ready
yet" with "Continue payout setup"; Connect's return page, opened in the phone's browser,
shows "Thank you" with one button, which opens the app at the payout screen. Android test
phone, as the test host: "Your payout account is ready" with "Update your payout details at
Stripe"; the press opens the phone's browser, which on this test phone stops at its own
first-use screen (Google's terms, which the builder does not accept for the founder), as in
part 06; back in the app the screen asks afresh. **So on Android the inside of Stripe's page
was not walked.** The test payout account and the walk's profile were removed afterwards.

**Astra's look at the code (29 November 2026): "ready with changes", all taken.**

1. *The old status stood while the app asked again.* Hana finishes at Stripe, comes back on a
   slow connection, and still read "not ready yet" until the answer came. Now, when the screen
   comes to the front or the person comes back to the app, what was shown is taken down and
   the waiting sign stands until the server has answered.
2. *A paused host was offered a button the server always refuses*, and a paused host with a
   ready account read "You can host paid calls." Now the answer carries the pause in a
   sentence of its own ("Your account is paused, so the payout setup cannot be opened at the
   moment."), has no button, and a ready account reads only "Your payout account is ready."
3. *A late answer could open Stripe after the host had left the screen and come back.* The
   press now remembers the visit it was made in (as the ID check does); an answer that comes
   after that visit ended opens nothing, and the ordinary browser is not opened either if the
   sheet fails after she left.

Smaller, also taken: two presses in the same instant start one request; the check of "a fresh
link" needs two real Stripe addresses; the test account is looked up at Stripe and must carry
her email address; the return page's visible part is compared with and without things in its
address; a test payout account that could not be removed at Stripe fails the run. The check
script stands at 81.

**Not in this piece:** the server's half of proving an account by signing in (second piece).

## As built, second piece: the server's half of proving an account by signing in (29 November 2026)

**For the founder, in plain words.** Nothing changes for anyone yet: the app still says that
"Connect your TikTok" and "Connect your Instagram" are done on the website. What was built is
the lock that will make them safe in the app, so that it could be tried against each attack
now, before any button exists.

The attack it stops: Mallory starts proving an account in *her* app, sends the link to Star
(a famous person) with some excuse, and Star signs in at TikTok. Without a lock, Star's
famous account would land on Mallory's Connect page. With it:

- When Mallory's app starts, it makes a secret and keeps it. The server writes the try down:
  this person, this sign-in of the app, this company, this purpose, ten minutes, once.
- When someone comes back from TikTok, the server only **notes** who signed in there. It
  attaches nothing, and it does not care whose browser came back. It makes a ticket for the
  phone that came back (Star's phone, in the attack).
- To attach, an app needs **both** the ticket and the secret, must be the very sign-in that
  started, and the person must say yes to the name shown ("Attach @name to your profile?").
  Mallory has the secret and no ticket. Star's phone has the ticket, no secret, and is not
  Mallory. Neither gets anything.

**What was built**

- `src/lib/app-door/sign-in-attempts.ts`: `beginAttempt`, `noteReturn`, `lookAtAttempt`,
  `attachProof`. Attaching goes through the website's own functions
  (`confirmSocialByLogin`, `confirmInstagramBySignIn`), so the website's refusals hold: a
  paused or closed account, no host profile, an account confirmed for another host. Every
  reason a try cannot be used is answered with one sentence, which tells nobody which reason
  it was.
- A table, `app_sign_in_attempts` (migration 0076). The value sent to the company, the app's
  secret and the ticket are each kept only as a fingerprint.
- **No address of the app's door, no page and no button calls it.** The page a person comes
  back to must hand the ticket to the real Connect app and to no other; that needs Connect's
  real address and the apps' identities at Apple and Google (part 20). The purpose "photo"
  (a host's photo from TikTok) is recorded and kept apart from "proof"; its own last step is
  built with that button.

**Checked:** `scripts/app-sign-in-check.ts` (26 checks when first built, 30 after Astra's look), with a made-up answer in the outside
company's place (nothing is asked of TikTok or Meta): the good way (the return attaches
nothing; the name is told; no yes, nothing; with the yes, exactly that account); the attack
above from each side (the starter without the ticket, the other person's app with ticket and
secret, the ticket without or with a wrong secret, the same person on another phone); a
changed value; a second return; too late at the return and at the yes; TikTok's value coming
back as Instagram's; two yeses at once (one wins); a try for the photo used for the proof; a
newer try ends the older; the company gave nothing; a paused account at the yes; an account
taken by another host; Instagram with one account shared, with several, and with several of
which one is already hers; only fingerprints are kept.

**The builder's choices (small):** ten minutes for a whole try, as the website's sign-ins;
one open try per person, company and purpose; a try whose attaching was refused is over (the
person starts again).

**Astra's look at the code (29 November 2026): "ready with changes".** It found no way for
Mallory to learn Star's account name or to attach it. Its points:

1. *Instagram, when several accounts were shared (taken).* Pia shares two accounts, is shown
   the one already on her page, and says yes. If her page is changed in that very moment,
   the website's rule would now refuse the two accounts, but the app's step had already
   picked one and passed only that. Now everything Meta shared goes along with the name she
   said yes to; the choice is made again with her profile locked
   (`confirmInstagramBySignIn`, a new optional `saidYesTo`), and nothing is saved unless it
   is still that account. The website's own sign-in does not pass it and is unchanged.
2. *The check did not try whether Mallory can LOOK (taken).* She now tries with no ticket,
   with a made-up one, and with the value she sent in the ticket's place: refused with the
   one sentence each time, and Star's name is in none of the answers.

Smaller, taken in the check script: a changed value is tried on an open try, and the right
value still works after it; two returns at the same moment give one ticket and one question
to the company; the name is looked at before the yes for Instagram; the three fingerprints
are compared with what they should be; the photo's ticket is shown to work for the photo
before it is refused for the proof.

**Not taken:** the ten minutes are measured at the moment a step begins, not at the moment
it writes. A company that answers slowly can so leave a ticket that is already too old (the
person starts again), and a yes begun in the last instant can still go through. Astra itself
says neither gives Mallory anything. Left as it was then; taken after CodeRabbit's review
(below), which said the same.

## CodeRabbit's review (29 November 2026): four points and a smaller one, all taken

1. *The payout screen could say a refusal from an earlier visit.* A refusal that comes after
   the host left that visit of the screen is no longer said on a later one.
2. *Two starts at the same moment could both stay open.* The person's own row is now held
   while the older try is ended and the new one written, so they go one after the other.
3. and 4. *The ten minutes were measured before a wait.* Astra had said the same and it was
   left; with two readers saying it, it is now taken: at each writing the database's own
   clock is asked, so a try that ran out while the outside company answered gets no ticket,
   and a yes that waited past the end attaches nothing.
5. *Smaller:* the check script now reaches the guard inside the website's own saving
   directly (a yes to another name than the account chosen with her profile locked).

`scripts/app-sign-in-check.ts` stands at 32.

