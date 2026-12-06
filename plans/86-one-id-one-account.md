# Plan 86: one ID, one account

**Status:** the final plan, 5 December 2026. Part 1 (server, website, staff's page, words,
legal drafts) is built: see "As built: part 1" below. Part 2 (the phone apps) is built: see
"As built: part 2".

How it came about: a first draft was written and checked by Astra (pull request 275), and the
founder answered its three questions (pull request 276). The founder then asked for the same
plan to be made a second time, on its own, and for the two to be compared and joined. This
file is the joined plan. What the second draft added is in "The two drafts, compared" near the
end, and Astra's two checks are at the very end.

## For the founder: what this is

Today Connect's ID check (a photo of an ID and a selfie, on Stripe's pages) tells the app three
things: the check passed, the person is 18 or older, and the name on the ID. The app keeps
nothing else. So if Anna, a host, passes the check on one account, and then makes a second
account with another email address and passes the check again with the same passport, the app
cannot tell. Both accounts look like two different real people.

After this plan the app reads the number on the ID once, at the moment the check passes. It
does not keep the number. It keeps only a scrambled mark made from the number, the kind of ID
(passport, driving licence, ID card) and the country that issued it. The scrambling uses a
secret key, so the mark cannot be turned back into the number. If another account already has
the same mark, the check does not pass, and the person is told that this ID is already linked
to another Connect account.

An example. Ben, a customer, did the ID check on his account to get a free call. Later his
account is paused because a card payment failed and he did not pay (plan 85). He makes a new
account with a new email address and tries the ID check there with the same driving licence.
It is refused.

**What this plan does not do, said plainly.**
- It only catches people who do the ID check. Ben can still make a new account and book paid
  calls without ever doing the check, because the founder decided that customers are not asked
  for an ID before a paid call. For those customers the card's mark of plan 85 is the guard.
  For hosts this plan is a real wall: every host must pass the check before her first call
  (plan 82).
- "One ID" means one document. A person with a passport and a driving licence has two (the
  founder accepted this gap). And a renewed passport has a new number, so after a renewal the
  same person could pass on a second account. Driving licences usually keep their number.

## The founder's words (5 December 2026)

- "that is not good. we should have a way to make sure one ID is only linked to one account."
  (When told that a passed ID check does not stop a second account today.)
- "the whole point of the ID check is to make sure that a real person only has one real
  account"
- Asked whether a customer must pass the ID check before a first "call now": **no.**
- A card that still owes money is refused on every account (plan 85, decision 10): yes.
- On the first draft's three questions: "1 yes, 2 no need to ask, we haven't even launched the
  app yet, 3 accept the gap" (decisions 11, 14 and 16).

## What is true today (read in the code)

- The check is started in `startIdentityCheck` and its result is read from Stripe in
  `refreshIdentity` (`src/lib/safety/identity.ts`): when the person comes back from Stripe's
  page, when they open the ID page, and by the helper for checks still waiting
  (`worker/closer.ts`, every 12th round). Nothing comes from Stripe by itself: the app asks.
- A pass is written in one place only, `saveAdultResult`.
- One line per check in `identity_checks` (`src/db/schema.ts`): who, Stripe's number for the
  check, the status, "18 or older", the name, the version of the notice. No ID number, no birth
  date, no picture.
- The birth date is already read once, to work out "18 or older", and then dropped. Reading it
  needs a second, restricted Stripe key (`STRIPE_IDENTITY_KEY`).
- Hosts must pass the check before they accept a call (plan 82). Customers are asked only for a
  free call or by a host who takes only verified customers (`now-page.ts`, `book-page.ts`).
- When a person deletes their account, the wipe removes the check's lines at the earliest 29
  days later, and later still while a case is open or Stripe has not confirmed
  (`src/lib/profiles/wiping.ts`). Deleting cannot be undone. A paused account can delete
  itself (`deleting.ts` asks only for the password). An account closed by Connect cannot sign
  in, so it cannot delete itself, and it is never wiped.
- One account has one host page (`host_profiles` is keyed by the account).
- The phone apps' ID screen draws the sentences the server sends
  (`src/lib/app-door/identity.ts`, `mobile/src/app/identity.tsx`).
- Staff's "The ID check was done by someone else" button (plan 62) exists only on a host's
  line and suspends her page (`src/app/admin/people/actions.ts`).

## What Stripe does (read in its documentation, and tried in test mode on 5 December 2026)

- Stripe's result holds the ID's number, its kind and its country
  (`last_verification_report.document`: `number`, `type`, `issuing_country`).
- **The number is a sensitive field.** It is given only to a restricted key, and only when
  asked for by name. *Tried:* the app's restricted test key can already read it; no permission
  is missing. One request gives the birth date, the number, the kind and the country together.
- **48 hours.** A restricted key can read sensitive results only for checks from the last 48
  hours. *Tried on a test check 118 hours old:* Stripe refuses the whole request with a
  permission error; it does not just leave the number out. The app reads a result within
  minutes, so 48 hours is enough, but the code must treat that error as "too late", not as a
  passing fault.
- **Test mode gives every passed check the same passport number.** *Tried:* two fresh test
  checks gave the same number. See decision 14.
- Stripe has no "this ID was already used" check of its own. The app must do it.
- The live restricted key, when Connect goes live, needs "Identity Verification Results" and
  "Recent Detailed Verification Results" set to "Read".

## Decisions

Each one says whose it is. "The builder's" means: chosen by the builder to make the founder's
rule work, and open to change.

### The rule

1. **One ID is linked to one account (the founder's).** A check whose ID is already linked to
   another account does not pass.

2. **No new ID check for customers (the founder's).** The check is asked for exactly where it is
   asked for today. This plan changes what a check finds, not who must do one.

### The mark

3. **Only a scrambled mark is kept, never the number (the builder's).** At the moment a check
   passes, the app reads the number, the kind and the country from Stripe, in the same request
   that already reads the birth date. It tidies the number (capital letters, no spaces or
   dashes), joins the three, and scrambles them with a secret key that is kept with the app's
   other secrets, not in the database (a "keyed hash"). The number itself is never written
   anywhere, and Stripe's answer is never put into an error message or a log. The kind and the
   country are part of the mark because two countries can issue the same number. For a
   driving licence from the United States, Canada or Australia the state or province in the
   address on it is part of the mark too, because there each state gives out its own numbers
   (added after CodeRabbit's reading; the builder's).
   Without the secret key nobody passes, as today without the restricted key.

4. **The mark is kept in two places (the builder's; the second draft's).**
   - On the check's own line, for every check that Stripe passed for an adult, also one the
     app then refused: "this check showed this ID".
   - In a small table of its own, one line per mark, which the database keeps unique: "this ID
     belongs to this account".
   The "passed" result and the line in that table are written in one database step, so two
   accounts that pass with the same ID in the same second cannot both win. Only a check that
   is still open can claim an ID or send the email of decision 7, so reading the same result
   twice never does it twice.
   Why two places: the claim must outlive the check's line (decision 11). And the mark on the
   check's line tells staff which account holds the ID, tells "set aside" whether another
   passed check of the same account still shows it, and lets a refused check pass later
   without a new photo (decision 9).

5. **Only a passed check by an adult gets a mark (the builder's).** A result of "under 18"
   already pauses the account; nothing of a child's ID is kept. A check passes only when the
   number, the kind and the country have all been read.

### What the person sees

6. **The refusal (the builder's wording).** On the ID page, on the website and in both phone
   apps: "This ID is already linked to another Connect account. One person can have one
   account. We have sent an email to that account's address, so you can find it. If you cannot
   use that account, write to us." No account and no address is shown on the screen.
   When the ID belongs to a deleted account whose mark was kept (decision 11), there is nobody
   to email and nothing to sign in to. Then: "This ID cannot be used for a new Connect account.
   If you think this is a mistake, write to us."

7. **The other account is told (the builder's).** The account that already has the ID gets an
   email, if it still exists and is not deleted: "Someone tried to use the ID on your Connect
   account to confirm a new account. If it was you: one person can have one account, and this
   is yours. If it was not you, write to us." It does not name the new account. This is also
   the hint for an honest person who forgot which address they used: the email lands in that
   inbox.

8. **A refused check counts as one of the three tries (the builder's).** Each check costs
   Connect a fee at Stripe, so trying the same ID again and again must stop somewhere. The
   refused check has a final answer of its own ("same ID"): it is never read from Stripe
   again, and the ID page shows the refusal even after the last try.

9. **A refused check can pass later by itself (the builder's; the second draft's).** Ben signed
   up twice, once with Google and once with his email address, and wants to keep the new
   account. He deletes the old one; its mark is let go at that moment (decision 10). The next
   time he opens the ID page on the new account (on the website or in the app), the app looks
   at his refused check again, finds the ID free, and passes it. Only his own opening of that
   page does this, nothing else. No new photo, no new fee at Stripe, and no try that
   someone has to give back by hand. The same happens after staff release an ID (decision 12).

### Accounts that end

10. **A person who deletes an account with nothing held against it: the mark is let go at once
    (the builder's; changed by the second draft).** The person can come back with a new
    account and the same ID the same day. The mark on the deleted account's own check lines is
    emptied in the same step, because it has done its job. The first draft let the mark go only at the wipe,
    which comes 29 days later at the earliest; until then an honest person who left and came
    back would have been told to use an account that no longer opens.

11. **A person who deletes an account while something is held against it: the mark stays.**
    - Paused for safety: kept for 5 years after the deletion, then removed (the founder's).
    - Owing money for a call now (plan 85): kept until the debt is paid or Connect writes it
      off (the founder's).
    - A call now of theirs whose payment is not settled yet (the builder's, after Astra's
      second check): the account can look clear at the moment of deletion although unpaid
      minutes were already used. Kept until that payment is settled; then it is either let go
      or held as a debt.
    - An open report that counts toward the automatic pause, that is, one from a person who
      had a paid call with them (the builder's, added by the second draft and narrowed after
      Astra's second check): kept until staff close it. If it is closed without a pause, the
      mark goes. Without this, a host with four such reports could delete her account and
      start again with none, just before the app would have paused her. A report by someone
      who only saw her page holds nothing: anyone can send one, and it must not lock out an
      honest person who comes back. This point can be cut without harm to the rest.
    The mark is kept alone, with the account's number so that a debt can still be found, and
    nothing else about the person (no name, no email). The app asks one question, "is anything
    held against this account?", at the deletion and then once a day for the marks it kept.
    The lawyer is asked whether 5 years is allowed.

12. **An account that still exists keeps its mark (the builder's):** open, paused, or closed by
    Connect. The ID still belongs to it.

### Staff, for the rare wrong match

13. **One button for staff, and the way to find the other account (the builder's).** For
    example, someone passed the check with Ben's stolen licence before Ben joined, or Stripe
    misread a number. Ben writes to Connect. On the People page, Ben's account shows "ID check
    refused: this ID is linked to that account" with a link (or "to a deleted account"), and
    beside it the button "This ID belongs to this person: release it". The button works on the
    claim itself, so it is the same for a holder who is a host, a customer, or deleted. It
    sets aside every passed check of the holder that shows this ID, removes the claim, and is
    written in the record of staff actions. It suspends nothing by itself, because a match can
    be a misread number. Ben's refused check then passes on his next look (decision 9).
    If the holder is a host who used a stolen ID, staff press plan 62's button on her line
    FIRST (it suspends her page and sets her check aside; it now removes the claim too, when
    no other passed check of hers shows the ID). After a release that button would be gone,
    because it is only shown for a host with a passed check. *(Order corrected after Astra's
    second check.)*
    Because the check needs a selfie that matches the ID, a match almost always means the same
    person. This should be rare.

### Test accounts, and accounts from before

14. **Test mode (the builder's; the second draft's).** With Stripe's test keys every passed
    check carries the same passport number, so every second test account would be refused.
    With test keys the mark is therefore made from the number and the account together, and
    test accounts do not collide. One switch, used only by this plan's check script, makes
    test mode behave like the real thing. With live keys this branch does not exist.

15. **Accounts that passed before this is built: not asked again (the founder's: "no need to
    ask, we haven't even launched the app yet").** They keep their pass and have no mark. A
    check started under the old Identity Check Notice, which did not mention the number, is
    finished the old way. Before live keys are switched on, the builder counts the passes of
    real people without a mark and confirms there are none; if there are, the founder is
    asked.

### What is not caught, and the cases the task named

16. **Two documents, and a renewed document (the founder's: "accept the gap").** Anna could
    open one account with her passport and a second with her driving licence. A new passport
    after a renewal counts as a new ID in the same way. Catching either would need a mark of
    the name and birth date, which would refuse different people who share a name and a
    birthday, miss people whose name is written differently on two documents, and mean keeping
    something made from the birth date.

17. **An ID whose number cannot be read (the builder's).** No number on the document, or
    Stripe's 48 hours are over (for example after an outage). The check does not pass and gets
    a final answer of its own. The person sees: "We could not read the number on this ID.
    Please try again, or use another ID (a passport, a driving licence or an ID card)." It
    does not count as one of the three tries. A passing fault at Stripe is simply tried again
    later, as today.
    *(After Astra's second check:)* "too late" is only said of a check that Stripe reports as
    passed and that Stripe itself dates as older than 48 hours. A check already recorded as
    failed stays failed and stays a used try. A permission error on a fresh check means the
    key is set up wrongly: that is a fault to try again, never a reason to send the person
    for another photo.

18. **Host and customer are already one account (plan 42).** Nothing needs a second account on
    purpose. **A manager (plan 62)** never does the check for a creator: plan 62's tick says
    the person customers see does it, on her own account. And a manager who passes on his own
    account and then again on a creator's account, against that tick, is now refused by the
    app itself.

19. **A host who changes her country (plan 83) takes no new Connect ID check.** Only Stripe's
    own checks for her payout account are done again. And a mark on her own account never
    refuses her: only a mark on another account does.

20. **How it fits plan 85.** There, a card that still owes money for a call now is refused for
    a call now on every account, by Stripe's mark of the card number (the founder's). That
    covers every customer, but a person can use another card. Plan 86 covers only people who
    did the ID check, but it covers the person, whatever card they use. Neither replaces the
    other. One thing for plan 85's build: a deleted account cannot sign in, so it cannot pay
    what it owes; until plan 85 says how, such a debt ends only when Connect writes it off.

## What stays as it is

- Who must do the ID check, and when (plans 82 and 85).
- Three tries per person; "18 or older"; the pause for an under-18 result.
- The app keeps no ID number, no birth date and no picture. The only new thing kept is the
  scrambled mark.
- The wipe of a deleted account: it removes the check's lines as today. The claim is let go
  earlier (decision 10) or kept (decision 11).

## What can go wrong, said plainly

- **A customer who never does the ID check is not caught.**
- **A second document, or a renewed one** (decision 16).
- **A stolen ID, or a misread number, can refuse an honest person** until staff release it
  (decision 13).
- **The secret key matters.** ID numbers are short, so a person who had both the database and
  the secret key could try every possible number and find which mark is whose. Without the key
  the marks are useless. The key must never change: with a new key no old mark would match. If
  it ever leaks, all marks are deleted and the wall starts again from nothing.
- **Stripe's reading of a number can be wrong** (a smudged photo). Then the same ID could get
  two different marks and slip through.

## What gets built

**Part 1: the server, the website, staff's page, the words.**
- One database migration: a column for the mark on `identity_checks`, and the table of claims
  (the mark, unique; the account; for a claim kept after a deletion, why and until when).
- `refreshIdentity`: asks Stripe for the number, kind and country together with the birth
  date; treats Stripe's "older than 48 hours" error as "could not be read"; never logs the
  answer. `saveAdultResult`: writes the pass and the claim in one database step, only when
  that step really changed the check; on a clash writes "same ID" and queues the email.
- Two final answers for a check, "same ID" (counts as a try) and "could not be read" (does
  not). `identityState` only reads, as today (staff's page and booking steps call it): it tells
  the pages which answer it was. Looking again at a "same ID" check whose ID has become free
  (decision 9) is done in `refreshIdentity`, which only the website's ID pages and the app's
  ID door call for the person themselves.
- The pass, the later pass of decision 9, and the deletion all hold the account's own line in
  the database while they change a claim, and a deleted account never gets one. So a result
  from Stripe that arrives just after a deletion cannot put the ID back on the deleted
  account.
- The secret `ID_MARK_KEY`; the test-mode rule and its switch (decision 14).
- Deleting an account lets the claim go (and empties the mark on its check lines) or keeps
  it; a daily round in the helper lets kept claims go when nothing holds them any more
  (decisions 10 and 11).
- Staff's People page: the line with the link, the release button, and plan 62's button
  removing the claim (decision 13).
- The words: the two refusals and "could not be read" in `src/lib/safety/identity-words.ts`
  (its sentence "Stripe tells us ... your date of birth and the name on the ID" gains the
  number), the website's ID page and its return page.
- New draft versions of the Identity Check Notice and the Privacy Policy: Stripe also tells
  Connect the ID's number; Connect keeps only a scrambled mark, to keep one person to one
  account; when it is let go and when it is kept.
- The lawyer's file (section 49).

**Part 2: the phone apps.** The app's ID screen draws the sentences its door on the server
puts together (`src/lib/app-door/identity.ts`). That door gets its own branches for the two
refusals and "could not be read", and the look-again of decision 9. Then the app's own check
script and a look on the iPhone simulator and the Android test phone.

Each part is a pull request of its own, with Astra's check and CodeRabbit's, as always.

**Before live keys (a list for the day Connect goes live):** a live restricted key with both
permissions; `ID_MARK_KEY` on the live server; the count of decision 15; and no pass or claim
made with test keys in the live database (a test claim is marked as such, so it can be
counted).

## How it is tried

- Unit tests: tidying the number; the mark; "another account" against "my own account"; what
  holds a claim after a deletion.
- A check script, `scripts/one-id-check.ts`, on a private test database (never the shared
  one), with Stripe's test mode and the switch of decision 14, through the real saving step:
  two accounts pass one after the other, the second is refused and the first is emailed once;
  two accounts finishing at the same moment give one pass and one refusal; the first account
  is deleted and the second passes on its next look with no new check; a paused account that
  is deleted keeps the ID, and so does one with an open report until the report is closed;
  a deleted account with an unsettled call now keeps it until the payment is settled; a
  result that arrives just after a deletion claims nothing; staff release an ID; a passed
  check older than 48 hours gets "could not be read" and uses no try, a failed one stays
  failed; without the switch, two test accounts both pass.
- The ID page on the website, and the ID screen on both phones.

## As built: part 1 (5 December 2026)

Built as planned, with these differences. Each is said here so nobody has to find it in the code.

- **The two reasons from plan 85 are one reason in the code: "owes".** They were left out at
  first, because plan 85's piece "the customer who owes" (1c) was not built. It was merged on
  6 December 2026 (#283), before this part, so they were added here, on the same day. A deleted
  account keeps its ID while, as a customer, a call of theirs that is paid for afterwards has
  not been closed yet, or a part of such a call still waits for its money (owed, or asked and
  not held yet). Example: Oto deletes his account in the middle of a call now; his ID stays
  linked; the bank then says no and he owes; the link stays; once the money is held, the next
  daily look lets it go. This is wider than plan 85's own "owes" (`whyOwes`) on purpose, for
  the minutes nobody has asked the bank for yet. It lives in `heldAgainst`
  (`src/lib/safety/id-claims.ts`), the one function that answers "is anything held against
  this account?", and the table's allowed reasons are now `paused`, `owes` and `report`.
  Not built, and plan 85's to decide: how a deleted account, which cannot sign in, pays what
  it owes (decision 20). Until then such a debt ends only when Connect writes it off, and the
  ID stays linked until then. The switch for a call now is off.
- **The phone apps' door already says the refusal.** The door that builds the app's ID screen
  (`src/lib/app-door/identity.ts`) puts the refusal sentence first, and the look-again of
  decision 9 runs there too, because both use the same functions as the website. The apps draw
  the door's sentences as they are, so an installed app shows the refusal without a new build.
  Part 2 is what is left: the app's own check script, and a look on both phones. (Part 2 then
  moved the sentence into a field of its own: see "As built: part 2".)
- **Someone who has passed since is not looked at again.** If Ben was refused with one ID and
  then passed with another ID of his, his old refused check is left alone when the first ID
  becomes free. The look-again is only there to let a refused person pass.
- **Staff's sentence after "move it to them" names nobody.** The page puts that sentence into
  its own address, and an email address does not belong there.
- **The check script gives Stripe's answers itself** instead of asking Stripe's test mode, so
  it can show two people the same ID, a late answer and a check that is too old. The real
  thing was tried by hand: see below.

**How it was tried (private test database `influencer_app_p86_check`).**

- Unit tests for the mark, the 48 hours, which checks get a mark, and the words.
- `scripts/one-id-check.ts`: 50 lines, every case of "How it is tried" above, the unsettled
  call now and the debt included (journey 6b, with the call and its payment written by hand).
- By hand in a browser, with real checks at Stripe's test page and `ID_MARK_TEST_SHARED=yes`:
  the first test account passed; the second, with the same ID, was refused with the right
  sentence and "2 of 3 tries left", and the first got the email; staff's page showed the line,
  and its button moved the ID; the account that lost it tried again and was refused; the other
  account was deleted, and the refused one passed by itself on the next opening of the page.

**Astra's check of the code (5 December 2026).** No way for the ID's number to reach the
database, a log, an email or a page was found. Eight points; seven and a half taken:

1. A check started under the older notice still asked Stripe for the number, and only then
   skipped the mark. Now such a check asks for the birth date alone.
2. Without `ID_MARK_KEY` an under-18 result did not pause the account, because the code
   stopped before reading the age. Now the age is read first; only an adult's pass waits.
3. Staff's button could act on a page left open: if the ID had changed hands meanwhile, it
   would have set aside the pass of someone staff never looked at. Now the press carries the
   holder the page showed, and nothing is done if that is no longer the holder, or if the
   refused person has passed since.
4. A report written in the very moment of a deletion could be missed. The deletion now holds
   the account's line in full first.
5. The helper's own round could pass a refused check when an ID became free. Now only the
   person's own opening of the ID page does (as decision 9 says).
6. The migration's number was taken by plan 85 meanwhile, twice: it is `0111` now.
7. The table now refuses a kept-for-a-pause line without an end date. Not taken: keeping a
   paused account's mark beyond 5 years because a report is still open then (too rare to
   build for).
8. Three sentences of the legal drafts said more than the code does ("one person", an email
   "to the other account" even when it is closed, a later pass "when the other account is
   deleted"). Reworded to what happens.

**CodeRabbit's reading (6 December 2026).** Eighteen points, five taken. Most of the others
are true only when several rare things happen in a row, and the app has not started yet.

Taken:

1. **Two driving licences from two states can carry the same number.** Example: Tex in Texas
   and Ari in Arizona both hold licence 12345678. Ari would have been told his ID is linked to
   another account. Now the state on a driving licence is part of its mark, for licences
   from the United States, Canada and Australia only. Astra read this change and the "owes"
   rule afterwards and had one point, taken: the state is where the holder lives, and in
   Japan a move is written onto the same licence, so elsewhere the state stays out. Not seen with a
   real licence: Stripe's test document is a passport. If Stripe one day reads the state of one
   licence in two ways, that person could pass on two accounts; that is the gap the founder
   accepted for two documents, and better than refusing a stranger.
2. A database error in staff's "move it to them" would have written the ID's mark into the
   server's log. Now only the error's name is logged, as everywhere else in this plan.
3. The Identity Check Notice now says that the three "kept longer" reasons are looked at once
   a day, so a mark can stay up to a day longer.
4. The Privacy Policy said a refused check passes once the ID is no longer linked "to that
   account". It is "to any account": a third account can have taken it meanwhile.
5. A unit test read this machine's own `ID_MARK_KEY`.

Not taken, and why:

- *Staff's button and a page left open, when the ID went away and came back to the same holder
  meanwhile.* That needs two moves by staff in opposite directions while the page stays open.
- *Plan 62's button sets aside a host's newest passed check, which may be for another ID than
  the disputed one.* Only for a host with two passed checks for two IDs; plan 62's button is
  not this plan's.
- *Staff's move passes the refused check at once.* That is what the button is for and what the
  page says. "Only the person's own look" is a rule for the helper.
- *The notice says a host's page is hidden when her check is set aside, and the move does not
  hide it.* That sentence is plan 62's (in the notice since 30 November) and is about its own
  button, which does hide the page.
- *A paused account's mark is let go after 5 years although a report is still open then.*
  Astra's point 7 again: too rare.
- *A bank dispute about the only paid call ends a report's hold before staff close the report.*
  Too rare.
- *The refusal says an email was sent, which is not true if the holder was closed then and
  opened again later.* Needs Connect to reopen a closed account.
- *A host deleting her account in the very moment a member books with her can make the
  database stop one of the two.* Nothing is damaged: one of them sees "try again". The lock
  that causes it is the one that keeps a report from being missed (Astra's point 4).
- *An older refused check can pass again after staff set the passed one aside.* Needs two
  refusals for one ID, then the ID freed, then staff's "done by someone else". CodeRabbit
  itself could not confirm it.
- *"The next visit passes" may fail once if another check of the person errors at Stripe.* It
  passes on the visit after.
- *The check script leaves a staff alert in the email queue.* Looked: it leaves none (the
  alert's key holds the test person's name, which the clean-up matches).
- *The check script could leave one email behind if one of two looks fails.* Only in a private
  test database, on a run that has failed anyway.

**Tried again for real after these changes (6 December 2026),** in a browser with Stripe's
test page: Cory passed; Sam, with the same ID on a second account, was refused, and Cory got
the email. Then the new "owes" rule: Cory was given a call now that had not ended, and his
account was deleted. Sam was still refused ("This ID cannot be used for a new Connect
account"), and the daily look kept the link. Once the call was closed, the daily look let the
link go, and Sam's check passed by itself when he opened the ID page. The deletion was done
with the app's own function, because the "delete my account" page is behind a switch that is
off on the test server. Staff's list and button were not pressed a third time: they did not
change, and `one-id-check` (journey 8) and `stand-in-check` cover them.

**Before live keys, one more line:** `ID_MARK_KEY` must never be changed once real checks
exist, and neither may the way a mark is put together (what goes into it, in which order):
the old marks would no longer match. The key must be kept as safely as the Stripe keys: with
it, a mark can be tested against a guessed number.

## As built: part 2, the phone apps (6 December 2026)

Small, because the rule lives on the server and the apps only show what their door says.

- **The refusal is a field of its own, drawn in a box.** In part 1 the door put the refusal
  sentence first among the screen's sentences. Now the door sends it as `refused` (a text, or
  nothing), and the app's ID screen (`mobile/src/app/identity.tsx`) draws it in the same box it
  uses for other notices, above the explanation, as the website does with its red box. Example:
  Ben opens "Confirm who you are" in the app and sees, in a box at the top, "This ID is
  already linked to another Connect account…".
- **An app from before this change would not show the sentence,** because it no longer stands
  among the screen's sentences. No such app exists: the apps are not in the stores yet.
- **Nothing else is needed in the apps.** The later pass (decision 9) happens when the person
  opens the ID screen, in the app as on the website, because the door calls the same function.
  Staff's page is on the website only, as all of staff's pages are.

**How it was tried.**

- `scripts/app-booking-check.ts`, the ID part: a refused check gives the sentence in its own
  field and uses a try; when the other account is closed it says only that the ID cannot be
  used; once the ID is free the next look passes the check and links the ID; a check whose
  number could not be read says so and uses no try. All lines pass.
- The app's own tests (370) and type check; the bundle for iPhone and Android builds
  (`npx expo export --platform ios --platform android`).
- On the iPhone simulator, signed in as a test host with a refused check: the box shows above
  the explanation; after the ID was freed, the same screen says "Done. Your identity is
  confirmed."
- On the Android test phone, signed in as a second test person with a refused check: the same
  box, in the same place.
- Astra read the change: one point, not taken. The app accepts an answer without the new
  field. That is on purpose: a server from before this change sends no such field, and puts
  the sentence among the screen's sentences, where the app still shows it.
- CodeRabbit read the change (pull request 285, 6 December 2026): no points.

## What is not in this plan, and why

- **An ID check for customers before a paid call.** The founder decided no.
- **Name plus birth date** (decision 16).
- **Comparing faces across accounts.** Stripe does not offer it, and keeping face measurements
  would be far more sensitive than a mark.
- **Reading the numbers of old checks** (decision 15).
- **Showing a hint of the other account's address on the screen.** The email of decision 7
  does the same job without showing anything.
- **A fix for today's reading of a check whose age was left open.** The app already asks
  Stripe again for such a check, and after 48 hours that request now fails each time. Part 1
  gives it the "could not be read" answer; nothing else about it changes.

## The two drafts, compared

The first draft (Opus, with Astra's nine points) and the second (Fable, written on its own
from the founder's words, the code and a try against Stripe) agree on the heart of it: read
the number once, keep only a keyed mark of number, kind and country, a unique line per mark,
refuse a second account, tell the first account by email, no mark for under-18 results, old
checks left alone, the two-documents gap accepted.

**What the second draft added, and was taken into this plan:**
1. *Tried, not assumed.* The test key already has the permission; a check older than 48 hours
   makes Stripe refuse the whole request; test mode gives every check the same number. The
   last one would have broken every test account after the first (decision 14).
2. *The mark is let go when the account is deleted, not 29 days later* (decision 10).
3. *The mark on the check's own line.* It lets a refused check pass later without a new photo
   or fee, shows staff the other account, and makes "set aside" exact (decisions 4, 9, 13).
   The first draft gave a try back by hand and had no way for staff to find the other account.
4. *An open report holds the mark* (decision 11).
5. *Words that fit every case:* the first draft said "sign in to that account instead", which
   is wrong when that account is closed or deleted (decision 6).
6. *A renewed passport is a new ID* (decision 16), said plainly.
7. *A manager passing twice is caught* (decision 18); a deleted account cannot pay a debt
   (decision 20); the list for going live.

**What the first draft had and the second did not, kept:** the reasons against name plus birth
date; the email's exact wording; the lawyer's seven questions; Astra's points on the one
database step, the final answers, the count before live keys and the old notice.

**Dropped from the first draft:** letting the mark go at the wipe; giving a try back by hand;
"the mark belongs to the account" as the rule for set aside (the mark on each check's line
replaces it).

## Astra's checks

**Of the first draft (5 December 2026): nine points, all taken.** The pass and the claim in
one database step; final answers for both refusals; a way back after the 48 hours; set aside
must not free an ID another passed check still shows; a release for customers too, without
suspending; "closed" does not tell a person who was put out from one who left; count real
passes before live keys and finish old-notice checks the old way; plan 85's card guard is for
a call now; the manager example was the wrong way round. All are in the decisions above.

**Of this final plan (5 December 2026): eight points, all right about the code.** Seven were
taken as they stand, one was taken by narrowing a rule.

1. **A result from Stripe arriving just after a deletion could put the ID back on the deleted
   account.** *Taken:* the three steps hold the account's line; a deleted account never gets
   a claim (part 1).
2. **A call now can turn into a debt after the mark was let go,** because its payment is
   settled after the call. *Taken:* an unsettled call now holds the mark (decision 11).
3. **The look-again must not live in `identityState`,** which staff's page and booking steps
   call: opening staff's page could have decided who gets a freed ID. And the phone's door
   builds its sentences itself. *Taken:* part 1 and part 2.
4. **One report from anyone who saw a page would lock out an honest returning host.** *Taken
   by narrowing:* only reports that count toward the automatic pause hold the mark (decision
   11). Astra would also accept cutting the point; the plan says it can be cut.
5. **The two staff buttons could not be pressed in the order the plan gave,** and the release
   must work for a customer and for a deleted holder. *Taken:* the release works on the claim
   itself; plan 62's button comes first for a stolen ID (decision 13).
6. **Treating every 48-hour error as "could not be read" would hand back a try for a check
   that had failed,** and a wrongly set up key would send people for another photo. *Taken*
   (decision 17).
7. **The count before live keys would miss passes made with test keys.** *Taken:* test claims
   are marked and counted (the list for going live).
8. **Minor: on a clean deletion the mark stayed on the check's line until the wipe.** *Taken:*
   emptied at the deletion (decision 10).
