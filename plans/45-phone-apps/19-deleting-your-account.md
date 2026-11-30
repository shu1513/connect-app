# Phone apps, part 19: deleting your own account (the request, the lock, and coming calls)

**Status:** a plan only. Written 20 November 2026 by the builder alone. Part of plan 45. It
carries out plan 39, decision 10. Astra checked it twice ("not ready" both times); after the
second check it is three parts (this one; 19b, settling money; 19c, the wiping) and every
point is worked in (the lists are at the end). The founder: "of course." Brought up to date
on 27 November 2026, after the website changed (that list is at the end too). **Like parts
19b and 19c it goes to Astra again before it is built:** much of what a deleting person can
have did not exist when it was written.

## For the founder: what this is

A person deletes their own account, for good, on the website and in the app. Apple and Google
both require it of any app in which an account can be made; Google also wants a page on the
website for it. Today only you can close an account, and closing is a lock that can be undone
and keeps almost everything.

It is built in three parts, and **the "Delete my account" button is shown to nobody until all
three are merged** (it sits behind a switch of yours that is born off). This part is the
first: taking the request, locking the account, and deciding what happens to coming calls.

**Do not turn the switch on before part 19c is merged.** The screen promises that a person's
details are removed within 30 days, and the email at the lock promises a second email when
that is done; part 19c is what keeps both promises.

## What is there today (read in the code)

- `closeAccount` in `src/lib/profiles/closing.ts`: first it marks the account closed and
  saves that; signs it out everywhere; suspends the host profile; ends memberships and
  contributions; deletes the photo (a photo the founder locked is kept). **Then,** in a
  second go that is allowed to fail and only counts what it could not do, it ends waiting
  requests and cancels coming calls **as the founder would, always free**, and takes the
  person out of a call in progress. Run a second time it refuses ("already closed"), so what
  failed is not tried again by itself. It refuses an admin's account. `reopenAccount` only
  lifts the mark.
  *As it is on 27 November:* the founder's closing now takes a reason and tells the person
  by email in the same step (plan 46, decision 11), and one of the reasons is "at the
  person's own request": that is how an account is closed for someone who asks today. The
  helper also looks about once a minute for requests and calls that a closure or a pause
  left behind and ends them (`finishPausesAndClosures`), so those are tried again by
  themselves now. A closed account's memberships and monthly contributions still end at
  once and for good (a *paused* account's are only paused, plans 53 and 54).
- **What a person can have that did not exist when this was written:** conversations with
  hosts or customers (plan 49); messages "From Connect"; money a host owes back, with a
  notice, a deadline and perhaps her objection (plans 46, 47, 50); a bank dispute, open or
  lost, as customer or as host; a request to cancel a membership within 14 days that is on
  record and not finished (plan 46, part 3c); a membership paused with an account; a
  warning about ratings, or a pause the app made (plans 52 and 53); a stop on new payments
  after a lost bank dispute (plan 47); tips given or received; recorded acceptances of the
  legal documents.
- Many places already refuse a closed account: signing in (`src/lib/auth.ts`), the gate of
  every page (`src/lib/session.ts`), asking for and accepting a call
  (`src/lib/booking/bookings.ts`).
- Ended memberships are cleaned up by the helper, which also cancels a member's coming calls
  **as the founder, free** (`src/lib/membership/ending.ts`). What a cancellation costs depends
  on the moment it happens (`src/lib/payments/cancel.ts`): free now can be a late charge some
  minutes later, and a call that has started cannot be cancelled at all.

## Decisions (the builder's)

1. **A request to delete is always taken, at once, and dated.** Never "come back later": not
   when money is still waiting, and not during a call.
2. **The lock is the one that exists.** A deleting account is marked closed, so every gate
   that already refuses a closed account refuses it, with no new gate to forget; and it
   carries a second mark, "deleted by its owner", with the date, that never comes off. The
   founder's "reopen" refuses an account with that mark. If the person is in a call at that
   moment, that one call is allowed to finish, and nothing else.
2a. **Every piece of code that tidies up after a closure is taught the difference** *(added
   27 November, after Astra's check)*. Today's closing signs the person out everywhere,
   cancels every coming call for free, puts the person out of a call in progress, and ends
   memberships on both sides; and the helper repeats that about once a minute for anything
   left over (`closeAccount`, `endRequestsAndCallsOf`, `finishPausesAndClosures` in
   `src/lib/profiles/closing.ts`, and the membership clean-up). If a deleting account were
   only "marked closed", that code would undo what decisions 2 and 5 promise within a
   minute: it would end the one call that may finish, and cancel for free a call whose late
   charge was agreed. So for an account that carries the mark "deleted by its owner", each
   of those pieces carries out what was written down per call (decision 5) and nothing
   else, leaves the one call in progress alone, and leaves that person the way to end or
   report that call. One place decides it, and all of them ask it. Tried also with the
   helper stopped and started again between the confirmation and the cancelling.
3. **Before confirming, the person is shown what will happen now and cannot be undone,** with
   their own numbers: which coming calls are cancelled and what each costs or gives back;
   which memberships end; what a host is still owed and how it will reach her (part 19b);
   what is wiped and what is kept and for how long (part 19c); and how long it takes.
   *Added 27 November, and narrowed after Astra's check:* the screen also covers money she
   owes back, an open bank dispute, her conversations (they close, and the other person
   sees "a deleted account") and a membership still inside its 14 days (decision 6a). **How
   much of that is shown depends on where she is.** On the website the screen shows all of
   it, with her own numbers. In the app it shows her own numbers only for calls (and for
   memberships while they are on for the apps), **and this is the whole list:** the coming
   calls and what each costs or gives back, the memberships that end, and what is ready and
   what is waiting of her earnings from calls as it stands at that moment. No debt and no
   dispute is among them, about a call or about anything else: those are in the general
   sentences here and with their details on the website and by email. What will really be sent, refused or
   still be on its way afterwards is not known yet and is on no screen; it comes by email
   (part 19b, decision 4); for everything else it shows sentences that
   every person sees alike, whatever they have: that deleting cancels no debt and stops no
   bank dispute, that some past payments can still be disputed by a customer's bank, and
   that the full list for her account is in the email she is sent and on the website's
   page. Nothing on the phone is about a contribution or a tip.
4. **Confirming:** with the password (and the two-step code if there is one). An account
   without a password (made with Google) is sent a link that works once and for a short
   time; opening it only shows the same final screen, and the deletion needs a deliberate
   press there. Opening the link by itself deletes nothing.
5. **At the moment of confirming, the costs are worked out again.** If any has changed since
   the screen was shown (a free cancellation has become a late one), nothing is done and the
   new numbers are shown, to be confirmed again. **What was agreed is then written down for
   each coming call, as of that moment:** free, or a late charge of so much, or membership
   time used or given back. Whoever carries the cancellation out, the helper minutes later
   included, carries out what was written down, not what the clock says by then.
6. **By whose rules:** a customer's call as if they had pressed Cancel; a member's call as a
   member's own cancellation; a host's calls free for her customers. The helper's clean-up of
   memberships reads what was written down instead of cancelling "as the founder, free".
6a. **A membership still inside its 14 days** *(added 27 November; rewritten after Astra's two
   checks; the builder's)*. Cancelling within 14 days is the **member's** right and nobody
   else's.
   - **First, whatever is already on record.** A request made in time stays a request made
     in time, whenever the account is deleted: a member who pressed on day 14, was stopped
     by a bank, and deletes on day 15 has no button any more but still has that request,
     with its month, its moment and who made it. The deletion starts from such a request
     and treats that month's coming calls the 14-day way. Only then does it look whether a
     new one can be made.
   - **The member deletes their account, and the 14-day way is open** (`ownFourteenDays`
     says so). Their request is written down at the moment of confirming, through the same
     first step the button uses, on the last day too. The helper finishes it as it finishes
     any such request. **The calls booked from that membership are cancelled the 14-day
     way**, by Connect and without a late charge, and the screen before confirming shows
     them so; they are not put through the member's own cancelling of decision 6, which
     could charge one that is close. What is paid back is paid back once. The ordinary
     ending does not touch that membership before the request is finished.
   - **The member deletes their account in time, but a rule stops the 14-day way just now**
     (their bank is looking at the month, or its payment has a problem), whether or not a
     request is already on record. The button's own step would refuse and write nothing,
     and the ordinary ending would then clear the month. So the deletion itself writes
     down, together and with its moment: which month it is about, that the member asked
     within the 14 days, and what happens to that month's coming calls. **Those calls are
     cancelled the 14-day way here too,** by Connect and without a late charge, and shown so
     before confirming: a member with a payment problem and a call in two hours is not
     charged for that call as a late cancellation of his own. Money a bank has frozen stays
     frozen for the settling. The month is left as it stands until a person at Connect has
     settled the case, and the rest of the deletion goes on.
   - **The same holds when a bank dispute has already ended the membership** and its current
     month is no longer marked on it: the case is found from the month's own records, not
     only from a membership that still shows a button. Whether that month was the first
     month of a first joining is judged as it was for that month (a dispute over an old
     month can end a later, different membership of the same two people, which has no such
     right).
   - **The host deletes her account.** Nothing is asked in a member's name. A request a
     member of hers has on record is kept and finished first; her other memberships end as
     decision 6 says.
   Each membership that waits like this is "a named open case" for part 19c.
6b. **A paused account can delete itself** *(added 27 November; the builder's)*. Both stores
   ask that every account can be deleted. What Connect keeps about the pause is part 19c's
   table; deleting does not lift a pause, and the mark "deleted by its owner" sits beside it.
   The pause's own mark stays on the emptied row; its reason, which is free text, does not
   (part 19c, decision 1).
6c. **Conversations close at the lock** *(added 27 November)*: nothing more can be written
   to or by a deleting account, through the same rule that already stops a closed one.
6d. **A bank dispute that waits for her choice** *(added 27 November; put exactly after
   Astra's second check)*. A host is sometimes asked how a bank dispute should be answered.
   Whether she is asked, and until when, is what the server has stored for that dispute
   (`askUntil`, `canChoose`): at most 24 hours from the moment she is asked, less when the
   bank's own deadline is near, sometimes not at all; and that moment can come days after
   the dispute first appeared, when a bank's question turns into a dispute. If she is asked
   and does not choose, Connect sends its proof. Once her account is locked she cannot sign
   in to choose. So the website's confirmation screen shows each dispute that waits for her,
   with that stored deadline and what happens without a choice, and lets her choose there.
   **It is looked up again at the moment she confirms:** if a dispute has begun to wait for
   her since the screen was drawn, nothing is locked and the screen is shown again. **That
   second look is the website's.** In the app the screen before deleting says to every
   host, in the same words, that anything Connect has asked her to answer by a deadline
   must be answered on the website first, and she ticks that she has read it. The press
   then goes through or fails for reasons that have nothing to do with disputes: the same
   fields, the same screens and the same result whether a dispute has begun to wait
   meanwhile or not, and whatever it is about. A host who deletes from the phone in that
   moment gets the default (Connect sends its proof). Deleting never changes the default.
7. **There is no "keep my account" afterwards.** Calls cancelled, memberships ended and a
   photo deleted cannot be brought back. The screen says "this cannot be undone" once,
   clearly, before the confirmation, and means it.
8. **The work is written down step by step and finished by the helper.** If anything stops
   halfway, the helper carries on from the last finished step until everything is done, and
   never does a step twice.
9. **Where it is:** "Delete my account" at the bottom of the account page, on the website and
   in the app. The website's page has a plain address of its own that says what it is, so it
   can be the page Google wants linked from the store listing; it asks the person to sign
   in, and works without the app. An admin's account is not deleted this way. The founder's
   own "close" stays as it is.

## How it is tried

- A new check script, `scripts/delete-account-check.ts`: a customer with nothing; with a call
  inside the late-cancel time and outside it; a cancellation that turned from free to charged
  between the screen and the press (shown again), and between the press and the helper (the
  written outcome holds); a member with a booked call while the membership clean-up runs at
  the same moment, both ways round; a host with coming calls; during a call (that call
  finishes, nothing else can start); a stop in the middle of each step; an admin (refused);
  a wrong password; an account without a password, the link opened twice and after its time;
  a member on day 5 of a new membership (cancelled the 14-day way, with its pay-back), and
  one with a 14-day request already on record; a member whose membership is paused with an
  account; a paused account (it can delete, and stays paused in the record); a host who owes
  money back and one with an open bank dispute (both shown, with their details, on the
  website's screen before confirming; in the app, the general sentences and no entry);
  a person with a conversation (closed, and nothing can be sent either way); the helper's
  once-a-minute tidying-up run against a deleting account before, during and after its
  cancellations (the call in progress goes on, a call with an agreed late charge is charged
  it, nothing is cancelled twice); a host who deletes while a member of hers has a 14-day
  request on record (it is finished the 14-day way, and none is made for any other member);
  a member whose 14-day request is stopped by a bank (the deletion goes on, the request
  waits); a member inside the 14 days, with nothing on record, whose month a bank is
  looking at (the deletion writes the dated case, and the month is not cleared); a member
  inside the 14 days with a call in two hours (cancelled the 14-day way, no late charge),
  once with the way open and once with a payment problem on the same month; a member whose
  membership a bank dispute already ended inside the 14 days; a dispute that begins to wait
  for a host between the screen and the press (on the website: shown again, nothing locked;
  in the app: the press and its answer are the same, field for field, as with no dispute,
  for a dispute about a call and for one about a contribution); a stop in the middle of
  each step of decision 8, carried on by the helper without doing any step twice; a host with a dispute waiting for her choice (the website's screen shows the
  deadline and takes the choice); and, in the app, a host whose only money, debt or dispute
  comes from a contribution or a tip: her screen is word for word that of a host with
  nothing;
  the founder's "reopen" refused; every gate that refuses a closed account also refuses this
  one (signing in, asking, accepting, joining another call).
- Every existing check script unchanged and green, since the founder's closing is not changed.
- On the website in a browser and on the Android test phone, with pictures (with the switch
  on in the test database only): the screen before confirming, with real numbers.

## For the lawyer (added to `docs/for-the-lawyer.md` with this part)

May a late cancellation be charged when the cancelling happens because the customer deletes
their account (already there from plan 39)?

## Keeping the 4.9%

No purchase. Both stores require this; without it the app would be refused whatever its
payment rules.

## Astra's first check (20 November 2026): "not ready", worked in

1. *Refusing to delete while money is waiting cannot work.* The request is always taken.
2. *A step that fails is never tried again today, and the helper cancels a member's calls for
   free.* Decisions 6 and 8.
3. *"Keep my account" could not keep anything.* Removed.
4. *Google's page must be recognisable and work without the app.* Decision 9.

## Astra's second check, the same day: "not ready", worked in

1. *A mark of its own would have left the existing gates treating the person as open.*
   Decision 2: the existing lock, plus a mark that never comes off.
2. *The helper, running minutes later, could turn a free cancellation into a late charge.*
   Decision 5: checked again at the press, and written down per call.
3. *An emailed link must not delete by being opened.* Decision 4.
4. *Still too big for one pull request.* Settling money is now part 19b, and nobody sees the
   button until all three parts are in.

## Brought up to date (27 November 2026)

Read again against the code on `main` after pull request 123. What changed in this plan:

1. *The founder's closing now tells the person why, and the helper finishes what a closure
   left behind.* "What is there today".
2. *A deleting person can have many things that did not exist on 20 November* (the list in
   "What is there today"). Decision 3 shows them before confirming; decisions 6a, 6b and 6c
   say what happens to a membership inside its 14 days, to a paused account and to
   conversations. Money owed back and disputes are part 19b's; what is wiped is part 19c's.
3. *Nothing here is settled by a second check yet.* This part, 19b and 19c go to Astra
   together before any of them is built, and are read against the code of that day.

## Astra's check of this update (27 November 2026): "not ready", worked in

1. *The screen before confirming could show something only because of a contribution or a
   tip.* Decision 3: in the app, own numbers for calls only, and general sentences for the
   rest.
2. *Today's closing and its helper would undo the agreed outcomes and end the call in
   progress.* Decision 2a.
3. *The 14-day rule could act in the wrong person's name, or lose a request made in time.*
   Decision 6a, rewritten.
4. *A host locked out could no longer make a choice a bank dispute was waiting for.*
   Decision 6d.

## Astra's second check (27 November 2026): "not ready", worked in

1. *A member who is inside the 14 days but stopped by a bank, with nothing on record, fell
   through.* Decision 6a: the deletion writes the dated case itself.
2. *Coming calls of such a membership would have gone through the member's own cancelling,
   which can charge.* Decision 6a: the 14-day way.
3. *The time for a bank dispute's choice is the stored one, and can begin later.* Decision 6d,
   with a second look at the press.

## Astra's third check (27 November 2026): "not ready", worked in

1. *Decisions 7, 8 and 9 had been cut out by mistake in the second round's edit.* Restored,
   word for word.
2. *A stopped 14-day case protected the month but left its calls to the ordinary rule,* and
   missed a membership a bank dispute had already ended. Decision 6a.
3. *The second look at a dispute would have shown, on a phone, that something had changed.*
   Decision 6d: that look is the website's; the app's press is the same for everyone.
4. *The app's own figures at confirming are what stands then, not what is sent later.*
   Decision 3.
5. *A paused account that deletes itself:* the mark stays, the typed reason goes. Decision 6b.

## Read against the code on the day it is built (30 November 2026): the code-level plan

Read against `main` after pull request 148 (part 16); parts 16b to 18 are built before this
one, and where they named a file differently, their names are followed. **Where this section
and the plan above disagree, this section wins.** One migration (two columns), no new package.

**For the founder, in plain words.** Ben is a customer. He has a call with Maya on Friday and
a membership with her. In the app he opens Account and touches "Delete my account". He reads
what will happen: Friday's call is cancelled and nobody is charged, his membership ends, he
is signed out everywhere, and this cannot be undone. He ticks "I understand that this cannot
be undone", types his password and presses "Delete my account for good". His account is
locked for good, an email tells him so, and Maya is told that the call is cancelled, exactly
as when you close an account today.

**The one idea of this section:** deleting is today's closing, done by the person
themselves, with one more mark that never comes off. Everything the closing already does
right is used as it is. Much of the plan above was written to make deleting behave
*differently* from closing; almost none of that is needed.

### 1. What the day's code changes in the plan's decisions

1. *The website gives a person no way to do this today.* Its account page says "To close
   your account, contact support.", and you close it for them with "At the person's own
   request (no rule)". So the website changes first, in this part, and as little as can be:
   one page and one press, on `closeAccount`.
2. *Coming calls are cancelled at no charge, for everyone.* The Terms of Service (24.1) say
   "calls you have booked that have not started are cancelled at no charge", `closeAccount`
   does that, and the helper's tidying (`finishPausesAndClosures`) does it for anything left
   over. So nothing is worked out per call, nothing is "written down per call", and no
   tidying code is taught a difference: **decisions 2a, 5 and 6 are not built.** What it
   costs: if Ben deletes ten minutes before a call, Maya gets no late charge (question 1).
3. *A call that is under way ends for the person,* as a closing does today: they are put
   out, and the call is settled by the time that counted. Decision 2's "that one call may
   finish" would need every gate taught an exception, and is not built. The screen says so
   to someone who is in a call (question 2).
4. *The mark is one new field,* `deleted_by_owner_at` on the account. The founder's "Open
   again" refuses an account that has it. Decision 2 otherwise stands.
5. *A membership ends as on a closing:* at once and for good, with the month's unused money
   handled by the code that handles it today. For a member still inside the 14 days the
   screen says so and offers the way to the membership's page, to cancel the 14-day way
   first. A 14-day request that is on record and not finished stays on your page, as it does
   today whatever becomes of the membership (`openFourteenDayRequests`). The rest of
   decision 6a (the deletion asking in the member's name, the cases a bank stops) is not
   built (question 3).
6. *A bank dispute that waits for a host's choice (decision 6d) is one sentence,* the same
   for everyone, on the website too: no list of disputes and no second look at the press.
   After the lock nobody is asked (`askUntilFor` gives nothing for a closed host) and
   Connect sends its proof, as today.
7. *Confirming is the password, and nothing else.* The app has no Google sign-in, so
   everyone who is signed in there has a password. On the website an account without a
   password reads how to set one first (the account page already says how). No emailed
   link is built (question 4). The two-step code is only offered to admins (its one form is
   on the admin pages), and an admin's account is refused here anyway.
8. *The app shows no cost per call* (nothing costs anything), *and no debt or dispute.* For
   a host it shows her earnings not yet collected as two true totals; see "How anything
   about a project ... is left out" below. Decision 3's "from calls only" is replaced by
   what part 16 built and you confirmed: every amount is the true amount, and nothing says
   what it came from.
9. *Both addresses are for "member".* The brief asked for "active" on the press. A paused
   account must be able to delete itself (decision 6b; both stores ask it), so the press is
   for "member" too.
10. *Already true in the code, so nothing is built for it:* conversations close for a closed
    account (`conversations/facts.ts`, `send.ts`); every gate refuses it (signing in, the
    website's pages, the app's door, asking, accepting); a pause's mark stays; and the lock
    is one database step whose leftovers the helper already finishes (decision 8).

Decisions 1 (the request is always taken), 7 (no "keep my account"), 9 (where it is, the
page for Google, an admin refused, your own "close" unchanged) and the switch that is born
off stand as written.

### 2. The build, file by file

**The migration** (the next free number on the day; `0076` is the last on `main` today):
`deleted_by_owner_at` on `user`, and `account_deletion` on `site_switches`, born off.

**`src/lib/safety/switches.ts`:** one more switch, `accountDeletion`, off also when no
switch was ever saved, with a tick box on your switches page. The website's page and press,
the app's two addresses and the app's button all ask this one switch. The app learns it
with the others when it opens (`AppSwitches`).

**`src/lib/profiles/closing.ts`:**

- `closeAccount` takes one more option, `byOwner`. With it, the same first database step
  also writes the mark, stores the fixed reason "Deleted by its owner.", and sends the
  deletion's email in place of the closing's. Nothing else in it changes, and your own
  closing does not pass the option.
- `reopenAccount` refuses a marked account: "This account was deleted by its owner and
  cannot be opened again." Your list of closed accounts shows "deleted by its owner" and
  the account's reference in place of "Open again".

**`src/lib/profiles/deleting.ts` (new).** Two functions, used by the website and the door:

- `whatDeletingDoes(userId, now)` reads, and writes nothing: the calls ahead (as host and
  as customer), how many requests wait, whether a call is under way, the memberships as a
  member (with the host's name, and whether the 14-day way is open, asked of
  `fourteenDayCase`), for a host how many members she has, and her two totals of earnings
  not collected.
- `deleteOwnAccount({ userId, password, now })`: the switch; the password, checked by the
  login library's own check (never compared by hand); five wrong passwords in an hour and
  it refuses for the rest of that hour (counted in the login library's own counter table
  under a key of ours, which the hourly clean-up already clears; the builder checks the
  table's shape on the day); then `closeAccount` with `byOwner`. An admin is refused by
  `closeAccount` itself.

**`src/lib/profiles/delete-words.ts` (new, with a test): the shared words.** Today the
website has only two places with words about this: the account page's one sentence (it
stays in the page, shown while the switch is off) and the closing's email (it stays; your
closing is unchanged). The page is new, so nothing moves word for word: its sentences are
written here from the start, and the page and the door both read them.

- "Delete your account". "This deletes your Connect account for good. It cannot be undone."
- What happens now, one sentence each, only where it applies: "Your call with Maya on
  [time] is cancelled. Nobody is charged for it." "1 request that is waiting is ended."
  "You are in a call right now. Deleting takes you out of it at once." "Your membership
  with Maya ends now." (followed by the sentence about the month's unused money that the
  membership's own page says for a membership ended by Connect, read from there on the
  day). "You joined Maya's membership less than 14 days ago. If you want to cancel it
  within 14 days, do that first, on the membership's page." "Your host page is taken down.
  Your membership ends for your 3 members, and they are told." "Earnings you have not
  collected: $29.36 ready and $31.16 not ready yet. Collect what is ready first, under
  "Your earnings"." "Your photo is deleted." "You are signed out everywhere and cannot
  sign in again."
- For everyone alike: "Deleting your account cancels no money you owe and stops no bank
  dispute. A payment made in the past can still be disputed by a customer's bank." "If
  Connect has asked you to answer something by a deadline, answer it on the website first.
  After deleting you cannot."
- What is wiped and when: three sentences that part 19c words (30 days, what is kept
  without a name, and that it waits while money or a bank dispute is open).
- "I understand that this cannot be undone." "Your password". "Delete my account for good".
- The refusals: "Please tick the box first." "That password is not right. Nothing was
  deleted." "Too many wrong tries. Please try again in an hour. Nothing was deleted." And,
  website only: "You log in with Google, so there is no password to confirm with. To add
  one, log out and use "Forgot password" on the login page. Then come back here."
- Afterwards: "Your account is deleted. We have sent you an email that says so." The email
  ("You deleted your Connect account") says the same things in the past tense and gives a
  reference (the account's own number), to name when writing to support later.

**What stays written in the website's page, and in no file the door reads:** "Your monthly
contributions end, and a contribution or a tip that is only held is let go." and "Your
project is taken down." The test of the words file looks for "project", "contribut",
"diary" and "tip" in it and must find none.

**The website.** `src/app/account/delete/page.tsx` at the plain address `/account/delete`
(the page Google's listing links to): it asks a signed-out person to sign in and brings
them back, and a paused account may open it. `src/app/account/delete/actions.ts`: the tick,
the password, `deleteOwnAccount`, then the login page with "Your account is deleted. ...".
On the account page the last line becomes the link "Delete my account" while the switch is
on, and stays "To close your account, contact support." while it is off.

**`src/lib/app-door/delete-account.ts` (new) and its answer type `AppDeleteAccount` (in
`types.ts`).** It calls `whatDeletingDoes` and builds the answer field by field: `title`,
`lead`, `now` (the sentences of what happens now, in order), `fourteen` (the sentence and
the membership's number, so the app can open that membership's screen), `earnings` (the one
sentence, or nothing) with `toEarnings`, `general`, `wiped`, `tick`, `passwordLabel`,
`button`, and `noAnswer` (said when no answer comes back: "We could not confirm what
happened. Try to sign in: if you cannot, your account is deleted."). The press answers
`done` with the one sentence, or a refusal with its sentence. Both have the same fields for
everyone.

**How anything about a project, a contribution, a diary or a tip is left out.** The door
never calls the lists of contributions or tips (`supportedBy`, `tipsBy`), so no sentence
about them can be made. A host's earnings are read as part 16's door reads them: of each
share only the amount, added into the same two totals the earnings screen shows ("Ready to
collect" and "Not ready yet"; the builder moves that adding into one small function both
doors use). No line, no kind and no caption is read. **The totals are the true totals:** a
tip that is ready is counted in, because it is her money and one collection sends
everything; nothing says it was a tip. A host with nothing uncollected reads no earnings
sentence. Maya, with one call and one tip ready, reads "Earnings you have not collected:
$17.38 ready and $0.00 not ready yet."

**Routes.**

- `GET /api/app/account/delete`, gate "member": the answer above. Switch off: the door's
  "This is not available in the app right now."
- `POST /api/app/account/delete`, gate "member" (point 9), with the password and the tick:
  `deleteOwnAccount`. It answers `done`, or the refusal's sentence.

**The app.** `mobile/src/app/delete-account.tsx`, a shape check in
`mobile/src/lib/delete-rules.ts` (with a test), the screen's entry in `_layout.tsx`, and
"Delete my account" as the last button of the Account screen, shown only while the switch
is on. The steps:

1. The screen asks the server each time it is opened and shows the waiting sign until the
   answer is there.
2. Ben reads what happens now, the sentences for everyone, and what is wiped. A line about
   the 14 days opens that membership's screen; the earnings sentence has a button to "Your
   earnings".
3. He ticks the box and types his password. The button works only with both.
4. He presses "Delete my account for good". Two quick presses are one request.
5. On `done` the app wipes what the phone kept, as "Sign out" does, and shows the first
   screens with the sentence. On a refusal it says the sentence and stays. With no answer it
   says `noAnswer` and asks the server who is signed in.

### 3. How it is tried

**`scripts/app-delete-check.ts` (new;** the plan above called it `delete-account-check`),
through the app's two addresses and the website's press, with its own people, removed at
the end, and the switch on only for the run.

- *Each refusal:* signed out, at both addresses; the switch off, at both and at the
  website's press; no tick; a wrong password (nothing changed); a sixth wrong password in an
  hour; an admin; on the website, an account made with Google.
- *Each step:* a customer with nothing; with a call tomorrow and a call in ten minutes (both
  cancelled free, the host told, the holds let go); with a waiting request (ended); a member
  (the membership ended, the host told); a member on day 5 (the sentence and the
  membership's number; the membership ends the ordinary way); a member with a 14-day request
  on record (still on the founder's page afterwards); a host with coming calls (no customer
  charged) and members; a host with earnings (the two totals equal the earnings screen's); a
  paused account (it can delete, and is still marked paused); during a call (put out; the
  other person can still end and report; the call is settled); the helper's tidying run
  afterwards (nothing changes, nothing is done twice).
- *Afterwards:* signing in is refused like a wrong password; the old sign-in is "not signed
  in" at every app address; asking her for a call is refused; her conversation is closed
  and sending is refused both ways; "Open again" is refused; a second press finds nobody
  signed in.
- *What no answer holds:* Maya with a project, a monthly contributor, a tip that is held and
  a tip that is ready. Her answer has the same fields as a host's with only calls; her
  totals count the tip; no answer of the run, refusals included, holds a project's name, a
  giver's name, the words "project", "contribut", "diary" or "tip", a payment number, an
  email address or an account number. The website's page for her does say that her
  contributions end.

**Unit tests:** the words file (none of the four words); the adding of the two totals; the
app's shape check.

**The website's own checks, unchanged and green:** `accounts-check`, `app-door-check`,
`safety-check`, `booking-check`, `membership-check`, `member-calls-check`,
`contribution-check`, `tip-check`, `photo-check`, `agreements-check`, `conversation-check`,
`payments-check`, `app-earnings-check`. Lint, the type check and the unit tests, website and
app.

**On the phones,** Android test phone and iPhone simulator, with pictures, the switch on in
the test database only: the Account screen with and without the button; the screen for a
customer with a call and a membership; for a host with earnings; a wrong password; the
deletion and the first screen afterwards; signing in refused. In a browser:
`/account/delete` signed out (it asks to sign in) and signed in.

**For the lawyer** (added to `docs/for-the-lawyer.md` with this part): the old question
turned round. The plan asked whether a late cancellation may be charged when a customer
deletes their account; this build charges nothing, because the Terms (24.1) say so. Is that
the wording to keep?

### 4. Questions for the checker

1. Every coming call is cancelled free, as the Terms (24.1) and today's closing have it. The
   plan wanted a customer's own cancellation rules, late charge included, which needed the
   written outcomes and the retaught helper. Is free right, although a customer can escape
   one late charge by giving up the account?
2. A person who deletes during a call is put out of it, as a closing does today. Is that
   enough, or must that one call be allowed to finish?
3. For a member inside the 14 days: is a sentence and the way to the membership's page
   enough? The other way is small too: before the lock, the deletion itself presses "Cancel
   within 14 days" for each such membership (`cancelWithin14Days`, as the member), and goes
   on if a rule stops it.
4. On the website, an account made with Google must set a password before it can delete. Is
   that acceptable for the page Google asks for, or must the emailed link be built?

### Revised after Astra's check (30 November 2026)

Astra: "not ready" for the three parts together, and "reusing `closeAccount` is the right
foundation". **Where this revision and the text above disagree, the revision wins.**

**Astra's answers to the four questions, all followed.** (1) Free cancellation: yes, the
Terms (24.1) cover it. (2) A call under way: the person is put out, and is told so before
the press. (3) The 14 days: a sentence and the way to the membership's page, the member's
own choice; a host's deletion never asks in her members' names. (4) An account made with
Google: "Forgot password" is the way to a password; no emailed link.

**What changes, point by point.**

1. *The account that is deleted is always the one that is signed in.* Ben is signed in.
   Neither the website's form nor the phone's request has any field that could name Maya:
   the page, the press and both app addresses take the person from the server's own reading
   of who is signed in, and `whatDeletingDoes` and `deleteOwnAccount` are only ever called
   with that. On the server every press checks, for that person: the switch, the tick, the
   password, the code (point 2) and the limit of wrong tries. The admin's refusal stays
   inside `closeAccount`.
2. *A second step is asked for when the account has one.* Point 7 above was wrong: the
   form for setting it up is on an admin page, but the login library offers it to anyone,
   so any account can have `twoFactorEnabled`. Then the screen also asks for a code from
   the authenticator app (one more field in the answer, `codeLabel`, there only then), and
   the code is checked by the login library's own check. A wrong code counts toward the
   same five tries. If the library turns out to have no check of a code for someone who is
   already signed in, such an account reads "To delete this account, write to
   [support address] from the account's email address." and that is said in "As built".
3. *Someone who has not accepted the newest Terms can still delete.* Ben comes back only to
   delete, after the Terms changed. The gate "member" would send him to accept them first.
   So both app addresses are for **"confirmed"** (signed in, email address confirmed), and
   the website's page has the same gate of its own. That also lets in someone who
   confirmed their address and never finished the "18 and terms" step. A paused account
   still gets in. The "18 and terms" step, on the website and in the app, gets the link
   "Delete my account" while the switch is on. An account that staff already closed cannot
   sign in; for it the way stays an email to support.
4. *The 14 days are asked of `ownFourteenDays`,* as the membership's own page does, not of
   `fourteenDayCase` (which would still say yes on day 20). Three cases, for Ben's own
   memberships only:
   - his button is open: "You can still cancel Maya's membership within 14 days, until
     [day]. If you want that, do it first, on the membership's page.", with the way there;
   - a request of his is on record and a rule stops it: the sentence the membership's page
     says about that, and "Deleting your account does not finish it. Write to
     [support address] about it.";
   - neither: no sentence.
5. *The website's page can be read without signing in.* `/account/delete`, signed out,
   says in general words what deleting does, has "Log in to delete your account", and says
   "If you cannot log in, write to [support address] from the account's email address."
   Signed in, it is the page described above. An account made with Google reads the
   sentence about "Forgot password".
6. *The sentence for "no answer came back"* becomes: "We could not confirm that your
   account was deleted. Check your email, or write to [support address]." A sign-in that
   fails proves nothing.
7. *The sentence about deadlines* stays the same for everyone and becomes more general:
   "If Connect has asked you to choose or answer something by a deadline, do it on the
   website first. A choice you already made stands. Where you do not choose in time,
   Connect answers for you." No screen about disputes is built for deleting.
8. *Two emails, two different things.* The email at the lock says that the account is
   closed for good and that the details are removed later: "You deleted your Connect
   account. It is closed, and nobody can sign in to it. Your details are removed within 30
   days; a second email tells you when." Part 19c sends that second one. The website's
   login page gets the fixed notice "Your account is deleted. We have sent you an email
   that says so." in its list of notices.

**What changes in "How it is tried".** Added to `scripts/app-delete-check.ts`:

- *Whose account:* Ben presses with Maya's account number added to the request and to the
  website's form: Ben's account is deleted, Maya's is untouched.
- *The second step:* an ordinary account with a second step: no code and a wrong code are
  refused, the right code deletes.
- *The gate:* a person whose Terms are out of date, and one who never finished "18 and
  terms", read the screen and delete; someone whose email address is not confirmed is
  refused; the link is on the "18 and terms" step.
- *The 14 days:* day 5 (the sentence, the day, the membership's number); day 20 (no
  sentence); a request on record that a bank stops (the second sentence). **Corrected:** a
  request on record does not always stay on the founder's page; an ending before the
  month's end takes it off, because the ending itself gives the unused money back. So the
  check is about the money: after Ben's deletion the month's hold is let go, or the unused
  money is paid back, **once**. Where the month has a payment problem or is frozen by a
  bank, the month stays on the founder's page as not finished, and Ben's screen and email
  gave him the address to write to.
- *The whole answer, not only its words:* two hosts with the same two totals, one from
  calls only and one from a call and a tip. Their whole phone answers are the same, field
  by field, with every link and every refusal. A search for words cannot catch a date or a
  count that slipped in.

### Revised again after Astra's second check (30 November 2026)

Astra: still "not ready" for the three parts together. For this part it found the account
chosen by the server, the second step, the gate, the signed-out page and the "no answer"
sentence resolved. One must-fix point and three smaller ones are left. **Where this
disagrees with anything above, this wins.**

1. *The screen says about the 14 days what the membership's own screen says, in that
   screen's own words, and works out no day or sentence of its own.* Ben asked on day 13
   and comes back on day 20. His request was in time, so his button is still open, and the
   sentence of the first revision ("until [day]") would have named a day that is over. The
   membership's screen already has the right words for each case (`fourteenWords` and
   `MEMBER_WORDS.fourteenBlocked` in `src/lib/app-door/membership.ts`, which the website's
   page reads too). For each of Ben's own memberships the deletion screen shows those
   words, with one sentence of its own after them:
   - *the button is open and nothing is on record:* "If you want that, do it first, on the
     membership's page.", with the way there;
   - *a request is on record and nothing stops it* (the helper is finishing it): "Wait
     until the membership's page shows it finished. Deleting now ends the membership the
     ordinary way.", with the way there;
   - *a request is on record and a rule stops it:* "Deleting your account does not finish
     it. Write to [support address] about it.";
   - *nothing of the kind:* no line.
   The answer's field `fourteen` carries the membership's words, this sentence and the
   membership's number. The three sentences of point 4 of the first revision are withdrawn.
2. *A membership that a bank's dispute has already ended* has no 14-day line: it is no
   longer a membership he can cancel, and the sentence for everyone about bank disputes
   covers it. Nothing is built for it. What is checked is the money: the frozen month stays
   on your page as not finished (also when the separate 14-day request has left your list),
   and when the bank has decided, what is owed to Ben is paid **once**. Part 19c counts the
   unfinished month as an open case.
3. *The lock's email promises what part 19c really does.* In place of "Your details are
   removed within 30 days": "Your details are removed within 30 days. If money of yours or
   a bank dispute is still open then, your name, your email address and the records of
   that payment are kept until it is closed. A second email tells you when everything is
   removed."

**What changes in "How it is tried".**

- *The 14 days:* Ben asked on day 13 and opens the screen on day 20: the membership's own
  words for a request on record, and no day that is over. A request that a rule stops: the
  third sentence. A membership a bank's dispute ended, with a request on record: no 14-day
  line; the month is on the founder's page; after the bank's decision the unused money is
  paid back once, and a second run of the helper pays nothing more.
- *The link on the phone's real "18 and terms" screen:* walked on the phones and tried in
  the app's own tests. The app decides by itself which screens a person may open before
  that step is done, apart from the server's gate, so the deletion screen is added to what
  that step lets through, and to nothing else.
- *The support address* is Connect's own fixed address and is allowed in the phone's
  answers. The check for "no email address in any answer" allows exactly that one.

### Revised a third time after Astra's third check (30 November 2026)

Astra found the 14-day warning, the phone's navigation and the support address resolved.
One must-fix point and two smaller ones touch this part. **Where this disagrees with
anything above, this wins.**

1. *Both of the bank's decisions are tried, and they end differently.* Ben's membership was
   ended by a bank dispute over a month, and he deletes his account.
   - *Connect wins:* the month goes on from where it stood, and what Ben had not used is
     paid back to him, once. A second run of the helper pays nothing more.
   - *Connect loses:* the bank has taken the payment back. Nothing is paid to Ben, and the
     website keeps that month frozen for good, as its rule says (`recordMonthDispute`).
   The check of the second revision expected a pay-back after either decision; that is
   corrected. And a month frozen by a **lost** dispute is finished as far as deleting goes:
   by itself it keeps neither Ben's cards nor his name (part 19c, point 1 of its third
   revision).
2. *"Here" is the membership's page.* For a request on record the membership's own words
   end "... and you can press the button again here." On the deletion screen there is no
   such button. The shared words get one option for the place, and the deletion screen
   says "... on the membership's page", with the planned way there. The membership's own
   screen and the website's page keep "here".
3. *The lock's email ends* "A second email tells you when we have finished removing your
   details.", not "when everything is removed": reports and payment records stay, and
   Stripe can finish later.
